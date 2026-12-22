import { useIndicator } from "../hooks/useIndicator";
import type { Route } from "../types";
import type { Health } from "../utils/health";
import { StatusDot } from "./StatusPill";

const STATUSES: { value: "" | Health; label: string }[] = [
	{ value: "", label: "All" },
	{ value: "healthy", label: "Operational" },
	{ value: "degraded", label: "Degraded" },
	{ value: "unhealthy", label: "Down" },
];

interface ToolbarProps {
	routes: Route[];
	status: string;
	onStatus: (v: string) => void;
	namespaces: string[];
	namespace: string;
	onNamespace: (v: string) => void;
	filtering: boolean;
	onReset: () => void;
	shown: number;
	total: number;
}

export function Toolbar({ routes, status, onStatus, namespaces, namespace, onNamespace, filtering, onReset, shown, total }: ToolbarProps) {
	const count = (h: string) => (h ? routes.filter((r) => r.health === h).length : routes.length);
	const counts = STATUSES.map((s) => count(s.value)).join();
	const { containerRef, indicatorRef } = useIndicator<HTMLFieldSetElement>('button[aria-pressed="true"]', [status, counts]);

	return (
		<div className="rb-bar">
			<fieldset ref={containerRef} className="rb-seg">
				<legend className="sr-only">Filter by status</legend>
				<span ref={indicatorRef} className="rb-ind rb-seg-ind" aria-hidden="true" />
				{STATUSES.map((s) => (
					<button key={s.value || "all"} type="button" aria-pressed={status === s.value} onClick={() => onStatus(s.value)}>
						{s.value && <StatusDot health={s.value} />}
						{s.label}
						<span key={count(s.value)} className="rb-seg-count">
							{count(s.value)}
						</span>
					</button>
				))}
			</fieldset>
			{namespaces.length > 1 && (
				<select className="rb-select" value={namespace} onChange={(e) => onNamespace(e.target.value)} aria-label="Namespace">
					<option value="">All namespaces</option>
					{namespaces.map((ns) => (
						<option key={ns} value={ns}>
							{ns}
						</option>
					))}
				</select>
			)}
			{filtering && (
				<button type="button" className="rb-reset" onClick={onReset}>
					Reset
				</button>
			)}
			<span className="rb-count">
				{shown} of {total} {total === 1 ? "service" : "services"}
			</span>
		</div>
	);
}
