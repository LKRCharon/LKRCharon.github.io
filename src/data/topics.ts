export const TOPICS = {
	'agent-systems': {
		label: 'Agent Systems',
	},
	'systems-infrastructure': {
		label: 'Systems & Infrastructure',
	},
	algorithms: {
		label: 'Algorithms',
	},
	'research-engineering': {
		label: 'Research Engineering',
	},
	'tools-design': {
		label: 'Tools & Design',
	},
} as const;

export type TopicSlug = keyof typeof TOPICS;

export function getTopic(slug: TopicSlug) {
	return TOPICS[slug];
}
