interface EmptyStateProps {
	/** Why the list is empty: filters hide everything, an empty view, or no routes at all. */
	kind: "filtered" | "pinned" | "incidents" | "none";
	onReset: () => void;
}

export function EmptyState({ kind, onReset }: EmptyStateProps) {
	if (kind === "filtered") {
		return (
			<div className="rb-empty">
				<h2>No services match</h2>
				Change the filter or status, or{" "}
				<button type="button" className="border-0 bg-transparent p-0 font-medium text-[var(--acc)]" onClick={onReset}>
					reset all filters
				</button>
				.
			</div>
		);
	}
	if (kind === "pinned") {
		return (
			<div className="rb-empty">
				<h2>No pinned services</h2>
				Pin a service with its star or press <kbd className="rb-kbd">f</kbd> and it shows up here.
			</div>
		);
	}
	if (kind === "incidents") {
		return (
			<div className="rb-empty">
				<h2>No incidents</h2>
				Every monitored service is operational.
			</div>
		);
	}
	return (
		<div className="rb-empty">
			<h2>Watching for routes</h2>
			RouteBoard lists every Ingress and HTTPRoute in the cluster. Create one and it appears here right away.
			<br />
			<code>kubectl create ingress my-app --rule="app.example.com/*=my-svc:80"</code>
		</div>
	);
}
