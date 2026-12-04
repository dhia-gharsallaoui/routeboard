import { AlertTriangle, LayoutGrid, Moon, Search, Star, Sun } from "lucide-react";
import type { ReactNode } from "react";
import { useIndicator } from "../hooks/useIndicator";
import type { Route } from "../types";
import { groupName, isIncident } from "../utils/health";
import { Logo } from "./Logo";

export type View = "all" | "incidents" | "pinned";

interface SidebarProps {
	title: string;
	routes: Route[];
	groups: string[];
	groupColor: (g: string) => string;
	pinnedCount: number;
	view: View;
	group: string;
	connected: boolean;
	dark: boolean;
	open: boolean;
	onView: (v: View) => void;
	onGroup: (g: string) => void;
	onOpenPalette: () => void;
	onToggleTheme: (origin?: { x: number; y: number }) => void;
	onClose: () => void;
}

export function Sidebar({
	title,
	routes,
	groups,
	groupColor,
	pinnedCount,
	view,
	group,
	connected,
	dark,
	open,
	onView,
	onGroup,
	onOpenPalette,
	onToggleTheme,
	onClose,
}: SidebarProps) {
	const incidents = routes.filter(isIncident).length;
	const namespaces = new Set(routes.map((r) => r.namespace)).size;
	const sources = [...new Set(routes.map((r) => r.source))].sort();
	const { containerRef, indicatorRef } = useIndicator<HTMLElement>('.rb-nav[aria-current="true"]', [view, group, groups.length]);

	return (
		<>
			{/* biome-ignore lint/a11y/noStaticElementInteractions: backdrop dismiss for the mobile drawer */}
			<div role="presentation" className={`rb-scrim${open ? " is-open" : ""}`} onClick={onClose} />
			<aside ref={containerRef} className={`rb-side${open ? " is-open" : ""}`} aria-label="Navigation">
				<span ref={indicatorRef} className="rb-ind rb-nav-ind" aria-hidden="true" />
				<div className="rb-ws">
					<Logo />
					<div>
						<b>{title}</b>
						<small title={`${namespaces} ${namespaces === 1 ? "namespace" : "namespaces"}`}>
							{routes.length} {routes.length === 1 ? "service" : "services"}
						</small>
					</div>
				</div>

				<button type="button" className="rb-sbtn" onClick={onOpenPalette}>
					<Search size={16} />
					Search
					<kbd className="rb-kbd">⌘K</kbd>
				</button>

				<NavItem
					icon={<LayoutGrid size={16} />}
					label="All services"
					count={routes.length}
					current={view === "all" && !group}
					onClick={() => onView("all")}
				/>
				<NavItem
					icon={<AlertTriangle size={16} />}
					label="Incidents"
					count={incidents}
					alert={incidents > 0}
					current={view === "incidents"}
					onClick={() => onView("incidents")}
				/>
				<NavItem icon={<Star size={16} />} label="Pinned" count={pinnedCount} current={view === "pinned"} onClick={() => onView("pinned")} />

				{groups.length > 0 && <div className="rb-side-h">Groups</div>}
				{groups.map((g) => {
					const rs = routes.filter((r) => groupName(r) === g);
					const down = rs.filter((r) => r.health === "unhealthy").length;
					return (
						<NavItem
							key={g}
							icon={<span className="rb-gdot" style={{ background: groupColor(g) }} />}
							label={g}
							count={down ? `${down} down` : rs.length}
							alert={down > 0}
							current={group === g}
							onClick={() => onGroup(g)}
						/>
					);
				})}

				<div className="rb-foot">
					<span className={`rb-live${connected ? "" : " is-off"}`}>
						<i aria-hidden="true" />
						{connected ? "Live updates on" : "Reconnecting…"}
					</span>
					{sources.length > 0 && <span>Watching {sources.join(", ")}</span>}
					<button
						type="button"
						className="rb-theme"
						onClick={(e) => {
							const r = e.currentTarget.getBoundingClientRect();
							onToggleTheme({ x: r.left + 14, y: r.top + r.height / 2 });
						}}
					>
						{dark ? <Sun size={15} /> : <Moon size={15} />}
						{dark ? "Light mode" : "Dark mode"}
					</button>
				</div>
			</aside>
		</>
	);
}

function NavItem({
	icon,
	label,
	count,
	alert = false,
	current,
	onClick,
}: {
	icon: ReactNode;
	label: string;
	count: ReactNode;
	alert?: boolean;
	current: boolean;
	onClick: () => void;
}) {
	return (
		<button type="button" className="rb-nav" aria-current={current} onClick={onClick}>
			{icon}
			<span className="truncate">{label}</span>
			{/* keyed so a changed count ticks in */}
			<span key={String(count)} className={`rb-nav-count${alert ? " is-alert" : ""}`}>
				{count}
			</span>
		</button>
	);
}
