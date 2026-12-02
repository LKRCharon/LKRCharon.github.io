const initializeBackToTop = () => {
	for (const button of document.querySelectorAll<HTMLButtonElement>('[data-back-to-top]')) {
		if (button.dataset.initialized === 'true') continue;
		button.dataset.initialized = 'true';

		const updateVisibility = () => {
			if (window.scrollY > 380) button.setAttribute('data-visible', '');
			else button.removeAttribute('data-visible');
		};

		button.addEventListener('click', () => {
			const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
		});

		window.addEventListener('scroll', updateVisibility, { passive: true });
		updateVisibility();
	}
};

initializeBackToTop();
