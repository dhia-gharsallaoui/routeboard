import { useEffect, useState } from "react";
import { reducedMotion } from "../utils/motion";

/**
 * Keeps the last non-null `value` rendered for `exitMs` after it becomes null,
 * so a panel or dialog can play its exit animation before it unmounts.
 * `closing` is true during that window; a new value cancels it.
 */
export function usePresence<T>(value: T | null, exitMs: number): { item: T | null; closing: boolean } {
	const [shown, setShown] = useState<T | null>(value);
	// Derived state: adopt every new value during render, no extra paint.
	if (value !== null && value !== shown) setShown(value);

	useEffect(() => {
		if (value !== null || shown === null) return;
		const t = setTimeout(() => setShown(null), reducedMotion() ? 0 : exitMs);
		return () => clearTimeout(t);
	}, [value, shown, exitMs]);

	return { item: value ?? shown, closing: value === null && shown !== null };
}
