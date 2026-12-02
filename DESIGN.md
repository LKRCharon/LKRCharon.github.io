# Design Brief

This brief adapts the default Icarus theme for an Astro writing site. It records the layout and visual system used by this project; the implementation uses Astro components and does not copy Icarus source files.

## Reference

- Theme: [Hexo Theme Icarus](https://github.com/ppoffice/hexo-theme-icarus)
- Demo: [Icarus Theme Demo](https://ppoffice.github.io/hexo-theme-icarus/)
- Source license: MIT, copyright PPOffice (2020)
- Inspected: 2026-11-30
- Variant: default light appearance, with the dark appearance adapted from the same theme

## Style Card

```yaml
style_name: icarus-blog-v1
source_type: frontend
usage_domain:
  - personal blog
  - technical writing
layout:
  density: medium
  alignment: three-column editorial grid
  composition: author sidebar, article stream, utility sidebar
typography:
  body: compact sans-serif with comfortable reading line-height
  headings: charcoal, medium weight, sentence case
  metadata: small, muted, tabular dates
color:
  palette_type: pale neutral canvas with white panels and blue links
  accent_count: 1
  contrast: high for text, restrained for decoration
shape:
  corner_radius: 3-4px
  line_width: 1px
  marker_style: compact counts and taxonomy links
impression:
  - familiar
  - content-led
  - practical
  - crisp
  - quietly colorful
```

## Layout

- Use a slim white navigation bar across the viewport.
- On wide screens, place author information and categories at the left, the main page in the center, and recent posts, archives, and tags at the right.
- On article pages, keep the author sidebar and give the reading column more room; place the table of contents beside the prose where there is enough width.
- On tablet screens, retain the author sidebar and center column. On phones, prioritize the article stream and keep navigation, search, categories, tags, archives, and theme controls available from the header or page content.
- Keep the main page width bounded. Preserve natural content height instead of stretching sparse pages to fill the viewport.

## Visual Language

- Use a pale gray page canvas, white content panels, charcoal text, hairline borders, and a clear medium-blue link and action color.
- Keep surfaces square and compact. Use a restrained shadow to separate white panels from the canvas.
- Put genuine article artwork above the title and metadata. Use the article's actual title, excerpt, category, date, reading time, and tags to identify the entry.
- Use small square image crops in the recent-post widget, count blocks for categories and archives, and simple tag links for taxonomy.
- Keep body copy left aligned. Make article headings distinct through size and spacing, not decorative rules or extra text.
- Support both light and dark appearance with the same spacing, borders, and component structure.

## Interaction

- Keep primary navigation visible on desktop and expose it through the mobile menu on smaller screens.
- Preserve keyboard-accessible search, visible focus, article table of contents, reading progress, and previous/next article links.
- Provide a direct light/dark toggle and a back-to-top control for long pages.
- Respect reduced-motion preferences and keep hover motion limited to a small image-scale or color change.

## Copy Rules

Follow the project-level rules in `AGENTS.md` for every frontend task. Avoid redundant subtitles, helper text, and explanatory filler. Article excerpts and metadata remain when they help readers choose or identify a post.

## Transfer Brief

Use Icarus's recognizable structure throughout the site: a compact navigation strip, white card surfaces on a light gray canvas, blue links, a profile-and-category sidebar, recent-post and taxonomy widgets, and image-led article cards. Keep the reading experience clear and responsive, and retain the site's existing search, directory, and article-reading functions.
