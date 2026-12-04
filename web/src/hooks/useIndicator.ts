import { type DependencyList, useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { offsetWithin, reducedMotion } from "../utils/motion";

/**
 * One highlight that glides to whichever child matches `activeSelector`
 * (the current nav item, status filter or list row). Moves animate when a
 * render changes the active item or its place; resizes snap so the highlight
 * stays glued to its target while layout changes underneath it.
 *
 * The container must be positioned; render `<span ref={indicatorRef} />` inside it.
 */
export function useIndicator<C extends HTMLElement>(activeSelector: string, deps: DependencyList) {
	const containerRef = useRef<C>(null);
	const indicatorRef = useRef<HTMLSpanElement>(null);

	const place = useCallback(
		(animate: boolean) => {
			const container = containerRef.current;
			const ind = indicatorRef.current;
			if (!container || !ind) return;
			const target = container.querySelector<HTMLElement>(activeSelector);
			if (!target || target.offsetParent === null) {
				ind.dataset.visible = "false";
				return;
			}
			const { x, y } = offsetWithin(target, container);
			const transform = `translate(${x}px, ${y}px)`;
			const width = `${target.offsetWidth}px`;
			const height = `${target.offsetHeight}px`;
			if (ind.style.transform === transform && ind.style.width === width && ind.style.height === height && ind.dataset.visible === "true") return;

			// Appear in place (no flight from the corner) and snap on resize.
			const snap = !animate || ind.dataset.visible !== "true" || reducedMotion();
			if (snap) ind.style.transition = "none";
			ind.style.transform = transform;
			ind.style.width = width;
			ind.style.height = height;
			ind.dataset.visible = "true";
			if (snap) {
				void ind.offsetWidth;
				ind.style.transition = "";
			}
		},
		[activeSelector],
	);

	// biome-ignore lint/correctness/useExhaustiveDependencies: callers pass what moves the target
	useLayoutEffect(() => place(true), deps);

	useEffect(() => {
		const container = containerRef.current;
		if (!container) return;
		const ro = new ResizeObserver(() => place(false));
		ro.observe(container);
		for (const child of container.children) ro.observe(child);
		return () => ro.disconnect();
	}, [place]);

	return { containerRef, indicatorRef };
}
