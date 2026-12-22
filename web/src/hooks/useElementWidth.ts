import { useEffect, useRef, useState } from "react";

/** Tracks an element's content width so SVG charts can draw at real pixel size. */
export function useElementWidth<T extends HTMLElement>() {
	const ref = useRef<T>(null);
	const [width, setWidth] = useState(0);
	useEffect(() => {
		const el = ref.current;
		if (!el) return;
		const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
		ro.observe(el);
		return () => ro.disconnect();
	}, []);
	return [ref, width] as const;
}
