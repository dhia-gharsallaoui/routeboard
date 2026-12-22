import { Check, ChevronDown, ChevronUp, Copy, ExternalLink, Star, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useChangeFlash } from "../hooks/useChangeFlash";
import { useNow } from "../hooks/useNow";
import type { Route } from "../types";
import { displayHost, formatPercent, groupName, statusLabel, trailingCount, uptimePercent } from "../utils/health";
import { DUR, EASE_OUT, reducedMotion } from "../utils/motion";
import { formatDate, parseTime, timeAgo } from "../utils/time";
import { ResponseChart } from "./ResponseChart";
import { ServiceTile } from "./ServiceTile";
import { StatusPill } from "./StatusPill";
import { UptimeBars } from "./UptimeBars";

interface InspectorProps {
	route: Route;
	position: number;
	total: number;
	groupColor: (g: string) => string;
	pinned: boolean;
	onPrev: () => void;
	onNext: () => void;
	onClose: () => void;
	onTogglePin: (route: Route) => void;
	onCopy: (route: Route) => void;
	/** Playing the exit animation; the panel unmounts right after. */
	closing?: boolean;
}

/** Host of a URL, for routes that list no hosts of their own (static routes). */
function hostOf(url: string): string {
	try {
		return new URL(url).host || "—";
	} catch {
		return "—";
	}
}

export function Inspector({
	route: r,
	position,
	total,
	groupColor,
	pinned,
	onPrev,
	onNext,
	onClose,
	onTogglePin,
	onCopy,
	closing = false,
}: InspectorProps) {
	const now = useNow(5_000);
	const bodyRef = useRef<HTMLDivElement>(null);
	const prev = useRef({ id: r.id, position });
	const pinPop = useChangeFlash(pinned, 450);
	const [copied, setCopied] = useState(false);
	const uptime = uptimePercent(r);
	const history = r.healthHistory ?? [];
	const rt = (r.responseTimeHistory ?? []).filter((v) => v > 0);
	const avg = rt.length ? Math.round(rt.reduce((a, b) => a + b, 0) / rt.length) : null;
	const downFor = trailingCount(r, "unhealthy");
	const group = groupName(r);
	const checkedAt = parseTime(r.healthCheckedAt);

	// Switching services: scroll to the top and slide the new content in from
	// the direction of travel, so stepping with j/k reads as moving through a list.
	useLayoutEffect(() => {
		const before = prev.current;
		prev.current = { id: r.id, position };
		if (before.id === r.id) return;
		const body = bodyRef.current;
		body?.parentElement?.scrollTo({ top: 0 });
		if (!body || reducedMotion()) return;
		// k on the first row wraps to the last: that is still a step up
		const wrapped = total > 2 && Math.abs(position - before.position) === total - 1;
		const down = wrapped ? position < before.position : position > before.position;
		body.animate(
			[
				{ opacity: 0, transform: `translateY(${down ? 10 : -10}px)` },
				{ opacity: 1, transform: "none" },
			],
			{
				duration: DUR.base,
				easing: EASE_OUT,
			},
		);
	}, [r.id, position, total]);

	useEffect(() => {
		if (!copied) return;
		const t = setTimeout(() => setCopied(false), 1400);
		return () => clearTimeout(t);
	}, [copied]);

	return (
		<aside className={`rb-insp${closing ? " is-closing" : ""}`} aria-label={`${r.title} details`} inert={closing}>
			<div className="rb-insp-head">
				<span className="rb-insp-pos">{position > 0 ? `${position} of ${total}` : "Hidden by filters"}</span>
				<button type="button" className="rb-ibtn" onClick={onPrev} disabled={total < 2} aria-label="Previous service (k)" title="Previous (k)">
					<ChevronUp size={16} />
				</button>
				<button type="button" className="rb-ibtn" onClick={onNext} disabled={total < 2} aria-label="Next service (j)" title="Next (j)">
					<ChevronDown size={16} />
				</button>
				<button type="button" className="rb-ibtn" onClick={onClose} aria-label="Close (Esc)" title="Close (Esc)">
					<X size={16} />
				</button>
			</div>

			<div ref={bodyRef} className="rb-insp-body">
				<div className="rb-insp-id">
					<ServiceTile route={r} size="lg" />
					<div className="min-w-0">
						<h2>{r.title}</h2>
						<a href={r.url} target="_blank" rel="noopener noreferrer">
							{displayHost(r.url)}
						</a>
					</div>
				</div>

				<div className="rb-insp-status">
					<StatusPill health={r.health} label={statusLabel(r)} />
					{checkedAt && <span>Checked {timeAgo(checkedAt, now)}</span>}
				</div>

				<div className="rb-btns">
					<a className="rb-btn is-primary" href={r.url} target="_blank" rel="noopener noreferrer" title="Open (o)">
						<ExternalLink size={16} />
						Open
					</a>
					<button
						type="button"
						className="rb-btn"
						onClick={() => {
							onCopy(r);
							setCopied(true);
						}}
						title="Copy URL (c)"
					>
						{copied ? <Check key="done" size={16} className="rb-swap-in" style={{ color: "var(--ok)" }} /> : <Copy key="copy" size={16} />}
						Copy URL
					</button>
					<button
						type="button"
						className="rb-btn"
						aria-pressed={pinned}
						aria-label={pinned ? "Unpin" : "Pin"}
						title={pinned ? "Unpin (f)" : "Pin (f)"}
						onClick={() => onTogglePin(r)}
					>
						<Star size={16} fill={pinned ? "currentColor" : "none"} className={pinPop && pinned ? "rb-pop-star" : undefined} />
					</button>
				</div>

				{r.description && <p className="m-0 -mt-1.5 text-[var(--ink2)]">{r.description}</p>}

				<section className="rb-sec">
					<h3>
						Availability<span className="rb-sec-meta">{history.length ? `last ${history.length} checks` : ""}</span>
					</h3>
					<div className="rb-big">
						{formatPercent(uptime)}
						<small className="rb-big-note">
							{r.health === "unhealthy"
								? `down for ${downFor} ${downFor === 1 ? "check" : "checks"}`
								: history.length
									? "of checks passed"
									: r.healthDisabled
										? "health checks are off"
										: "waiting for the first check"}
						</small>
					</div>
					{history.length > 0 && (
						<>
							<UptimeBars history={history} stamp={r.healthCheckedAt} size="lg" />
							<div className="rb-axis">
								<span>{history.length} checks ago</span>
								<span>Now</span>
							</div>
						</>
					)}
				</section>

				{rt.length > 1 && (
					<section className="rb-sec">
						<h3>
							Response time<span className="rb-sec-meta">ms</span>
						</h3>
						<ResponseChart key={r.id} values={rt} />
						<dl className="rb-stats">
							<div>
								<dt>Latest</dt>
								<dd>{r.health === "unhealthy" ? "timeout" : `${r.responseTimeMs ?? "—"} ms`}</dd>
							</div>
							<div>
								<dt>Average</dt>
								<dd>{avg} ms</dd>
							</div>
							<div>
								<dt>Max</dt>
								<dd>{Math.max(...rt)} ms</dd>
							</div>
						</dl>
					</section>
				)}

				<section className="rb-sec">
					<h3>Properties</h3>
					<dl className="rb-props">
						<dt>Group</dt>
						<dd>
							<span className="inline-flex items-center gap-[7px]">
								<span className="rb-gdot" style={{ background: groupColor(group) }} />
								{group}
							</span>
						</dd>
						<dt>Namespace</dt>
						<dd>{r.namespace}</dd>
						<dt>Source</dt>
						<dd>
							<span className="rb-chip">{r.source}</span>
						</dd>
						{r.serviceName && (
							<>
								<dt>Backend</dt>
								<dd className="rb-mono">
									{r.serviceName}
									{r.servicePort && `:${r.servicePort}`}
								</dd>
							</>
						)}
						<dt>{r.hosts?.length > 1 ? "Hosts" : "Host"}</dt>
						<dd className="rb-mono">
							{r.hosts?.length
								? r.hosts.map((h) => (
										<a
											key={h}
											href={`${r.tls ? "https" : "http"}://${h}`}
											target="_blank"
											rel="noopener noreferrer"
											className="block hover:text-[var(--acc)]"
										>
											{h}
										</a>
									))
								: hostOf(r.url)}
						</dd>
						<dt>Paths</dt>
						<dd className="rb-mono">{r.paths?.length ? r.paths.join(", ") : "/"}</dd>
						<dt>TLS</dt>
						<dd>{r.tls ? "Enabled" : "Not enabled"}</dd>
						<dt>Created</dt>
						<dd title={formatDate(r.createdAt)}>{timeAgo(r.createdAt, now)}</dd>
						<dt>Updated</dt>
						<dd title={formatDate(r.updatedAt)}>{timeAgo(r.updatedAt, now)}</dd>
					</dl>
				</section>

				{r.labels && Object.keys(r.labels).length > 0 && (
					<section className="rb-sec">
						<h3>Labels</h3>
						<div className="rb-labels">
							{Object.entries(r.labels).map(([k, v]) => (
								<span key={k} className="rb-label">
									{k}={v}
								</span>
							))}
						</div>
					</section>
				)}
			</div>
		</aside>
	);
}
