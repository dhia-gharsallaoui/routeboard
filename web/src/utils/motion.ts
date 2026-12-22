// Shared motion vocabulary. CSS uses the same curves through --ease-* tokens in index.css.

/** Fast start, long soft landing: entrances, reflow, sliding highlights. */
export const EASE_OUT = "cubic-bezier(0.16, 1, 0.3, 1)";

/** Durations in ms. */
export const DUR = { fast: 140, base: 220, slow: 320 } as const;

export function reducedMotion(): boolean {
	return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Layout position of `el` inside `container`, ignoring transforms (so it is
 * safe to read while FLIP animations run). `container` must be positioned.
 */
export function offsetWithin(el: HTMLElement, container: HTMLElement): { x: number; y: number } {
	let x = 0;
	let y = 0;
	let node: HTMLElement | null = el;
	while (node && node !== container) {
		x += node.offsetLeft;
		y += node.offsetTop;
		const parent = node.offsetParent as HTMLElement | null;
		if (parent && parent !== container && !container.contains(parent)) break;
		node = parent;
	}
	return { x, y };
}
