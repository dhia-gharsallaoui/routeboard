/** Loading placeholder shaped like the overview and the services list. */
export function Skeleton() {
	return (
		<div role="status" aria-label="Loading services">
			<div className="rb-head">
				<div className="rb-skel h-7 w-44" />
				<div className="rb-skel mt-3 h-4 w-72" />
			</div>
			<div className="rb-kpis">
				{[0, 1, 2, 3].map((i) => (
					<div key={i} className="rb-kpi">
						<div className="rb-skel h-3.5 w-20" />
						<div className="rb-skel mt-3 h-6 w-16" />
						<div className="rb-skel mt-2 h-3 w-24" />
					</div>
				))}
			</div>
			<div className="rb-list mt-6">
				{Array.from({ length: 7 }, (_, i) => (
					<div key={i} className="rb-tr" style={{ cursor: "default" }}>
						<div className="rb-col-svc gap-3">
							<div className="rb-skel h-8 w-8" />
							<div className="flex-1">
								<div className="rb-skel h-3.5 w-28" />
								<div className="rb-skel mt-2 h-3 w-36" />
							</div>
						</div>
						<div className="rb-col-status">
							<div className="rb-skel h-6 w-24 rounded-full" />
						</div>
						<div className="rb-col-up">
							<div className="rb-skel h-5 w-full" />
						</div>
						<div className="rb-col-lat rb-end">
							<div className="rb-skel h-3.5 w-16" />
						</div>
					</div>
				))}
			</div>
		</div>
	);
}
