const fullDateFormatter = new Intl.DateTimeFormat('en-US', {
	year: 'numeric',
	month: 'short',
	day: 'numeric',
});

const monthDayFormatter = new Intl.DateTimeFormat('en-US', {
	month: 'short',
	day: 'numeric',
});

export function formatFullDate(date: Date): string {
	return fullDateFormatter.format(date);
}

export function formatMonthDay(date: Date): string {
	return monthDayFormatter.format(date);
}

export function estimateReadingMinutes(source = ''): number {
	const readableText = source
		.replace(/```[\s\S]*?```/g, ' ')
		.replace(/<[^>]*>/g, ' ')
		.replace(/[#*_`>$\[\]{}()\\|=-]/g, ' ');
	const hanCharacters = readableText.match(/\p{Script=Han}/gu)?.length ?? 0;
	const latinWords = readableText.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.filter(
		(word) => !/\p{Script=Han}/u.test(word),
	).length ?? 0;

	return Math.max(1, Math.ceil(hanCharacters / 350 + latinWords / 220));
}

export function isLaterDate(candidate: Date | undefined, baseline: Date): candidate is Date {
	return Boolean(candidate && candidate.valueOf() > baseline.valueOf());
}
