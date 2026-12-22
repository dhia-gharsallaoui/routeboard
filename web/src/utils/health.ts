import type { Route } from "../types";

export type Health = Route["health"];

export const STATUS_LABEL: Record<Health, string> = {
	healthy: "Operational",
	degraded: "Degraded",
	unhealthy: "Down",
	unknown: "Not monitored",
};

export const GROUP_COLORS = ["#5b5bd6", "#0d9488", "#d946ef", "#0284c7", "#ea580c", "#65a30d", "#e11d48", "#7c3aed", "#ca8a04"];

export function groupName(r: Route): string {
	return r.group || "default";
}

export function displayHost(url: string): string {
	return url.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

export function uptimePercent(r: Route): number | null {
	const h = r.healthHistory;
	if (!h || h.length === 0) return null;
	return (h.filter((x) => x === "healthy").length / h.length) * 100;
}

export function formatPercent(p: number | null): string {
	if (p == null) return "—";
	if (p === 100) return "100%";
	return `${p.toFixed(1)}%`;
}

/** Number of most recent consecutive checks with the given result. */
export function trailingCount(r: Route, health: Health): number {
	const h = r.healthHistory ?? [];
	let n = 0;
	for (let i = h.length - 1; i >= 0 && h[i] === health; i--) n++;
	return n;
}

export function isIncident(r: Route): boolean {
	return r.health === "unhealthy" || r.health === "degraded";
}

/**
 * Label for a route's status. An unknown route is either waiting for its first
 * check or has health checks turned off; the two read differently.
 */
export function statusLabel(r: Route): string {
	if (r.health === "unknown" && !r.healthDisabled) return "Pending";
	return STATUS_LABEL[r.health];
}

/** Configured order, then title: rows keep their place when health changes. */
export function compareRoutes(a: Route, b: Route): number {
	return a.order - b.order || a.title.localeCompare(b.title);
}

export function groupRoutes(routes: Route[]): [string, Route[]][] {
	const map = new Map<string, Route[]>();
	for (const r of routes) {
		const g = groupName(r);
		const list = map.get(g);
		if (list) list.push(r);
		else map.set(g, [r]);
	}
	// Same group order as the API and the sidebar (plain string order)
	return [...map.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([g, rs]) => [g, rs.sort(compareRoutes)]);
}

export interface Summary {
	total: number;
	monitored: number;
	operational: number;
	down: Route[];
	degraded: Route[];
	availability: number | null;
	availabilitySeries: number[];
	p50: number | null;
	p95: number | null;
}

export function summarize(routes: Route[]): Summary {
	const monitored = routes.filter((r) => r.health !== "unknown");
	const down = routes.filter((r) => r.health === "unhealthy").sort(compareRoutes);
	const degraded = routes.filter((r) => r.health === "degraded").sort(compareRoutes);
	const ups = routes.map(uptimePercent).filter((v): v is number => v != null);
	const lat = monitored
		.map((r) => r.responseTimeMs ?? 0)
		.filter((v) => v > 0)
		.sort((a, b) => a - b);

	// Availability per check index across all routes (histories are right-aligned)
	const len = Math.max(0, ...routes.map((r) => r.healthHistory?.length ?? 0));
	const availabilitySeries: number[] = [];
	for (let i = 0; i < len; i++) {
		const col: string[] = [];
		for (const r of routes) {
			const h = r.healthHistory ?? [];
			const v = h[h.length - len + i];
			if (v) col.push(v);
		}
		if (col.length) availabilitySeries.push((col.filter((x) => x === "healthy").length / col.length) * 100);
	}

	return {
		total: routes.length,
		monitored: monitored.length,
		operational: monitored.filter((r) => r.health === "healthy").length,
		down,
		degraded,
		availability: ups.length ? ups.reduce((a, b) => a + b, 0) / ups.length : null,
		availabilitySeries,
		p50: lat.length ? lat[Math.floor(lat.length * 0.5)] : null,
		p95: lat.length ? lat[Math.min(lat.length - 1, Math.floor(lat.length * 0.95))] : null,
	};
}
