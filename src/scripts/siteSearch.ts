interface SearchEntry {
	title: string;
	description: string;
	href: string;
	date: string;
	topic: string;
	kind: string;
	lang: string;
	tags: string[];
}

interface RankedEntry {
	entry: SearchEntry;
	score: number;
}

const normalize = (value: string) =>
	value
		.normalize('NFKD')
		.replace(/\p{Diacritic}/gu, '')
		.toLocaleLowerCase()
		.trim();

const queryTerms = (query: string) => [...new Set(normalize(query).split(/\s+/).filter(Boolean))];

const rankEntries = (entries: SearchEntry[], query: string): SearchEntry[] => {
	const terms = queryTerms(query);
	if (terms.length === 0) return entries;

	return entries
		.map<RankedEntry>((entry) => {
			const title = normalize(entry.title);
			const description = normalize(entry.description);
			const topic = normalize(entry.topic);
			const kind = normalize(entry.kind);
			const tags = normalize(entry.tags.join(' '));
			const combined = `${title} ${description} ${topic} ${kind} ${tags}`;

			if (!terms.every((term) => combined.includes(term))) return { entry, score: -1 };

			let score = 0;
			for (const term of terms) {
				if (title === term) score += 120;
				else if (title.startsWith(term)) score += 90;
				else if (title.includes(term)) score += 70;
				if (topic.includes(term)) score += 34;
				if (tags.includes(term)) score += 26;
				if (kind.includes(term)) score += 18;
				if (description.includes(term)) score += 10;
			}

			return { entry, score };
		})
		.filter((item) => item.score >= 0)
		.sort((a, b) => b.score - a.score)
		.map((item) => item.entry);
};

const appendHighlightedText = (target: HTMLElement, value: string, query: string) => {
	const terms = queryTerms(query).sort((a, b) => b.length - a.length);
	if (terms.length === 0) {
		target.textContent = value;
		return;
	}

	const lowerValue = value.toLocaleLowerCase();
	const ranges: Array<[number, number]> = [];
	for (const term of terms) {
		let start = 0;
		while (start < lowerValue.length) {
			const index = lowerValue.indexOf(term, start);
			if (index < 0) break;
			ranges.push([index, index + term.length]);
			start = index + term.length;
		}
	}

	if (ranges.length === 0) {
		target.textContent = value;
		return;
	}

	ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
	const merged: Array<[number, number]> = [];
	for (const range of ranges) {
		const previous = merged.at(-1);
		if (previous && range[0] <= previous[1]) previous[1] = Math.max(previous[1], range[1]);
		else merged.push([...range]);
	}

	let cursor = 0;
	for (const [start, end] of merged) {
		if (start > cursor) target.append(document.createTextNode(value.slice(cursor, start)));
		const mark = document.createElement('mark');
		mark.textContent = value.slice(start, end);
		target.append(mark);
		cursor = end;
	}
	if (cursor < value.length) target.append(document.createTextNode(value.slice(cursor)));
};

const initializeSearchDialog = () => {
	for (const dialog of document.querySelectorAll<HTMLDialogElement>('[data-search-dialog]')) {
		if (dialog.dataset.initialized === 'true') continue;

		const input = dialog.querySelector<HTMLInputElement>('[data-search-input]');
		const results = dialog.querySelector<HTMLUListElement>('[data-search-results]');
		const empty = dialog.querySelector<HTMLElement>('[data-search-empty]');
		const count = dialog.querySelector<HTMLElement>('[data-search-count]');
		const status = dialog.querySelector<HTMLElement>('[data-search-status]');
		const groupHeading = dialog.querySelector<HTMLElement>('[data-search-group-heading]');
		const indexUrl = dialog.dataset.searchIndexUrl;
		if (!input || !results || !empty || !count || !status || !groupHeading || !indexUrl) continue;

		dialog.dataset.initialized = 'true';
		let indexPromise: Promise<SearchEntry[]> | null = null;
		let visibleEntries: SearchEntry[] = [];
		let selectedIndex = -1;
		let restoreTarget: HTMLElement | null = null;
		let renderRevision = 0;

		const getIndex = () => {
			indexPromise ??= fetch(indexUrl, { headers: { Accept: 'application/json' } })
				.then((response) => {
					if (!response.ok) throw new Error(`Search index request failed: ${response.status}`);
					return response.json() as Promise<SearchEntry[]>;
				})
				.catch(() => []);
			return indexPromise;
		};

		const setSelectedIndex = (nextIndex: number) => {
			const links = [...results.querySelectorAll<HTMLAnchorElement>('[role="option"]')];
			for (const link of links) link.setAttribute('aria-selected', 'false');

			if (links.length === 0) {
				selectedIndex = -1;
				input.removeAttribute('aria-activedescendant');
				return;
			}

			selectedIndex = (nextIndex + links.length) % links.length;
			const selected = links[selectedIndex];
			selected.setAttribute('aria-selected', 'true');
			input.setAttribute('aria-activedescendant', selected.id);
			selected.scrollIntoView({ block: 'nearest' });
		};

		const renderResults = async () => {
			const revision = ++renderRevision;
			const query = input.value.trim();
			const entries = await getIndex();
			if (revision !== renderRevision) return;
			visibleEntries = rankEntries(entries, query).slice(0, 12);
			results.replaceChildren();
			selectedIndex = -1;
			input.removeAttribute('aria-activedescendant');

			for (const [resultIndex, entry] of visibleEntries.entries()) {
				const item = document.createElement('li');
				item.className = 'site-search__result';

				const link = document.createElement('a');
				link.className = 'site-search__result-link';
				link.id = `site-search-result-${resultIndex}`;
				link.href = entry.href;
				link.setAttribute('role', 'option');
				link.setAttribute('aria-selected', 'false');

				const metadata = document.createElement('div');
				metadata.className = 'site-search__result-meta';
				const topic = document.createElement('span');
				topic.textContent = entry.topic || 'Writing';
				const date = document.createElement('span');
				date.textContent = entry.date;
				metadata.append(topic, date);

				const title = document.createElement('p');
				title.className = 'site-search__result-title';
				title.lang = entry.lang;
				appendHighlightedText(title, entry.title, query);

				const description = document.createElement('p');
				description.className = 'site-search__result-description';
				description.lang = entry.lang;
				appendHighlightedText(description, entry.description, query);

				link.append(metadata, title, description);
				item.append(link);
				results.append(item);
			}

			const resultCount = visibleEntries.length;
			count.textContent = String(resultCount);
			status.textContent = `${resultCount} writing ${resultCount === 1 ? 'result' : 'results'}`;
			empty.hidden = resultCount > 0;
			groupHeading.hidden = resultCount === 0;
			results.hidden = resultCount === 0;
			if (resultCount > 0) setSelectedIndex(0);
		};

		const openDialog = (trigger?: HTMLElement | null) => {
			if (dialog.open) {
				input.focus();
				return;
			}
			restoreTarget = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
			document.dispatchEvent(new Event('site-search:open'));
			dialog.showModal();
			input.setAttribute('aria-expanded', 'true');
			status.textContent = 'Loading writing';
			void renderResults();
			requestAnimationFrame(() => input.focus());
		};

		const closeDialog = () => {
			if (dialog.open) dialog.close();
		};

		for (const trigger of document.querySelectorAll<HTMLElement>('[data-search-open]')) {
			trigger.addEventListener('click', () => openDialog(trigger));
		}

		for (const closeButton of dialog.querySelectorAll<HTMLElement>('[data-search-close]')) {
			closeButton.addEventListener('click', closeDialog);
		}

		input.addEventListener('input', () => void renderResults());
		input.addEventListener('keydown', (event) => {
			if (event.key === 'Escape') {
				event.preventDefault();
				closeDialog();
			} else if (event.key === 'ArrowDown') {
				event.preventDefault();
				setSelectedIndex(selectedIndex + 1);
			} else if (event.key === 'ArrowUp') {
				event.preventDefault();
				setSelectedIndex(selectedIndex - 1);
			} else if (event.key === 'Enter' && selectedIndex >= 0) {
				event.preventDefault();
				window.location.assign(visibleEntries[selectedIndex].href);
			}
		});

		dialog.addEventListener('click', (event) => {
			if (event.target === dialog) closeDialog();
		});

		dialog.addEventListener('close', () => {
			renderRevision += 1;
			input.setAttribute('aria-expanded', 'false');
			input.value = '';
			input.removeAttribute('aria-activedescendant');
			const fallbackTarget = document.querySelector<HTMLElement>('[data-search-open]');
			if (restoreTarget?.getClientRects().length) restoreTarget.focus();
			else fallbackTarget?.focus();
			restoreTarget = null;
		});

		document.addEventListener('keydown', (event) => {
			if (event.key === 'Escape' && dialog.open) {
				event.preventDefault();
				closeDialog();
				return;
			}

			const target = event.target;
			const isEditing =
				target instanceof HTMLInputElement ||
				target instanceof HTMLTextAreaElement ||
				target instanceof HTMLSelectElement ||
				(target instanceof HTMLElement && target.isContentEditable);
			const isShortcut =
				(event.key.toLocaleLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) || event.key === '/';

			if (isShortcut && !isEditing) {
				event.preventDefault();
				openDialog();
			}
		});
	}
};

initializeSearchDialog();
