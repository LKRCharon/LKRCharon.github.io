const initializeSiteHeader = () => {
	for (const header of document.querySelectorAll<HTMLElement>('[data-site-header]')) {
		if (header.dataset.initialized === 'true') continue;

		const toggle = header.querySelector<HTMLButtonElement>('[data-menu-toggle]');
		const panel = header.querySelector<HTMLElement>('[data-mobile-nav]');
		const themeToggle = header.querySelector<HTMLButtonElement>('[data-theme-toggle]');
		if (!toggle || !panel) continue;

		header.dataset.initialized = 'true';

		const closeMenu = (restoreFocus = false) => {
			toggle.setAttribute('aria-expanded', 'false');
			toggle.setAttribute('aria-label', 'Open menu');
			toggle.title = 'Open menu';
			panel.hidden = true;
			if (restoreFocus) toggle.focus();
		};

		const openMenu = () => {
			toggle.setAttribute('aria-expanded', 'true');
			toggle.setAttribute('aria-label', 'Close menu');
			toggle.title = 'Close menu';
			panel.hidden = false;
			panel.querySelector<HTMLElement>('a')?.focus();
		};

		const savedTheme = () => {
			try {
				return localStorage.getItem('site-theme');
			} catch {
				return null;
			}
		};

		const syncThemeLabel = () => {
			if (!themeToggle) return;
			const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
			const action = nextTheme === 'dark' ? 'Use dark mode' : 'Use light mode';
			themeToggle.setAttribute('aria-label', action);
			themeToggle.title = action;
		};

		const setTheme = (theme: 'light' | 'dark', persist = false) => {
			document.documentElement.dataset.theme = theme;
			if (persist) {
				try {
					localStorage.setItem('site-theme', theme);
				} catch {}
			}
			syncThemeLabel();
		};

		syncThemeLabel();
		themeToggle?.addEventListener('click', () => {
			setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark', true);
		});
		window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (event) => {
			if (!savedTheme()) setTheme(event.matches ? 'dark' : 'light');
		});

		toggle.addEventListener('click', () => {
			if (toggle.getAttribute('aria-expanded') === 'true') closeMenu();
			else openMenu();
		});

		document.addEventListener('keydown', (event) => {
			if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
				event.preventDefault();
				closeMenu(true);
			}
		});

		document.addEventListener('pointerdown', (event) => {
			if (toggle.getAttribute('aria-expanded') !== 'true') return;
			if (event.target instanceof Node && !header.contains(event.target)) closeMenu();
		});

		panel.addEventListener('click', (event) => {
			if (event.target instanceof Element && event.target.closest('a')) closeMenu();
		});

		document.addEventListener('site-search:open', () => closeMenu());

		window.matchMedia('(min-width: 960px)').addEventListener('change', (event) => {
			if (event.matches) closeMenu();
		});
	}
};

initializeSiteHeader();
