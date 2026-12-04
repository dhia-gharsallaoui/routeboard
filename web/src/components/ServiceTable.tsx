import { Check, ChevronDown, Copy, ExternalLink, Star } from "lucide-react";
import { memo, useEffect, useRef, useState } from "react";
import { useChangeFlash } from "../hooks/useChangeFlash";
import { useIndicator } from "../hooks/useIndicator";
import type { Route } from "../types";
import { displayHost, formatPercent, statusLabel, uptimePercent } from "../utils/health";
import { FlipList } from "./FlipList";
import { ServiceTile } from "./ServiceTile";
import { Sparkline } from "./Sparkline";
import { StatusPill } from "./StatusPill";
import { UptimeBars } from "./UptimeBars";

interface ServiceTableProps {
	groups: [string, Route[]][];
	collapsed: Set<string>;
	groupColor: (g: string) => string;
	selectedId: string | null;
	isFavorite: (id: string) => boolean;
	onToggleGroup: (g: string) => void;
	onSelect: (id: string) => void;
	onTogglePin: (route: Route) => void;
	onCopy: (route: Route) => void;
	/** First render after load: play the page-load sequence. */
	intro?: boolean;
}

export function ServiceTable({
	groups,
	collapsed,
	groupColor,
	selectedId,
	isFavorite,
	onToggleGroup,
	onSelect,
	onTogglePin,
	onCopy,
	intro = false,
}: ServiceTableProps) {
	// Rows glide when filters, collapsing or regrouping change the list
	const flipKey = groups.map(([g, rs]) => `${g}:${collapsed.has(g) ? "-" : rs.map((r) => r.id).join(",")}`).join("|");
	// One selection highlight that glides from row to row (j/k, clicks)
	const { containerRef, indicatorRef } = useIndicator<HTMLDivElement>(".rb-tr.is-selected", [selectedId, flipKey]);

	return (
		<FlipList className="rb-list" flipKey={flipKey} intro={intro} rootRef={containerRef}>
			<span ref={indicatorRef} className="rb-ind rb-row-ind" aria-hidden="true" />
			<div className="rb-th" aria-hidden="true">
				<div>Service</div>
				<div>Status</div>
				<div>
					<span className="rb-long">Uptime, last 30 checks</span>
					<span className="rb-short">Uptime</span>
				</div>
				<div className="rb-end">Response</div>
				<div className="rb-col-src">Source</div>
				<div className="rb-col-ns">Namespace</div>
				<div />
			</div>
			{groups.map(([g, routes]) => {
				const open = !collapsed.has(g);
				const down = routes.filter((r) => r.health === "unhealthy").length;
				const degraded = routes.filter((r) => r.health === "degraded").length;
				return (
					<section key={g} aria-label={g}>
						<button type="button" className="rb-group" data-flip={`group:${g}`} aria-expanded={open} onClick={() => onToggleGroup(g)}>
							<ChevronDown size={16} className="rb-group-chev" />
							<span className="rb-gdot" style={{ background: groupColor(g) }} />
							<span className="rb-group-name">{g}</span>
							<span className="rb-group-count">{routes.length}</span>
							<span className="rb-group-status">
								{down > 0 && <span style={{ color: "var(--bad)" }}>{down} down</span>}
								{degraded > 0 && <span style={{ color: "var(--warn)" }}>{degraded} degraded</span>}
							</span>
						</button>
						{open && (
							<ul className="rb-rows">
								{routes.map((r) => (
									<ServiceRow
										key={r.id}
										route={r}
										selected={selectedId === r.id}
										pinned={isFavorite(r.id)}
										onSelect={onSelect}
										onTogglePin={onTogglePin}
										onCopy={onCopy}
										intro={intro}
									/>
								))}
							</ul>
						)}
					</section>
				);
			})}
		</FlipList>
	);
}

interface ServiceRowProps {
	route: Route;
	selected: boolean;
	pinned: boolean;
	onSelect: (id: string) => void;
	onTogglePin: (route: Route) => void;
	onCopy: (route: Route) => void;
	intro: boolean;
}

const ServiceRow = memo(function ServiceRow({ route: r, selected, pinned, onSelect, onTogglePin, onCopy, intro }: ServiceRowProps) {
	const ref = useRef<HTMLLIElement>(null);
	const flash = useChangeFlash(r.health);
	const pinPop = useChangeFlash(pinned, 450);
	const [copied, setCopied] = useState(false);

	useEffect(() => {
		if (!copied) return;
		const t = setTimeout(() => setCopied(false), 1400);
		return () => clearTimeout(t);
	}, [copied]);
	const down = r.health === "unhealthy";
	const ms = r.responseTimeMs ?? 0;
	const uptime = uptimePercent(r);

	useEffect(() => {
		if (selected) ref.current?.scrollIntoView({ block: "nearest" });
	}, [selected]);

	return (
		<li ref={ref} data-flip={r.id} data-health={r.health} className={`rb-tr${selected ? " is-selected" : ""}${flash ? " is-flash" : ""}`}>
			<div className="rb-col-svc">
				<button
					type="button"
					className="rb-svc rb-select-row"
					aria-current={selected}
					aria-label={`${r.title}, ${statusLabel(r)}${uptime != null ? `, ${formatPercent(uptime)} uptime` : ""}`}
					onClick={() => onSelect(r.id)}
				>
					<ServiceTile route={r} />
					<div>
						<b>{r.title}</b>
						<span className="rb-svc-host">{displayHost(r.url)}</span>
					</div>
				</button>
			</div>
			<div className="rb-col-status">
				<StatusPill health={r.health} label={statusLabel(r)} />
			</div>
			<div className="rb-col-up">
				{r.healthHistory?.length ? (
					<div className="rb-up">
						<UptimeBars history={r.healthHistory} stamp={r.healthCheckedAt} intro={intro} />
						<span className="rb-pct">{formatPercent(uptime)}</span>
					</div>
				) : (
					<span style={{ color: "var(--mut)" }}>{r.healthDisabled ? "Health checks off" : "Waiting for first check"}</span>
				)}
			</div>
			<div className="rb-col-lat rb-end">
				<div className="rb-lat">
					{!down && r.responseTimeHistory && <Sparkline values={r.responseTimeHistory} />}
					{down ? (
						<span style={{ color: "var(--bad)" }}>timeout</span>
					) : ms > 0 ? (
						<span style={ms >= 800 ? { color: "var(--warn)" } : undefined}>{ms} ms</span>
					) : (
						<span style={{ color: "var(--mut)" }}>—</span>
					)}
				</div>
			</div>
			<div className="rb-col-src">
				<span className="rb-chip">{r.source}</span>
			</div>
			<div className="rb-col-ns" style={{ color: "var(--mut)" }}>
				<span className="truncate">{r.namespace}</span>
			</div>
			<div className="rb-col-act">
				<div className="rb-acts">
					<button
						type="button"
						className={`rb-ibtn${pinned ? " is-pinned" : ""}`}
						aria-label={pinned ? `Unpin ${r.title}` : `Pin ${r.title}`}
						aria-pressed={pinned}
						onClick={(e) => {
							e.stopPropagation();
							onTogglePin(r);
						}}
					>
						<Star size={16} fill={pinned ? "currentColor" : "none"} className={pinPop && pinned ? "rb-pop-star" : undefined} />
					</button>
					<button
						type="button"
						className="rb-ibtn"
						aria-label={`Copy ${r.title} URL`}
						onClick={(e) => {
							e.stopPropagation();
							onCopy(r);
							setCopied(true);
						}}
					>
						{copied ? <Check key="done" size={16} className="rb-swap-in" style={{ color: "var(--ok)" }} /> : <Copy key="copy" size={16} />}
					</button>
					<a
						className="rb-ibtn"
						href={r.url}
						target="_blank"
						rel="noopener noreferrer"
						aria-label={`Open ${r.title}`}
						onClick={(e) => e.stopPropagation()}
					>
						<ExternalLink size={16} />
					</a>
				</div>
			</div>
		</li>
	);
});
