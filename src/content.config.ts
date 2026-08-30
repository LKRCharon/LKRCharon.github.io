import { glob } from 'astro/loaders';
import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';

const blog = defineCollection({
	// Load Markdown and MDX files in the `src/content/blog/` directory.
	loader: glob({ base: './src/content/blog', pattern: '**/*.{md,mdx}' }),
	// Type-check frontmatter using a schema
	schema: ({ image }) => z.object({
		title: z.string(),
		description: z.string(),
		pubDate: z.coerce.date(),
		updatedDate: z.coerce.date().optional(),
		heroImage: image().optional(),
		lang: z.enum(['en', 'zh-CN']).default('en'),
		topic: z.enum([
			'agent-systems',
			'systems-infrastructure',
			'algorithms',
			'research-engineering',
			'tools-design',
		]),
		tags: z.array(z.string().trim().min(1)).default([]),
		kind: z.enum(['tutorial', 'essay', 'note', 'research-note', 'reference', 'postmortem']).default('note'),
		series: z.string().trim().min(1).optional(),
		seriesOrder: z.number().int().positive().optional(),
		featured: z.boolean().default(false),
		draft: z.boolean().default(false),
		toc: z.boolean().default(true),
		readingProgress: z.boolean().default(true),
	}),
});

export const collections = { blog };
