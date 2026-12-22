import { type CSSProperties, useEffect, useRef } from "react";
import { formatPercent } from "../utils/health";
import { EASE_OUT, reducedMotion } from "../utils/motion";

interface UptimeBarsProps {
	history?: string[];
	/** Changes on every new health check; the strip shifts left by one bar and the newest bar grows in. */
	stamp?: string;
	size?: "md" | "lg";
	slots?: number;
	/** Bars fill in left to right on mount (the page-load sequence). */
	intro?: boolean;
}

/** One bar per health check, newest on the right; empty slots on the left until history fills up. */
export function UptimeBars({ history = [], stamp, size = "md", slots = 30, intro = false }: UptimeBarsProps) {
	const track = useRef<HTMLSpanElement>(null);
	const lastStamp = useRef(stamp);
	const recent = history.slice(-slots);
	const pad = Math.max(0, slots - recent.length);
	const up = recent.filter((h) => h === "healthy").length;
	const label = recent.length ? `${formatPercent((up / recent.length) * 100)} of the last ${recent.length} checks passed` : "No health checks yet";

	// A new check: slide the strip one slot to the left, like a ticker.
	useEffect(() => {
		if (stamp === lastStamp.current) return;
		lastStamp.current = stamp;
		const el = track.current;
		if (!el || reducedMotion()) return;
		el.animate([{ transform: `translateX(${el.offsetWidth / slots}px)` }, { transform: "none" }], { duration: 420, easing: EASE_OUT });
	}, [stamp, slots]);

	return (
		<span className={`rb-bars${size === "lg" ? " is-lg" : ""}${intro ? " is-intro" : ""}`} role="img" aria-label={label}>
			<span ref={track} className="rb-bars-track">
				{Array.from({ length: pad }, (_, i) => (
					<i key={`e${i}`} className="rb-b is-empty" style={{ "--i": i } as CSSProperties} />
				))}
				{recent.map((h, i) => {
					const last = i === recent.length - 1;
					return (
						<i
							key={last ? `last-${stamp}` : `b${i}`}
							className={`rb-b is-${h}${last ? " is-new" : ""}`}
							style={{ "--i": pad + i } as CSSProperties}
						/>
					);
				})}
			</span>
		</span>
	);
}
