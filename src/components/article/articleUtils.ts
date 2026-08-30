import type { MarkdownHeading } from 'astro';
import type { CollectionEntry } from 'astro:content';

export type ArticleData = CollectionEntry<'blog'>['data'] & {
	lang?: string;
	topic?: string;
	kind?: string;
	draft?: boolean;
	toc?: boolean;
	readingProgress?: boolean;
};

const TOPIC_LABELS: Record<string, string> = {
	'agent-systems': 'Agent Systems',
	'systems-infrastructure': 'Systems & Infrastructure',
	algorithms: 'Algorithms',
	algorithm: 'Algorithms',
	'research-engineering': 'Research Engineering',
	'tools-design': 'Tools & Design',
	curation: 'Tools & Design',
};

const TAG_TOPICS: Array<[RegExp, string]> = [
	[/algorithm|dynamic programming|catalan|combinatorics|acm/i, 'Algorithms'],
	[/system|infrastructure|redis|distributed/i, 'Systems & Infrastructure'],
	[/agent|llm|memory/i, 'Agent Systems'],
	[/research engineering|benchmark|reproduc/i, 'Research Engineering'],
	[/design|visual|color|writing|reference|word|绘图|配色|写作|参考文献/i, 'Tools & Design'],
];

export function articleHref(id: string): string {
	return `/blog/${id.replace(/^\/+|\/+$/g, '')}/`;
}

export function inferArticleLanguage(explicitLanguage: string | undefined, source: string): string {
	const candidate = explicitLanguage?.trim();
	if (candidate && /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(candidate)) return candidate;

	const cjkCharacters = source.match(/[\u3400-\u9fff]/g)?.length ?? 0;
	const latinWords = source.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)?.length ?? 0;
	return cjkCharacters >= 24 && cjkCharacters > latinWords ? 'zh-CN' : 'en';
}

export function estimateReadingMinutes(source: string): number {
	const withoutCode = source
		.replace(/```[\s\S]*?```/g, ' ')
		.replace(/`[^`]*`/g, ' ')
		.replace(/<[^>]+>/g, ' ')
		.replace(/[#[\]()*_>~-]/g, ' ');
	const cjkCharacters = withoutCode.match(/[\u3400-\u9fff]/g)?.length ?? 0;
	const latinWords = withoutCode.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g)?.length ?? 0;

	return Math.max(1, Math.ceil(cjkCharacters / 350 + latinWords / 220));
}

function cleanHeadingLabel(label: string): string {
	return label
		.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
		.replace(/\$([^$]+)\$/g, '$1')
		.replace(/<[^>]+>/g, '')
		.replace(/\\([*_`~])/g, '$1')
		.replace(/[*_`~]/g, '')
		.replace(/\s+#+\s*$/, '')
		.trim();
}

export function getReadableHeadings(headings: MarkdownHeading[], source: string): MarkdownHeading[] {
	const sourceWithoutFences = source.replace(/```[\s\S]*?```/g, '');
	const authoredHeadings = Array.from(sourceWithoutFences.matchAll(/^(#{2,3})[\t ]+(.+?)\s*$/gm)).map(
		([, marker, label]) => ({ depth: marker.length, text: cleanHeadingLabel(label) }),
	);
	let authoredIndex = 0;

	return headings.map((heading) => {
		while (
			authoredIndex < authoredHeadings.length &&
			authoredHeadings[authoredIndex]?.depth !== heading.depth
		) {
			authoredIndex += 1;
		}

		const authored = authoredHeadings[authoredIndex];
		if (!authored) return heading;
		authoredIndex += 1;
		return { ...heading, text: authored.text };
	});
}

export function getTopicLabel(topic: string | undefined, tags: string[], id = ''): string {
	const normalizedTopic = topic?.trim().toLowerCase().replace(/[\s&_]+/g, '-');
	if (normalizedTopic && TOPIC_LABELS[normalizedTopic]) return TOPIC_LABELS[normalizedTopic];

	if (topic?.trim()) {
		return topic
			.trim()
			.split(/[-_\s]+/)
			.map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
			.join(' ');
	}

	const evidence = `${id} ${tags.join(' ')}`;
	return TAG_TOPICS.find(([pattern]) => pattern.test(evidence))?.[1] ?? 'Writing';
}

export function isSameCalendarDate(first: Date, second: Date): boolean {
	return (
		first.getUTCFullYear() === second.getUTCFullYear() &&
		first.getUTCMonth() === second.getUTCMonth() &&
		first.getUTCDate() === second.getUTCDate()
	);
}
