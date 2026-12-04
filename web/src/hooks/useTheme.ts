import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { reducedMotion } from "../utils/motion";

function apply(dark: boolean) {
	document.documentElement.classList.toggle("dark", dark);
	try {
		localStorage.setItem("routeboard-theme", dark ? "dark" : "light");
	} catch {
		// storage can be unavailable (private mode); the theme still switches
	}
}

export function useTheme() {
	const [dark, setDark] = useState(() => {
		if (typeof window === "undefined") return true;
		try {
			const saved = localStorage.getItem("routeboard-theme");
			if (saved) return saved === "dark";
		} catch {
			// fall through to the default
		}
		return true;
	});

	useEffect(() => apply(dark), [dark]);

	/**
	 * Switches theme. Given the point that triggered it (the button), the new
	 * theme spreads from there as a circle, using a view transition where the
	 * browser supports one.
	 */
	const toggle = (origin?: { x: number; y: number }) => {
		const next = !dark;
		if (!document.startViewTransition || reducedMotion()) {
			setDark(next);
			return;
		}
		const x = origin?.x ?? window.innerWidth / 2;
		const y = origin?.y ?? window.innerHeight / 2;
		const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
		const transition = document.startViewTransition(() => {
			flushSync(() => setDark(next));
			apply(next);
		});
		transition.ready
			.then(() => {
				document.documentElement.animate(
					{ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
					{ duration: 520, easing: "cubic-bezier(0.65, 0, 0.35, 1)", pseudoElement: "::view-transition-new(root)" },
				);
			})
			.catch(() => {});
	};

	return { dark, toggle };
}
