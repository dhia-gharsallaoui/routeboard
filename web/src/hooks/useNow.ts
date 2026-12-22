import { useEffect, useState } from "react";

/** Re-renders every `intervalMs` so relative times ("12s ago") stay fresh. */
export function useNow(intervalMs = 10_000): number {
	const [now, setNow] = useState(() => Date.now());
	useEffect(() => {
		const t = setInterval(() => setNow(Date.now()), intervalMs);
		return () => clearInterval(t);
	}, [intervalMs]);
	return now;
}
