import { AlertTriangle, Eraser, Moon, Star, Sun } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { useIndicator } from "../hooks/useIndicator";
import type { Route } from "../types";
import { displayHost } from "../utils/health";
import { ServiceTile } from "./ServiceTile";
import { StatusDot } from "./StatusPill";

interface Item {
	id: string;
	section: "Services" | "Actions";
	label: string;
	icon: ReactNode;
	meta?: ReactNode;
	url?: string;
	run: () => void;
}

interface CommandPaletteProps {
	routes: Route[];
	dark: boolean;
	onSelectRoute: (id: string) => void;
	onShowIncidents: () => void;
	onShowPinned: () => void;
	onClearFilters: () => void;
	onToggleTheme: () => void;
	onClose: () => void;
	/** Playing the exit animation; the menu unmounts right after. */
	closing?: boolean;
}

export function CommandPalette({
	routes,
	dark,
	onSelectRoute,
	onShowIncidents,
	onShowPinned,
	onClearFilters,
	onToggleTheme,
	onClose,
	closing = false,
}: CommandPaletteProps) {
	const [query, setQuery] = useState("");
	const [index, setIndex] = useState(0);

	const items = useMemo<Item[]>(() => {
		const q = query.trim().toLowerCase();
		const match = (...fields: (string | undefined)[]) => !q || fields.some((f) => f?.toLowerCase().includes(q));
		const services: Item[] = routes
			.filter((r) => match(r.title, r.name, r.url, r.group, r.namespace))
			.slice(0, 8)
			.map((r) => ({
				id: `route:${r.id}`,
				section: "Services",
				label: r.title,
				url: r.url,
				icon: <ServiceTile route={r} size="sm" />,
				meta: (
					<>
						<span className="rb-svc-host">{displayHost(r.url)}</span>
						<StatusDot health={r.health} />
					</>
				),
				run: () => onSelectRoute(r.id),
			}));
		const actionIcon = (node: ReactNode) => <span className="rb-tile is-sm">{node}</span>;
		const actions: Item[] = [
			{ id: "incidents", section: "Actions" as const, label: "Show incidents", icon: actionIcon(<AlertTriangle size={14} />), run: onShowIncidents },
			{ id: "pinned", section: "Actions" as const, label: "Show pinned services", icon: actionIcon(<Star size={14} />), run: onShowPinned },
			{ id: "clear", section: "Actions" as const, label: "Clear all filters", icon: actionIcon(<Eraser size={14} />), run: onClearFilters },
			{
				id: "theme",
				section: "Actions" as const,
				label: dark ? "Switch to light mode" : "Switch to dark mode",
				icon: actionIcon(dark ? <Sun size={14} /> : <Moon size={14} />),
				run: onToggleTheme,
			},
		].filter((a) => match(a.label));
		return [...services, ...actions];
	}, [query, routes, dark, onSelectRoute, onShowIncidents, onShowPinned, onClearFilters, onToggleTheme]);

	const selected = Math.min(index, Math.max(0, items.length - 1));
	const { containerRef: listRef, indicatorRef } = useIndicator<HTMLDivElement>('.rb-palette-item[aria-selected="true"]', [
		selected,
		query,
		items.length,
	]);

	useEffect(() => {
		listRef.current?.querySelector(`[data-index="${selected}"]`)?.scrollIntoView({ block: "nearest" });
	}, [selected, listRef]);

	const run = (item: Item | undefined, newTab = false) => {
		if (!item) return;
		onClose();
		if (newTab && item.url) window.open(item.url, "_blank", "noopener,noreferrer");
		else item.run();
	};

	let lastSection = "";
	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: backdrop dismiss
		<div
			role="presentation"
			className={`rb-overlay${closing ? " is-closing" : ""}`}
			inert={closing}
			onClick={(e) => {
				if (e.target === e.currentTarget) onClose();
			}}
		>
			<div className="rb-palette" role="dialog" aria-modal="true" aria-label="Command menu">
				<input
					className="rb-palette-input"
					// biome-ignore lint/a11y/noAutofocus: the palette exists to type into
					autoFocus
					value={query}
					onChange={(e) => {
						setQuery(e.target.value);
						setIndex(0);
					}}
					onKeyDown={(e) => {
						if (e.key === "ArrowDown" || e.key === "ArrowUp") {
							e.preventDefault();
							if (items.length) setIndex((selected + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length);
						} else if (e.key === "Enter") {
							e.preventDefault();
							run(items[selected], e.metaKey || e.ctrlKey);
						} else if (e.key === "Escape") {
							e.preventDefault();
							onClose();
						}
					}}
					placeholder="Search services and actions"
					aria-label="Search services and actions"
					aria-activedescendant={items[selected] ? `cmd-${items[selected].id}` : undefined}
					role="combobox"
					aria-expanded="true"
					aria-controls="rb-palette-list"
				/>
				<div ref={listRef} id="rb-palette-list" role="listbox" className="rb-palette-list">
					<span ref={indicatorRef} className="rb-ind rb-palette-ind" aria-hidden="true" />
					{items.length === 0 && (
						<div className="rb-empty">
							<b>No results</b>
							Try a service name, host or group.
						</div>
					)}
					{items.map((item, i) => {
						const header = item.section !== lastSection;
						lastSection = item.section;
						return (
							<div key={item.id}>
								{header && <div className="rb-palette-group">{item.section}</div>}
								<button
									id={`cmd-${item.id}`}
									type="button"
									role="option"
									aria-selected={i === selected}
									data-index={i}
									className="rb-palette-item"
									onMouseMove={() => i !== selected && setIndex(i)}
									onClick={() => run(item)}
								>
									{item.icon}
									<span className="truncate">{item.label}</span>
									{item.meta}
								</button>
							</div>
						);
					})}
				</div>
				<div className="rb-palette-foot">
					<span>↑↓ to move</span>
					<span>↵ to inspect</span>
					<span>⌘↵ to open</span>
					<span className="ml-auto">esc to close</span>
				</div>
			</div>
		</div>
	);
}
