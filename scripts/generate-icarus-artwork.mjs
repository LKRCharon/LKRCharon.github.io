import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const outputDir = fileURLToPath(new URL('../public/images/', import.meta.url));
await mkdir(outputDir, { recursive: true });

const referenceLines = [
	{ y: 196, width: 495, accent: '#485fc7' },
	{ y: 221, width: 552, accent: '#d17a5a' },
	{ y: 246, width: 448, accent: '#485fc7' },
	{ y: 296, width: 560, accent: '#7b8d66' },
	{ y: 321, width: 491, accent: '#485fc7' },
	{ y: 346, width: 532, accent: '#d17a5a' },
	{ y: 396, width: 520, accent: '#485fc7' },
];

const referenceEntries = referenceLines
	.map(
		({ y, width, accent }, index) => `
			<circle cx="205" cy="${y - 4}" r="5" fill="${accent}" />
			<rect x="227" y="${y - 8}" width="${width}" height="7" rx="3.5" fill="#4e5665" opacity="${index % 2 ? '0.58' : '0.76'}" />
			<rect x="227" y="${y + 5}" width="${Math.round(width * (0.72 + (index % 3) * 0.04))}" height="5" rx="2.5" fill="#9ca3af" opacity="0.62" />
		`,
	)
	.join('');

const referenceSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540">
	<rect width="960" height="640" fill="#e9ebef" />
	<g transform="translate(0 -18)">
	<rect x="126" y="82" width="708" height="472" rx="5" fill="#c8cbd2" opacity="0.4" />
	<rect x="118" y="72" width="708" height="472" rx="5" fill="#fbfbfc" />
	<path d="M118 77a5 5 0 0 1 5-5h698a5 5 0 0 1 5 5v58H118Z" fill="#f1f2f4" />
	<text x="176" y="113" fill="#697181" font-family="Arial, sans-serif" font-size="15" font-weight="700" letter-spacing="1.5">RESEARCH DOCUMENT</text>
	<rect x="176" y="155" width="320" height="8" rx="4" fill="#353c49" />
	<rect x="176" y="173" width="510" height="5" rx="2.5" fill="#a2a8b1" />
	<rect x="176" y="184" width="438" height="5" rx="2.5" fill="#c0c4ca" />
	${referenceEntries}
	<rect x="750" y="190" width="1" height="220" fill="#e1e3e7" />
	<rect x="773" y="192" width="9" height="88" rx="4.5" fill="#485fc7" opacity="0.83" />
	<rect x="773" y="292" width="9" height="54" rx="4.5" fill="#d17a5a" opacity="0.83" />
	<rect x="773" y="358" width="9" height="39" rx="4.5" fill="#7b8d66" opacity="0.83" />
	<path d="M176 463h552" stroke="#d8dbe0" stroke-width="1" />
	<rect x="176" y="482" width="260" height="6" rx="3" fill="#d3d6db" />
	<rect x="176" y="496" width="390" height="6" rx="3" fill="#e1e3e7" />
	</g>
</svg>`;

const paletteRows = [
	['#485FC7', '#198F8C', '#D37058', '#D1A34A', '#526F9D', '#7C8F68'],
	['#303E64', '#6678B8', '#91A9D5', '#6C9D91', '#D49A75', '#BD6E72'],
	['#434C56', '#647C76', '#99A78A', '#C8B882', '#D39D86', '#A16D76'],
	['#4C69A5', '#55A4A0', '#95C5B9', '#E2B65F', '#D8835B', '#805F82'],
];

const paletteBlocks = paletteRows
	.map((row, rowIndex) => {
		const y = 174 + rowIndex * 88;
		const swatches = row
			.map((color, index) => {
				const x = 188 + index * 94;
				return `<rect x="${x}" y="${y}" width="76" height="55" rx="3" fill="${color}" />`;
			})
			.join('');
		return `
			<rect x="178" y="${y - 13}" width="9" height="9" rx="4.5" fill="${row[0]}" />
			<rect x="197" y="${y - 12}" width="${190 + rowIndex * 25}" height="5" rx="2.5" fill="#858d99" opacity="0.7" />
			${swatches}
		`;
	})
	.join('');

const paletteSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540">
	<rect width="960" height="640" fill="#e9ebef" />
	<rect x="123" y="74" width="714" height="475" rx="5" fill="#c8cbd2" opacity="0.4" />
	<rect x="115" y="64" width="714" height="475" rx="5" fill="#fbfbfc" />
	<rect x="115" y="64" width="714" height="76" rx="5" fill="#f1f2f4" />
	<path d="M115 136h714" stroke="#e1e3e7" />
	<text x="174" y="108" fill="#444c59" font-family="Arial, sans-serif" font-size="15" font-weight="700" letter-spacing="1.5">FIGURE PALETTES</text>
	${paletteBlocks}
	<path d="M178 532h573" stroke="#e1e3e7" />
</svg>`;

await Promise.all([
	sharp(Buffer.from(referenceSvg)).png({ compressionLevel: 9 }).toFile(`${outputDir}/reference-layout.png`),
	sharp(Buffer.from(paletteSvg)).png({ compressionLevel: 9 }).toFile(`${outputDir}/palette-atlas.png`),
]);

console.log(`Generated Icarus-inspired writing artwork in ${outputDir}`);
