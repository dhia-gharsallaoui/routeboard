export function timeAgo(date: string | number, now: number = Date.now()): string {
	const t = typeof date === "number" ? date : new Date(date).getTime();
	const s = Math.max(0, Math.round((now - t) / 1000));
	if (s < 5) return "just now";
	if (s < 60) return `${s}s ago`;
	const m = Math.round(s / 60);
	if (m < 60) return `${m}m ago`;
	const h = Math.round(m / 60);
	if (h < 48) return `${h}h ago`;
	return `${Math.round(h / 24)}d ago`;
}

/**
 * Timestamp in ms, or undefined when missing. The API sends Go's zero time
 * (year 1) for routes that have never been checked.
 */
export function parseTime(value?: string): number | undefined {
	if (!value) return undefined;
	const t = new Date(value).getTime();
	return Number.isFinite(t) && t > 0 ? t : undefined;
}

export function formatDate(dateStr: string): string {
	return new Date(dateStr).toLocaleString(undefined, {
		dateStyle: "medium",
		timeStyle: "short",
	});
}
