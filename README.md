# LKRCharon Blog

基于 Astro 6 构建的个人博客，当前部署在 GitHub Pages：

- 线上地址：[https://lkrcharon.github.io](https://lkrcharon.github.io)

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/withastro/astro/tree/latest/examples/blog)
[![Open with CodeSandbox](https://assets.codesandbox.io/github/button-edit-lime.svg)](https://codesandbox.io/p/sandbox/github/withastro/astro/tree/latest/examples/blog)
[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/withastro/astro?devcontainer_path=.devcontainer/blog/devcontainer.json)

## Tech Stack

- Astro `6.1.7`
- MDX (`@astrojs/mdx`)
- RSS (`@astrojs/rss`)
- Sitemap (`@astrojs/sitemap`)
- Tailwind CSS 4 (`tailwindcss` + `@tailwindcss/vite`)

## Local Development

```bash
npm install
npm run dev
```

本地开发地址默认是 `http://localhost:4321`。

## Build & Preview

```bash
npm run build
npm run preview
```

构建产物位于 `dist/`。

## 收藏

- 设计参考（DESIGN.md）：[https://getdesign.md/](https://getdesign.md/)

## Write a New Post

在 `src/content/blog/` 下新建 `.md` 或 `.mdx` 文件。

示例 frontmatter：

```md
---
title: '你的标题'
description: '一句简介'
pubDate: '2026-04-18'
updatedDate: '2026-04-18'
tags:
  - astro
  - 建站
---

正文内容...
```

`heroImage` 是可选字段；不填就不会显示封面图，也不会使用模板默认图。
`tags` 也是可选字段，推荐每篇写 2-5 个，方便后续检索和归档。

## Deploy (GitHub Pages)

项目已配置 GitHub Actions 自动部署：

- 工作流文件：`.github/workflows/deploy.yml`
- 触发方式：推送到 `main` 分支
- 发布目录：`dist/`（由 Action 构建后上传）

如果是首次接入，请确认仓库设置：

1. `Settings -> Pages`
2. `Build and deployment` 选择 `GitHub Actions`

## Deploy to Myten

生产博客由 Myten 上的自定义 Nginx 实例提供。运行 `npm run deploy:myten` 会先从已登录的 Limen Hub 导出已发布文章与图片，再构建并切换一个新的静态站点 release。草稿不会进入导出包。

Hub 发布时同样会从当前 `main` 构建，并把已发布内容重新合入，因此后续博客代码更新和 Hub 文章共用一条生产站点链路。

## Project Structure

```text
.
├── public/
├── src/
│   ├── components/
│   ├── content/
│   │   └── blog/
│   ├── layouts/
│   ├── pages/
│   └── styles/
├── .github/workflows/deploy.yml
├── astro.config.mjs
├── package.json
└── README.md
```

## Notes

- 站点根地址在 `astro.config.mjs` 的 `site` 字段中维护。
- 若后续要绑定自定义域名，可在仓库根目录新增 `public/CNAME`。
