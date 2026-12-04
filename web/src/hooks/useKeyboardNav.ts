import { type RefObject, useEffect } from "react";
import type { Route } from "../types";

interface UseKeyboardNavOptions {
	/** Routes in the order they are displayed. */
	routes: Route[];
	selectedId: string | null;
	disabled: boolean;
	searchInputRef: RefObject<HTMLInputElement | null>;
	onSelect: (id: string | null) => void;
	onOpen: (route: Route) => void;
	onCopy: (route: Route) => void;
	onTogglePin: (route: Route) => void;
}

/**
 * List shortcuts: j/k or ↑/↓ move the selection, o/Enter open, c copy, f pin, / search, Esc close.
 */
export function useKeyboardNav({ routes, selectedId, disabled, searchInputRef, onSelect, onOpen, onCopy, onTogglePin }: UseKeyboardNavOptions) {
	useEffect(() => {
		if (disabled) return;
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.metaKey || e.ctrlKey || e.altKey) return;
			const el = document.activeElement as HTMLElement | null;
			const inField = !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
			if (inField) {
				if (e.key === "Escape") el?.blur();
				return;
			}

			const index = selectedId ? routes.findIndex((r) => r.id === selectedId) : -1;
			const selected = index >= 0 ? routes[index] : null;
			const move = (delta: number) => {
				if (routes.length === 0) return;
				const next = index < 0 ? (delta > 0 ? 0 : routes.length - 1) : (index + delta + routes.length) % routes.length;
				onSelect(routes[next].id);
			};

			switch (e.key) {
				case "/":
					e.preventDefault();
					searchInputRef.current?.focus();
					break;
				case "j":
				case "ArrowDown":
					e.preventDefault();
					move(1);
					break;
				case "k":
				case "ArrowUp":
					e.preventDefault();
					move(-1);
					break;
				case "Escape":
					if (selectedId) onSelect(null);
					break;
				case "o":
				case "Enter":
					if (selected && (e.target as HTMLElement).tagName !== "BUTTON" && (e.target as HTMLElement).tagName !== "A") {
						e.preventDefault();
						onOpen(selected);
					}
					break;
				case "c":
					if (selected) onCopy(selected);
					break;
				case "f":
					if (selected) onTogglePin(selected);
					break;
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [routes, selectedId, disabled, searchInputRef, onSelect, onOpen, onCopy, onTogglePin]);
}
