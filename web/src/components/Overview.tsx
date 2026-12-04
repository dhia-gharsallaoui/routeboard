import { AlertTriangle, Check, ChevronRight, X } from "lucide-react";
import { useMemo } from "react";
import type { Route } from "../types";
import { formatPercent, summarize, trailingCount } from "../utils/health";
import { FlipList } from "./FlipList";
import { Sparkline } from "./Sparkline";

interface OverviewProps {
	title: string;
	routes: Route[];
	showIncidents: boolean;
	onInspect: (id: string) => void;
	onShowAllIncidents: () => void;
	/** First render after load: the trend line draws in. */
	intro?: boolean;
}

const MAX_INCIDENTS = 4;

/** Page title, one-line status, key figures and the list of current incidents. */
export function Overview({ title, routes, showIncidents, onInspect, onShowAllIncidents, intro = false }: OverviewProps) {
	const s = useMemo(() => summarize(routes), [routes]);
	const issues = s.down.length + s.degraded.length;
	const listed = [...s.down, ...s.degraded].slice(0, MAX_INCIDENTS);

	return (
		<>
			<div className="rb-head">
				<h1>{title}</h1>
				{routes.length > 0 && (
					<div className="rb-sum">
						{s.monitored === 0 ? (
							<span>Health checks are off or haven't run yet</span>
						) : issues > 0 ? (
							<>
								<span className="rb-sum-icon" style={{ background: s.down.length ? "var(--badf)" : "var(--warnf)" }}>
									{s.down.length ? <X size={12} strokeWidth={3} /> : <AlertTriangle size={11} strokeWidth={2.5} />}
								</span>
								{issues} {issues === 1 ? "service needs" : "services need"} attention, {s.operational} of {s.monitored} operational
							</>
						) : (
							<>
								<span className="rb-sum-icon" style={{ background: "var(--okf)" }}>
									<Check size={12} strokeWidth={3} />
								</span>
								All {s.monitored} monitored {s.monitored === 1 ? "service" : "services"} operational
							</>
						)}
					</div>
				)}
			</div>

			{s.monitored > 0 && (
				<dl className="rb-kpis">
					<div className="rb-kpi">
						<dt>Availability</dt>
						<dd>
							{formatPercent(s.availability)}
							<span className="rb-kpi-spark">
								<Sparkline values={s.availabilitySeries} width={72} height={26} draw={intro} />
							</span>
						</dd>
						<dd className="rb-kpi-note">Last {Math.max(s.availabilitySeries.length, 1)} checks</dd>
					</div>
					<div className="rb-kpi">
						<dt>Operational</dt>
						<dd>
							{s.operational}
							<small className="rb-kpi-unit">/ {s.monitored}</small>
						</dd>
						<dd className="rb-kpi-note">{s.total - s.monitored ? `${s.total - s.monitored} not monitored` : "All monitored"}</dd>
					</div>
					<div className="rb-kpi">
						<dt>Incidents</dt>
						<dd style={{ color: s.down.length ? "var(--bad)" : s.degraded.length ? "var(--warn)" : undefined }}>{issues}</dd>
						<dd className="rb-kpi-note">
							{s.down.length} down, {s.degraded.length} degraded
						</dd>
					</div>
					<div className="rb-kpi">
						<dt>Response time</dt>
						<dd>
							{s.p50 ?? "—"}
							{s.p50 != null && <small className="rb-kpi-unit">ms p50</small>}
						</dd>
						<dd className="rb-kpi-note">{s.p95 != null ? `${s.p95} ms p95` : "No data yet"}</dd>
					</div>
				</dl>
			)}

			{showIncidents && issues > 0 && (
				<FlipList className="rb-inc" flipKey={listed.map((r) => r.id).join()}>
					{listed.map((r) => {
						const down = r.health === "unhealthy";
						return (
							<button key={r.id} type="button" className="rb-inc-row" data-flip={r.id} onClick={() => onInspect(r.id)}>
								<span
									className="rb-inc-icon"
									style={{ background: down ? "var(--badbg)" : "var(--warnbg)", color: down ? "var(--bad)" : "var(--warn)" }}
								>
									{down ? <X size={14} strokeWidth={2.5} /> : <AlertTriangle size={14} />}
								</span>
								<span className="rb-inc-text">
									<b>
										{r.title} {down ? "is down" : "is degraded"}
									</b>{" "}
									<span>
										{down
											? `No response for the last ${trailingCount(r, "unhealthy")} ${trailingCount(r, "unhealthy") === 1 ? "check" : "checks"}`
											: r.responseTimeMs
												? `Responding in ${r.responseTimeMs} ms`
												: "Responding with errors or slowly"}
									</span>
								</span>
								<span className="rb-inc-go">
									Inspect <ChevronRight size={14} />
								</span>
							</button>
						);
					})}
					{issues > MAX_INCIDENTS && (
						<button type="button" className="rb-inc-row rb-inc-more" data-flip="more" onClick={onShowAllIncidents}>
							<span />
							<span>
								{issues - MAX_INCIDENTS} more {issues - MAX_INCIDENTS === 1 ? "incident" : "incidents"}
							</span>
							<span className="rb-inc-go">
								View all <ChevronRight size={14} />
							</span>
						</button>
					)}
				</FlipList>
			)}
		</>
	);
}
