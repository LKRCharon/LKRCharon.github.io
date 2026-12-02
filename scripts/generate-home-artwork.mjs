import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const width = 960;
const height = 540;
const left = 104;
const top = 108;
const bottom = 512;
const step = 67;
const commands = ['N', 'N', 'E', 'N', 'E', 'E', 'N', 'N', 'E', 'E', 'N', 'E'];
let gridX = 0;
let gridY = 0;
const points = [[left, bottom]];

for (const command of commands) {
	gridX += command === 'E' ? 1 : 0;
	gridY += command === 'N' ? 1 : 0;
	points.push([left + gridX * step, bottom - gridY * step]);
}

const verticalGrid = Array.from({ length: 7 }, (_, index) => {
	const x = left + index * step;
	return `<line x1="${x}" y1="${top}" x2="${x}" y2="${bottom}" />`;
}).join('');

const horizontalGrid = Array.from({ length: 7 }, (_, index) => {
	const y = top + index * step;
	return `<line x1="${left}" y1="${y}" x2="${left + 6 * step}" y2="${y}" />`;
}).join('');

const path = points.map(([x, y], index) => `${index === 0 ? 'M' : 'L'} ${x} ${y}`).join(' ');
const vertices = points
	.filter((_, index) => index % 2 === 0)
	.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" />`)
	.join('');

const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
	<rect width="${width}" height="${height}" fill="#17231f" />
	<text x="64" y="54" fill="#dbe4d9" font-family="Arial, sans-serif" font-size="17" font-weight="700" letter-spacing="2">CATALAN PATHS / N = 6</text>
	<g fill="none" stroke="#39473f" stroke-width="1">${verticalGrid}${horizontalGrid}</g>
	<path d="M ${left} ${bottom} L ${left + 6 * step} ${top}" fill="none" stroke="#d88a71" stroke-width="3" stroke-dasharray="8 9" />
	<path d="${path}" fill="none" stroke="#e9eddc" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" />
	<g fill="#c6d98d">${vertices}</g>
	<path d="M 708 144h 176" stroke="#4b5950" stroke-width="1" />
	<text x="708" y="194" fill="#99aa9d" font-family="Arial, sans-serif" font-size="14" letter-spacing="1">CATALAN NUMBER</text>
	<text x="704" y="276" fill="#e9eddc" font-family="Georgia, serif" font-size="58">C₆</text>
	<text x="708" y="330" fill="#c6d98d" font-family="Arial, sans-serif" font-size="30" font-weight="700">132</text>
	<text x="708" y="356" fill="#99aa9d" font-family="Arial, sans-serif" font-size="14">valid paths</text>
	<circle cx="717" cy="430" r="5" fill="#e9eddc" />
	<text x="732" y="435" fill="#c9d1c9" font-family="Arial, sans-serif" font-size="13">Dyck path</text>
	<path d="M 712 478h 10" stroke="#d88a71" stroke-width="3" stroke-dasharray="4 4" />
	<text x="732" y="483" fill="#c9d1c9" font-family="Arial, sans-serif" font-size="13">diagonal</text>
	<text x="104" y="530" fill="#87948b" font-family="Arial, sans-serif" font-size="12">REFLECTION ON THE DIAGONAL</text>
</svg>`;

const outputPath = fileURLToPath(new URL('../public/images/catalan-paths.png', import.meta.url));
await mkdir(fileURLToPath(new URL('../public/images/', import.meta.url)), { recursive: true });
await sharp(Buffer.from(svg)).png({ palette: true, colors: 32, compressionLevel: 9 }).toFile(outputPath);
console.log(`Generated ${outputPath}`);
