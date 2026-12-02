export interface PostArtwork {
	src: string;
	alt: string;
}

const artworkBySlug: Record<string, PostArtwork> = {
	'algorithms/catalan-number-binary-trees': {
		src: '/images/catalan-paths.png',
		alt: 'A lattice path and its diagonal boundary used to explain Catalan numbers.',
	},
	'curation/gbt-7714-word-reference-style': {
		src: '/images/reference-layout.png',
		alt: 'A structured reference list on a document page.',
	},
	'curation/paper-figure-color-palettes': {
		src: '/images/palette-atlas.png',
		alt: 'Rows of coordinated colors for scientific figures.',
	},
};

export function getPostArtwork(id: string) {
	return artworkBySlug[id];
}
