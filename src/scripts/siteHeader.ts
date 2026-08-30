const initializeSiteHeader = () => {
	for (const header of document.querySelectorAll<HTMLElement>('[data-site-header]')) {
		if (header.dataset.initialized === 'true') continue;

		const toggle = header.querySelector<HTMLButtonElement>('[data-menu-toggle]');
		const panel = header.querySelector<HTMLElement>('[data-mobile-nav]');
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

		window.matchMedia('(min-width: 760px)').addEventListener('change', (event) => {
			if (event.matches) closeMenu();
		});
	}
};

initializeSiteHeader();
