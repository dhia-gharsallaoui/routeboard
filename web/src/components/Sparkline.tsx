interface SparklineProps {
	values: number[];
	width?: number;
	height?: number;
	className?: string;
	/** Draw the line in from left to right on mount. */
	draw?: boolean;
}

/** Tiny trend line; colour comes from `currentColor`. */
export function Sparkline({ values, width = 56, height = 20, className, draw = false }: SparklineProps) {
	if (values.length < 2) return null;
	const pts = values.slice(-20);
	const min = Math.min(...pts);
	const range = Math.max(...pts) - min || 1;
	const points = pts
		.map((v, i) => `${((i / (pts.length - 1)) * width).toFixed(1)},${(height - 1 - ((v - min) / range) * (height - 2)).toFixed(1)}`)
		.join(" ");
	return (
		<svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className={className} aria-hidden="true">
			<polyline
				points={points}
				pathLength={1}
				className={draw ? "rb-draw" : undefined}
				fill="none"
				stroke="currentColor"
				strokeOpacity={0.6}
				strokeWidth={1.4}
				vectorEffect="non-scaling-stroke"
			/>
		</svg>
	);
}
