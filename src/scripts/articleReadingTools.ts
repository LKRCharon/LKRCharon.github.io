const ARTICLE_SELECTOR = '[data-article-page]';

function copyTextFallback(text: string): boolean {
	const textArea = document.createElement('textarea');
	textArea.value = text;
	textArea.setAttribute('readonly', '');
	textArea.style.position = 'fixed';
	textArea.style.opacity = '0';
	document.body.append(textArea);
	textArea.select();
	const copied = document.execCommand('copy');
	textArea.remove();
	return copied;
}

async function copyText(text: string): Promise<void> {
	if (navigator.clipboard && window.isSecureContext) {
		await navigator.clipboard.writeText(text);
		return;
	}

	if (!copyTextFallback(text)) throw new Error('Clipboard access is unavailable');
}

function enhanceCodeBlocks(root: HTMLElement): void {
	const blocks = root.querySelectorAll<HTMLPreElement>('[data-article-body] pre:not([data-code-enhanced])');

	for (const pre of blocks) {
		pre.dataset.codeEnhanced = 'true';
		const code = pre.querySelector('code');
		if (!code || !pre.parentNode) continue;

		const language = pre.dataset.language || code.className.match(/language-([^\s]+)/)?.[1] || 'text';
		const filename = pre.dataset.filename || code.dataset.filename;
		const wrapper = document.createElement('div');
		wrapper.className = 'article-code-block';
		wrapper.setAttribute('role', 'group');
		wrapper.setAttribute('aria-label', `${language} code block`);

		const toolbar = document.createElement('div');
		toolbar.className = 'article-code-toolbar';

		const descriptor = document.createElement('span');
		descriptor.className = 'article-code-descriptor';
		const languageLabel = document.createElement('span');
		languageLabel.textContent = language;
		descriptor.append(languageLabel);
		if (filename) {
			const separator = document.createElement('span');
			separator.textContent = '·';
			separator.setAttribute('aria-hidden', 'true');
			const filenameLabel = document.createElement('span');
			filenameLabel.textContent = filename;
			descriptor.append(separator, filenameLabel);
		}

		const status = document.createElement('span');
		status.className = 'sr-only';
		status.setAttribute('role', 'status');
		status.setAttribute('aria-live', 'polite');

		const button = document.createElement('button');
		button.className = 'article-code-copy';
		button.type = 'button';
		button.textContent = 'Copy';
		button.setAttribute('aria-label', `Copy ${language} code`);

		let resetTimer = 0;
		button.addEventListener('click', async () => {
			window.clearTimeout(resetTimer);
			try {
				await copyText(code.textContent ?? '');
				button.textContent = 'Copied';
				button.dataset.state = 'copied';
				status.textContent = 'Code copied to clipboard.';
			} catch {
				button.textContent = 'Copy failed';
				button.dataset.state = 'error';
				status.textContent = 'Code could not be copied.';
			}

			resetTimer = window.setTimeout(() => {
				button.textContent = 'Copy';
				button.removeAttribute('data-state');
				status.textContent = '';
			}, 1800);
		});

		pre.parentNode.insertBefore(wrapper, pre);
		toolbar.append(descriptor, button, status);
		wrapper.append(toolbar, pre);
	}
}

function initializeReadingState(root: HTMLElement): void {
	const progress = document.querySelector<HTMLElement>('[data-reading-progress]');
	const articleBody = root.querySelector<HTMLElement>('[data-article-body]');
	const headings = Array.from(articleBody?.querySelectorAll<HTMLElement>('h2[id], h3[id]') ?? []);
	const tocLinks = Array.from(root.querySelectorAll<HTMLAnchorElement>('[data-toc-link]'));
	if (!articleBody) return;

	let frame = 0;
	let currentHeadingId = '';
	const getLinkTargetId = (link: HTMLAnchorElement) => {
		try {
			return decodeURIComponent(link.hash.slice(1));
		} catch {
			return link.hash.slice(1);
		}
	};

	const setActiveHeading = (id: string) => {
		if (!id || id === currentHeadingId) return;
		currentHeadingId = id;
		for (const link of tocLinks) {
			if (getLinkTargetId(link) === id) link.setAttribute('aria-current', 'location');
			else link.removeAttribute('aria-current');
		}
	};

	const update = () => {
		frame = 0;
		const marker = Math.min(180, window.innerHeight * 0.24);
		let active = headings[0];

		for (const heading of headings) {
			if (heading.getBoundingClientRect().top <= marker) active = heading;
			else break;
		}

		if (active?.id) setActiveHeading(active.id);

		if (progress) {
			const articleTop = root.getBoundingClientRect().top + window.scrollY;
			const articleBottom = articleBody.getBoundingClientRect().bottom + window.scrollY;
			const distance = Math.max(1, articleBottom - articleTop - window.innerHeight);
			const value = Math.min(1, Math.max(0, (window.scrollY - articleTop) / distance));
			progress.style.transform = `scaleX(${value})`;
			progress.setAttribute('aria-valuenow', String(Math.round(value * 100)));
		}
	};

	const requestUpdate = () => {
		if (!frame) frame = window.requestAnimationFrame(update);
	};

	window.addEventListener('scroll', requestUpdate, { passive: true });
	window.addEventListener('resize', requestUpdate, { passive: true });
	update();

	for (const link of tocLinks) {
		link.addEventListener('click', () => {
			const mobileToc = link.closest<HTMLDetailsElement>('[data-mobile-toc]');
			if (mobileToc) mobileToc.open = false;
		});
	}
}

function initializeArticle(root: HTMLElement): void {
	if (root.dataset.readingToolsReady === 'true') return;
	root.dataset.readingToolsReady = 'true';
	enhanceCodeBlocks(root);
	initializeReadingState(root);
}

function initializeAllArticles(): void {
	document.querySelectorAll<HTMLElement>(ARTICLE_SELECTOR).forEach(initializeArticle);
}

if (document.readyState === 'loading') {
	document.addEventListener('DOMContentLoaded', initializeAllArticles, { once: true });
} else {
	initializeAllArticles();
}
