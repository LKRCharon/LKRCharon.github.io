---
title: 'macOS 下 Logitech G HUB 无法激活有线 G502 HERO：一次从 IOHIDFamily 定位到 Secure Event Input 锁死的完整排查'
description: '记录一次 Apple Silicon Mac（macOS 15.5）上有线 Logitech G502 HERO 能正常移动、却在 G HUB 中持续显示“停用”的完整排查过程：如何通过 ioreg 与内核日志锁定 kIOReturnNotPermitted (0xe00002e2)，排除假线索，并定位到后台持锁进程。'
pubDate: '2026-12-09'
lang: 'zh-CN'
topic: 'systems-infrastructure'
kind: 'postmortem'
featured: false
draft: false
toc: true
readingProgress: true
tags:
  - macOS
  - Logitech G HUB
  - IOHIDFamily
  - Secure Event Input
  - 排查记录
---

在 Apple Silicon Mac（macOS 15.5）上使用有线 Logitech G502 HERO 时，遇到一个很典型但容易走弯路的问题：鼠标本身能正常移动和点击，插拔时 Logitech G HUB 里的设备卡片也能正常出现和消失，但卡片一直处于“**停用**”状态，提示“请唤醒设备或打开设备电源”。

网上流传的常见说法包括“重装 G HUB”“重置输入监控权限”“关闭 Edge/Brave/Chrome”“换掉 USB Hub”等。为了避免把相关性当成根因、也不破坏现有配置，这次排查全程坚持**只读取证 + 单变量可逆验证**，最终从 macOS 内核 `IOHIDFamily` 报错一路追到了真正原因：**系统的 `Secure Event Input`（安全事件输入）防窃听锁被后台程序长期持有未释放**。

本文完整记录了排查思路、关键命令、遇到的干扰项，以及验证闭环。

## 一、环境与初始现象

- **硬件**：有线 Logitech G502 HERO（VID `0x046d`，PID `0xc08b`），经 VIA Labs USB Hub 连接。
- **系统与软件**：Apple Silicon Mac，macOS 15.5，Logitech G HUB `2026.8.1032159`（已从 `2026.7` 升级，问题依旧）。
- **核心现象**：
  - 拔掉鼠标，G HUB 中的 G502 卡片消失；插上后卡片出现，但始终显示“停用”。
  - 鼠标在 macOS 中的光标移动和按键点击本身是正常的。
- **已先行排除的常规项**：
  - `system_profiler` / USB 列表与统一日志确认 USB 枚举正常（`0x046d/c08b`），无枚举错误；`hidutil list` 能看到 G502 的鼠标与键盘 HID 接口。
  - macOS“隐私与安全性 -> 输入监控”中已开启 `Logitech G HUB Agent` 与 `lghub_ui.app`；辅助功能权限也已开启，且 `tccd` 日志确认权限为 `Allowed`。
  - `lghub_agent` 代码签名验证通过（Team ID `QED4VVPZWA`）。
  - 多次重启 G HUB、单独退出 Edge 均未解决；本机未安装 Karabiner、BetterTouchTool、SteerMouse、USB Overdrive、Mos 等输入拦截工具。

## 二、深入 IORegistry：为什么鼠标能动，G HUB 却停用

既然 USB 枚举正常，问题一定卡在 **G HUB 与鼠标的 HID 控制通信层**。第一步先只读检查 G502 HERO 在 macOS `IORegistry` 中的完整节点树：

```bash
ioreg -r -n "G502 HERO Gaming Mouse" -l -w 0
```

结果清楚地暴露了 G502 HERO 的两个 USB HID 接口分工：

1. **`IOUSBHostInterface@0`（标准鼠标接口）**
   - `PrimaryUsagePage=1, PrimaryUsage=2`（Mouse）。
   - 由 `AppleUserUSBHostHIDDevice` -> `AppleUserHIDEventDriver` 接管并接入 `WindowServer`。
   - `InputReportCount` 达到数百万次且随移动实时增长，说明普通鼠标输入通道完全健康。
2. **`IOUSBHostInterface@1`（复合接口：键盘 + Logitech HID++）**
   - `DeviceUsagePairs` 同时声明了：
     - `UsagePage=1, Usage=6`（**Keyboard**，`PrimaryUsagePage=1, PrimaryUsage=6`，`RequiresTCCAuthorization=Yes`）
     - `UsagePage=12, Usage=1`（Consumer）与 `UsagePage=1, Usage=128`（System Control）
     - `UsagePage=65280 (0xFF00), Usage=1 / 2`（**Logitech HID++ 短/长报告通道**，Report ID `16`/`17`）

紧接着，看 Interface 1 下 `lghub_agent` 创建的 `IOHIDLibUserClient` 状态，直接抓到了第一个实锤：

```text
IOUserClientCreator = "pid 68053, lghub_agent"
DebugState = {
  "ClientSeized"=No,
  "ClientOptions"=0,
  "Privileged"=No,
  "SetReportErrCnt"=1228,
  "SetReportCnt"=0,
  "ClientOpened"=Yes,
  "ClientSuspended"=No
}
```

关键数据一目了然：

- **`SetReportCnt = 0`**：`lghub_agent` 启动以来，向 G502 的 HID++ 接口**一次都没发成功过**。
- **`SetReportErrCnt = 1228` 且每分钟稳定 +1**（几分钟内观测到从 `1228` 递增到 `1229`、`1230`、`1234`）。
- 同一接口上的其他客户端（包括后台同时运行的 Logi Options+）均为 `ClientSeized=No`，说明**不存在独占锁冲突**。

## 三、抓到内核报错：`Client not permitted (0xe00002e2)`

既然每分钟都在同一秒（例如每分钟的 `:25` 秒）递增一次 `SetReportErrCnt`，直接按该时间窗口过滤系统统一日志：

```bash
/usr/bin/log show --start "2026-12-09 15:56:24" --end "2026-12-09 15:56:27" \
  --style compact \
  --predicate 'eventMessage CONTAINS "IOHIDLibUserClient" OR process == "lghub_agent"'
```

日志中立刻出现精确对应的内核错误（同一线程 `f99c6`）：

```text
kernel[0:f99c6] (IOHIDFamily) IOHIDLibUserClient:0x10001bdf3 Client not permitted
kernel[0:f99c6] (IOHIDFamily) IOHIDLibUserClient:0x10001bdf3 setReport failed: 0xe00002e2
lghub_agent[68053:f99c6] (TCC) TCCAccessRequest() IPC
```

`0xe00002e2` 对应的 IOKit 错误码是 **`kIOReturnNotPermitted`**。

到这里，G HUB 的表象已经完全解释清楚了：

- G HUB 能收到 USB 设备的接入/移除事件，因此卡片会正常出现或消失。
- 但每当 `lghub_agent` 试图通过 Interface 1 发送 HID++ 握手报告（`setReport`）时，请求在**macOS 内核 `IOHIDFamily` 的权限检查层**就直接被以 `0xe00002e2` 拦回，连 USB 总线都没有到达。因此 G HUB 永远收不到鼠标响应，只能显示“停用”。

### 顺手排掉两个容易误导的假线索

1. **`com.logi.ghub.hidfilter` 驱动扩展处于 `[activated waiting for user]`**
   - `systemextensionsctl list` 确实显示该 DriverKit 扩展未启用。
   - 但检查 `/Applications/lghub.app/Contents/Library/SystemExtensions/com.logi.ghub.hidfilter.dext/Info.plist` 中的 `IOKitPersonalities` 可确认，它仅匹配 `G600`（PID `0xc24a`）和 `G602`（PID `0xc537`），**不包含 G502 HERO（`0xc08b`）**。
2. **`lghub_agent` 的 TCC 输入监控权限是否失效**
   - 翻查 `tccd` 历史日志确认，`sandboxd` 为 `com.logi.ghub.agent` 查询 `kTCCServiceListenEvent` 时，返回的是 `authValue=2`（Allowed）。也就是说，TCC 层面其实是放行的。

## 四、核心突破：TCC 放行了，为什么内核还报 `Client not permitted`

既然 TCC 输入监控已经允许，还有什么系统机制会让 macOS 内核 `IOHIDFamily` 拒绝非特权客户端（`Privileged=No`）操作键盘类 HID 设备？

答案指向了 macOS 的 **`Secure Event Input`**（安全事件输入）机制。

在 macOS 中，当光标位于密码框或安全输入组件中时，应用会调用 `EnableSecureEventInput` / `CGSSetSecureEventInput` 开启安全输入，防止第三方后台程序窃听键盘。由于 G502 HERO 把 HID++ 控制通道与键盘 HID 用途复用在同一个 `IOUSBHostInterface@1` 上，内核把整个 Interface 1 按键盘设备保护；只要当前桌面会话处于 `Secure Event Input` 状态，内核就会将非特权键盘类 `IOHIDLibUserClient` 置为不可访问，导致 `setReport` 持续返回 `kIOReturnNotPermitted (0xe00002e2)`。

用只读命令检查当前会话的 `Secure Event Input` 状态：

```bash
ioreg -n Root -d 1 -l -w 0 | grep -o '"kCGSSessionSecureInputPID"=[0-9]*'
```

以及通过 Carbon API 直接确认布尔状态：

```bash
python3 -c '
import ctypes
carbon = ctypes.CDLL("/System/Library/Frameworks/Carbon.framework/Carbon")
carbon.IsSecureEventInputEnabled.restype = ctypes.c_bool
print("IsSecureEventInputEnabled():", carbon.IsSecureEventInputEnabled())
'
```

实测结果：

- `IsSecureEventInputEnabled()` 返回 **`True`**。
- `kCGSSessionSecureInputPID` 指向一个自开机起已连续运行超过 29 小时的进程：**`cn.wps.wpslaunchhelper`**（WPS Office 的登录项后台助手）。

## 五、单变量验证：避开 `loginwindow` 障眼法，找到最后一把锁

接下来的验证过程非常值得记录，因为很容易在第二步被 macOS 的显示机制误导：

### 1. 锁屏再解锁：锁没解掉，显示 PID 变成 `loginwindow`

先尝试最温和的办法（`Control + Command + Q` 锁屏再解锁）。复查发现：

- `IsSecureEventInputEnabled()` 仍然为 `True`。
- `kCGSSessionSecureInputPID` 从 `cn.wps.wpslaunchhelper` 变成了 **`loginwindow`**。
- 日志显示解锁时 `loginwindow` 已经调用了 `CGSSetSecureEventInput: 0`，但 `SetReportErrCnt` 仍在继续递增。

### 2. 彻底清空 WPS 及后台助手：锁依然存在

接着停止了全部 WPS 进程（包括用 `launchctl bootout` 停止会被 `launchd` 自动拉起的 `cn.wps.wpslaunchhelper`），并再次锁屏、改为手动输入登录密码解锁。结果：

- 系统中已无任何 WPS 进程。
- `IsSecureEventInputEnabled()` 依然为 `True`，`kCGSSessionSecureInputPID` 依然停留在 `loginwindow`。

这里的关键在于 macOS 的行为特点：**`kCGSSessionSecureInputPID` 只记录最近一次上锁的 PID**。当多个进程叠加持有 `Secure Event Input` 时，锁屏会把该字段更新为 `loginwindow`；解锁后即使 `loginwindow` 释放了自己那一份，只要还有另一个后台进程持锁未放，`IsSecureEventInputEnabled()` 就会维持 `True`，而 `kCGSSessionSecureInputPID` 并不会自动回退显示原来的持锁进程。

### 3. 单变量退出 `Bitwarden` 桌面端：锁瞬间清空，G502 立刻激活

检查当时运行中的密码管理与安全输入高发应用，发现后台常驻着 **`Bitwarden` 桌面端**。在不关闭 Edge/Chrome、不拔插鼠标、不动 G HUB 的前提下，仅退出 `Bitwarden` 桌面端，立刻复查：

```text
IsSecureEventInputEnabled(): False
(kCGSSessionSecureInputPID 已完全消失)
```

不到 30 秒，等 `lghub_agent` 走到下一个整分重试点后再次检查 `ioreg` 与系统日志：

- 内核日志中 **`0` 条** `Client not permitted` / `setReport failed: 0xe00002e2`。
- `IOHIDLibUserClient` 的 **`SetReportErrCnt` 彻底停留在 `1248`**，不再增长。
- **`SetReportCnt` 从持续 20 多小时的 `0` 瞬间飙升至 `449`**。
- Interface 1 的 **`InputReportCount` 从停滞已久的 `17` 升至 `925`**（鼠标正常回传 HID++ 数据）。
- G HUB 界面中的 G502 HERO 卡片立即从“停用”变为可操作的激活状态。

整个恢复过程保持了以下控制变量完全不变：

- Edge 和 Chrome 均未关闭；
- Logi Options+ 未关闭；
- VIA Labs USB Hub 和 G502 均未拔插；
- 未重启 `lghub_agent`，未重装 G HUB，未重置任何 TCC 权限，也未启用 `com.logi.ghub.hidfilter`。

## 六、结论与速查清单

### 根因归纳

1. **直接技术根因**：G502 HERO 的 1 号 USB HID 接口复用了键盘用途与 Logitech HID++ 通道；当 macOS 会话被锁定在 `Secure Event Input` 状态时，内核 `IOHIDFamily` 会以 `kIOReturnNotPermitted (0xe00002e2)` 拦截 `lghub_agent` 的所有 `setReport` 握手包，导致设备能枚举、能移动，但在 G HUB 中始终“停用”。
2. **本机触发源**：至少 **`Bitwarden` 桌面端**在后台持续持有 `Secure Event Input` 锁（退出它的瞬间锁彻底归零）；最初排查时 **`cn.wps.wpslaunchhelper`** 同样出现在 `kCGSSessionSecureInputPID` 中，很可能是两者叠加持锁。
3. **为什么网上常见“浏览器导致 G HUB 停用”**：浏览器里的密码输入框（或密码管理器扩展）同样会触发 `Secure Event Input`，机理一致，只是在不同机器上卡住锁的进程不同。

### 以后遇到同样问题时的 10 秒速查命令

1. **先查 `Secure Event Input` 是否被锁住**：

```bash
ioreg -n Root -d 1 -l -w 0 | grep -o '"kCGSSessionSecureInputPID"=[0-9]*'
```

若输出了 PID，用 `ps -p <PID>` 查看对应程序；如果输出指向 `loginwindow`，不要急着重启系统，优先退出重开**密码管理器（Bitwarden / 1Password 等）**、**WPS 等后台助手**或**停留在密码框的浏览器标签页**。

2. **确认是否是内核拦截 `setReport`**：

```bash
ioreg -r -n "G502 HERO Gaming Mouse" -l -w 0 | grep -E 'IOUserClientCreator|SetReportErrCnt'
```

如果看到 `lghub_agent` 的 `SetReportCnt=0` 且 `SetReportErrCnt` 持续递增，再配合查看 `IOHIDFamily` 日志：

```bash
/usr/bin/log show --last 3m --style compact \
  --predicate 'eventMessage CONTAINS "IOHIDLibUserClient" AND eventMessage CONTAINS "setReport failed"'
```

看到 `0xe00002e2`（`Client not permitted`）时，优先查 `Secure Event Input` 与输入监控权限，通常不需要重装 G HUB 或清空本地配置。
