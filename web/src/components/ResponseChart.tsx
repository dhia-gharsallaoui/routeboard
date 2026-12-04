import { useId } from "react";
import { useElementWidth } from "../hooks/useElementWidth";

const H = 110;
const LEFT = 34;

/** Response-time area chart with a 0 / mid / max axis, drawn at real pixel size. */
export function ResponseChart({ values }: { values: number[] }) {
	const [ref, W] = useElementWidth<HTMLDivElement>();
	const gradientId = useId();
	const max = Math.max(...values) * 1.1;
	const top = Math.ceil(max / 10) * 10 || 10;
	const x = (i: number) => LEFT + (i / (values.length - 1)) * (W - LEFT - 4);
	const y = (v: number) => H - 16 - (v / top) * (H - 24);
	const pts = values.map((v, i) => [x(i), y(v)] as const);
	const line = pts.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(1)} ${py.toFixed(1)}`).join(" ");
	const last = pts[pts.length - 1];

	return (
		<div ref={ref} className="rb-chart">
			{W > 0 && (
				<svg width={W} height={H} role="img" aria-label={`Response time, latest ${values[values.length - 1]} ms`}>
					<defs>
						<linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
							<stop offset="0" stopColor="var(--acc)" stopOpacity="0.22" />
							<stop offset="1" stopColor="var(--acc)" stopOpacity="0" />
						</linearGradient>
					</defs>
					{[0, top / 2, top].map((v) => (
						<g key={v}>
							<line x1={LEFT} x2={W} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeDasharray={v ? "3 3" : undefined} />
							<text x={LEFT - 6} y={y(v) + 4} textAnchor="end">
								{Math.round(v)}
							</text>
						</g>
					))}
					<path className="rb-chart-area" d={`${line} L${x(values.length - 1)} ${y(0)} L${LEFT} ${y(0)}Z`} fill={`url(#${gradientId})`} />
					<path className="rb-draw" pathLength={1} d={line} fill="none" stroke="var(--acc)" strokeWidth={1.6} strokeLinejoin="round" />
					<circle className="rb-chart-dot" cx={last[0]} cy={last[1]} r={3.5} fill="var(--acc)" stroke="var(--panel)" strokeWidth={2} />
				</svg>
			)}
		</div>
	);
}
