import type { Health } from "../utils/health";
import { STATUS_LABEL } from "../utils/health";

const STYLE: Record<Health, { bg: string; fg: string; dot: string }> = {
	healthy: { bg: "var(--okbg)", fg: "var(--ok)", dot: "var(--okf)" },
	degraded: { bg: "var(--warnbg)", fg: "var(--warn)", dot: "var(--warnf)" },
	unhealthy: { bg: "var(--badbg)", fg: "var(--bad)", dot: "var(--badf)" },
	unknown: { bg: "var(--unkbg)", fg: "var(--mut)", dot: "var(--unk)" },
};

export function StatusDot({ health }: { health: Health }) {
	return <span className="rb-dot" style={{ background: (STYLE[health] ?? STYLE.unknown).dot }} aria-hidden="true" />;
}

export function StatusPill({ health, label }: { health: Health; label?: string }) {
	const s = STYLE[health] ?? STYLE.unknown;
	return (
		<span className="rb-pill" data-health={health} style={{ background: s.bg, color: s.fg }}>
			<StatusDot health={health} />
			{label ?? STATUS_LABEL[health]}
		</span>
	);
}
