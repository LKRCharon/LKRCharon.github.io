import { getCollection } from 'astro:content';

interface SearchMetadata {
	topic?: string;
	kind?: string;
	draft?: boolean;
	lang?: string;
}

const dateFormatter = new Intl.DateTimeFormat('en-US', {
	month: 'short',
	day: 'numeric',
	year: 'numeric',
});
const topicLabels: Record<string, string> = {
	'agent-systems': 'Agent Systems',
	'systems-infrastructure': 'Systems & Infrastructure',
	algorithms: 'Algorithms',
	'research-engineering': 'Research Engineering',
	'tools-design': 'Tools & Design',
};
const formatTopic = (topic = '') =>
	topicLabels[topic] ||
	topic
		.split('-')
		.filter(Boolean)
		.map((part) => part.charAt(0).toLocaleUpperCase() + part.slice(1))
		.join(' ');

export async function GET() {
	const posts = (await getCollection('blog'))
		.filter((post) => !(post.data as typeof post.data & SearchMetadata).draft)
		.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
	const index = posts.map((post) => {
		const metadata = post.data as typeof post.data & SearchMetadata;
		return {
			title: post.data.title,
			description: post.data.description,
			href: `/blog/${post.id}/`,
			date: dateFormatter.format(post.data.pubDate),
			topic: formatTopic(metadata.topic),
			kind: metadata.kind ?? '',
			lang: metadata.lang ?? 'en',
			tags: post.data.tags ?? [],
		};
	});

	return new Response(JSON.stringify(index), {
		headers: {
			'Cache-Control': 'public, max-age=0, must-revalidate',
			'Content-Type': 'application/json; charset=utf-8',
		},
	});
}
