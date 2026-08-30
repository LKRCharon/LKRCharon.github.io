import * as echarts from 'echarts/core';
import { HeatmapChart, LineChart, ScatterChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

echarts.use([
	HeatmapChart,
	LineChart,
	ScatterChart,
	GridComponent,
	TooltipComponent,
	CanvasRenderer,
]);

function chartColors() {
	const styles = getComputedStyle(document.documentElement);
	const token = (name: string, fallback: string) => styles.getPropertyValue(name).trim() || fallback;

	return {
		accent: token('--color-brand', '#0066cc'),
		accentSoft: token('--color-brand-soft', '#edf5ff'),
		canvas: token('--color-canvas', '#fbfbfc'),
		illegal: token('--color-surface-subtle', '#f5f6f8'),
		line: token('--color-border-strong', '#d2d2d7'),
		lineSoft: token('--color-border', '#e5e5ea'),
		muted: token('--color-text-secondary', '#515154'),
		text: token('--color-text', '#1d1d1f'),
		invalid: '#b4233c',
	};
}

type Point = [number, number];

interface DpStep {
	x: number;
	y: number;
	value: number;
	left: number;
	below: number;
}

interface DpModel {
	n: number;
	table: number[][];
	steps: DpStep[];
	order: Map<string, number>;
}

function prefersReducedMotion() {
	return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function observeResize(element: HTMLElement, callback: () => void) {
	const observer = new ResizeObserver(callback);
	observer.observe(element);
	return () => observer.disconnect();
}

function buildDpModel(n: number): DpModel {
	const table = Array.from({ length: n + 1 }, () => Array<number>(n + 1).fill(0));
	const steps: DpStep[] = [];
	const order = new Map<string, number>();

	for (let x = 0; x <= n; x += 1) {
		for (let y = 0; y <= x; y += 1) {
			const left = x > 0 ? table[x - 1][y] : 0;
			const below = y > 0 ? table[x][y - 1] : 0;
			const value = x === 0 && y === 0 ? 1 : left + below;
			table[x][y] = value;
			order.set(`${x},${y}`, steps.length);
			steps.push({ x, y, value, left, below });
		}
	}

	return { n, table, steps, order };
}

function requireElement<T extends Element>(root: HTMLElement, selector: string) {
	const element = root.querySelector<T>(selector);
	if (!element) throw new Error(`Missing element: ${selector}`);
	return element;
}

export function mountCatalanDpTable(root: HTMLElement) {
	if (root.dataset.ready === 'true') return;
	root.dataset.ready = 'true';

	const chartElement = requireElement<HTMLElement>(root, '[data-chart]');
	const select = requireElement<HTMLSelectElement>(root, '[data-grid-size]');
	const playButton = requireElement<HTMLButtonElement>(root, '[data-play]');
	const playIcon = requireElement<HTMLElement>(root, '[data-play-icon]');
	const stepButton = requireElement<HTMLButtonElement>(root, '[data-step]');
	const resetButton = requireElement<HTMLButtonElement>(root, '[data-reset]');
	const progress = requireElement<HTMLElement>(root, '[data-chart-progress]');
	const status = requireElement<HTMLElement>(root, '[data-chart-status]');
	root.querySelector('[data-chart-loading]')?.remove();

	const colors = chartColors();
	const reducedMotion = prefersReducedMotion();
	const chart = echarts.init(chartElement, undefined, { renderer: 'canvas' });
	let model = buildDpModel(Number(select.value));
	let stepIndex = reducedMotion ? model.steps.length - 1 : 0;
	let timer: number | undefined;

	const setPlayState = (playing: boolean) => {
		playButton.dataset.playing = String(playing);
		playButton.setAttribute('aria-label', playing ? 'Pause animation' : 'Play animation');
		playButton.title = playing ? 'Pause animation' : 'Play animation';
		playIcon.textContent = playing ? '\u2016' : '\u25b6';
	};

	const stop = () => {
		if (timer !== undefined) window.clearInterval(timer);
		timer = undefined;
		setPlayState(false);
	};

	const render = () => {
		const categories = Array.from({ length: model.n + 1 }, (_, index) => String(index));
		const data = [];

		for (let x = 0; x <= model.n; x += 1) {
			for (let y = 0; y <= model.n; y += 1) {
				const illegal = y > x;
				const order = model.order.get(`${x},${y}`);
				const filled = order !== undefined && order <= stepIndex;
				const active = order === stepIndex;
				const value = illegal ? 0 : model.table[x][y];
				data.push({
					value: [x, y, value],
					x,
					y,
					illegal,
					filled,
					display: illegal ? '\u00d7' : filled ? String(value) : '',
					itemStyle: {
						color: illegal
							? colors.illegal
							: active
								? colors.accent
								: filled
									? colors.accentSoft
									: colors.canvas,
						borderColor: colors.lineSoft,
						borderWidth: 1,
					},
					label: {
						color: active ? colors.canvas : illegal ? colors.muted : colors.text,
						fontWeight: active ? 700 : 600,
					},
				});
			}
		}

		const current = model.steps[stepIndex];
		const complete = stepIndex === model.steps.length - 1;
		progress.textContent = `Step ${stepIndex + 1} / ${model.steps.length}`;
		status.textContent =
			current.x === 0 && current.y === 0
				? 'dp[0][0] = 1'
				: `dp[${current.x}][${current.y}] = ${current.left} + ${current.below} = ${current.value}`;
		if (complete) {
			status.textContent += ` - C_${model.n} = ${current.value}`;
		}
		stepButton.disabled = complete;
		chartElement.setAttribute(
			'aria-label',
			`Dynamic programming grid for n equals ${model.n}. ${status.textContent}`,
		);

		chart.setOption({
			animation: !reducedMotion,
			animationDurationUpdate: reducedMotion ? 0 : 220,
			animationEasingUpdate: 'quarticOut',
			grid: { top: 18, right: 18, bottom: 42, left: 48 },
			tooltip: {
				trigger: 'item',
				confine: true,
				backgroundColor: colors.canvas,
				borderColor: colors.line,
				textStyle: { color: colors.text, fontSize: 13 },
				formatter: (params: { data: { x: number; y: number; illegal: boolean; filled: boolean } }) => {
					const cell = params.data;
					if (cell.illegal) return `(${cell.x}, ${cell.y})<br>Invalid: y &gt; x`;
					const order = model.order.get(`${cell.x},${cell.y}`);
					const step = order === undefined ? undefined : model.steps[order];
					if (!cell.filled || !step) return `dp[${cell.x}][${cell.y}]<br>Pending`;
					if (cell.x === 0 && cell.y === 0) return 'dp[0][0] = 1';
					return `dp[${cell.x}][${cell.y}] = ${step.left} + ${step.below} = ${step.value}`;
				},
			},
			xAxis: {
				type: 'category',
				name: 'x',
				nameLocation: 'end',
				data: categories,
				axisLine: { lineStyle: { color: colors.line } },
				axisTick: { show: false },
				axisLabel: { color: colors.muted, fontSize: 12 },
				splitArea: { show: false },
			},
			yAxis: {
				type: 'category',
				name: 'y',
				nameLocation: 'end',
				data: categories,
				axisLine: { lineStyle: { color: colors.line } },
				axisTick: { show: false },
				axisLabel: { color: colors.muted, fontSize: 12 },
				splitArea: { show: false },
			},
			series: [
				{
					id: 'dp-grid',
					type: 'heatmap',
					data,
					label: {
						show: true,
						fontSize: 13,
						formatter: (params: { data: { display: string } }) => params.data.display,
					},
					emphasis: {
						itemStyle: { borderColor: colors.accent, borderWidth: 2 },
					},
				},
			],
		});
	};

	const play = () => {
		if (reducedMotion) {
			stepIndex = model.steps.length - 1;
			render();
			return;
		}
		if (stepIndex >= model.steps.length - 1) {
			stepIndex = 0;
			render();
		}
		setPlayState(true);
		timer = window.setInterval(() => {
			stepIndex += 1;
			render();
			if (stepIndex >= model.steps.length - 1) stop();
		}, 420);
	};

	playButton.addEventListener('click', () => {
		if (timer !== undefined) stop();
		else play();
	});
	stepButton.addEventListener('click', () => {
		stop();
		if (stepIndex < model.steps.length - 1) stepIndex += 1;
		render();
	});
	resetButton.addEventListener('click', () => {
		stop();
		stepIndex = 0;
		render();
	});
	select.addEventListener('change', () => {
		stop();
		model = buildDpModel(Number(select.value));
		stepIndex = reducedMotion ? model.steps.length - 1 : 0;
		render();
		if (!reducedMotion) play();
	});

	render();
	const stopResizeObserver = observeResize(chartElement, () => chart.resize());
	if (!reducedMotion) window.setTimeout(play, 260);

	return () => {
		stop();
		stopResizeObserver();
		chart.dispose();
	};
}

export function mountCatalanReflection(root: HTMLElement) {
	if (root.dataset.ready === 'true') return;
	root.dataset.ready = 'true';

	const chartElement = requireElement<HTMLElement>(root, '[data-chart]');
	const reflectButton = requireElement<HTMLButtonElement>(root, '[data-reflect]');
	const status = requireElement<HTMLElement>(root, '[data-chart-status]');
	root.querySelector('[data-chart-loading]')?.remove();

	const colors = chartColors();
	const reducedMotion = prefersReducedMotion();
	const chart = echarts.init(chartElement, undefined, { renderer: 'canvas' });
	const original: Point[] = [
		[0, 0],
		[1, 0],
		[1, 1],
		[1, 2],
		[2, 2],
		[3, 2],
		[3, 3],
	];
	const firstCrossingIndex = 3;
	const reflected: Point[] = original.map(([x, y], index) =>
		index <= firstCrossingIndex ? [y - 1, x + 1] : [x, y],
	);
	let isReflected = false;

	const render = () => {
		const path = isReflected ? reflected : original;
		const pathColor = isReflected ? colors.accent : colors.invalid;
		reflectButton.textContent = isReflected ? 'Restore path' : 'Reflect path';
		reflectButton.setAttribute('aria-pressed', String(isReflected));
		status.textContent = isReflected
			? 'Reflected prefix starts at (-1, 1); P and the suffix stay fixed.'
			: 'Invalid path RUURRU; first crossing P = (1, 2).';
		chartElement.setAttribute(
			'aria-label',
			isReflected
				? 'The reflected path from negative one comma one to three comma three.'
				: 'An invalid path from zero comma zero to three comma three crossing above y equals x.',
		);

		chart.setOption({
			animation: !reducedMotion,
			animationDurationUpdate: reducedMotion ? 0 : 480,
			animationEasingUpdate: 'quarticOut',
			grid: { top: 22, right: 26, bottom: 44, left: 50 },
			tooltip: {
				trigger: 'item',
				confine: true,
				backgroundColor: colors.canvas,
				borderColor: colors.line,
				textStyle: { color: colors.text, fontSize: 13 },
				formatter: (params: { seriesId: string; data: Point; dataIndex: number }) => {
					if (params.seriesId === 'crossing') return 'First crossing P = (1, 2)';
					if (params.seriesId === 'start') {
						return isReflected ? "Reflected start S' = (-1, 1)" : 'Start S = (0, 0)';
					}
					const [x, y] = params.data;
					return `Step ${params.dataIndex}: (${x}, ${y})`;
				},
			},
			xAxis: {
				type: 'value',
				name: 'x',
				min: -1,
				max: 3,
				interval: 1,
				axisLine: { lineStyle: { color: colors.line } },
				axisTick: { show: false },
				axisLabel: { color: colors.muted, fontSize: 12 },
				splitLine: { lineStyle: { color: colors.lineSoft } },
			},
			yAxis: {
				type: 'value',
				name: 'y',
				min: 0,
				max: 4,
				interval: 1,
				axisLine: { lineStyle: { color: colors.line } },
				axisTick: { show: false },
				axisLabel: { color: colors.muted, fontSize: 12 },
				splitLine: { lineStyle: { color: colors.lineSoft } },
			},
			series: [
				{
					id: 'boundary',
					type: 'line',
					data: [
						[0, 0],
						[3, 3],
					],
					symbol: 'none',
					silent: true,
					lineStyle: { color: colors.muted, type: 'dashed', width: 1.5 },
				},
				{
					id: 'reflection-axis',
					type: 'line',
					data: [
						[-1, 0],
						[3, 4],
					],
					symbol: 'none',
					silent: true,
					lineStyle: { color: colors.accent, type: 'dotted', width: 1.5, opacity: 0.7 },
				},
				{
					id: 'catalan-path',
					name: 'Path',
					type: 'line',
					data: path,
					symbol: 'circle',
					symbolSize: 8,
					lineStyle: { color: pathColor, width: 3 },
					itemStyle: { color: pathColor, borderColor: colors.canvas, borderWidth: 2 },
					emphasis: { scale: 1.25 },
					z: 4,
				},
				{
					id: 'crossing',
					type: 'scatter',
					data: [[1, 2]],
					symbolSize: 13,
					itemStyle: { color: colors.text, borderColor: colors.canvas, borderWidth: 2 },
					label: { show: true, formatter: 'P', position: 'top', color: colors.text, fontWeight: 700 },
					z: 6,
				},
				{
					id: 'start',
					type: 'scatter',
					data: [path[0]],
					symbolSize: 10,
					itemStyle: { color: pathColor, borderColor: colors.canvas, borderWidth: 2 },
					label: {
						show: true,
						formatter: isReflected ? "S'" : 'S',
						position: 'left',
						color: colors.text,
						fontWeight: 700,
					},
					z: 6,
				},
			],
		});
	};

	const toggleReflection = () => {
		isReflected = !isReflected;
		render();
	};

	reflectButton.addEventListener('click', toggleReflection);
	chart.on('click', (params) => {
		if (params.seriesId === 'catalan-path') toggleReflection();
	});
	render();
	const stopResizeObserver = observeResize(chartElement, () => chart.resize());

	return () => {
		stopResizeObserver();
		chart.dispose();
	};
}
