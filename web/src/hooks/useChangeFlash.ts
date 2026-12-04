import { useEffect, useRef, useState } from "react";

/** True for `ms` after `value` changes (never on first render). Drives one-shot highlight animations. */
export function useChangeFlash<T>(value: T, ms = 1600): boolean {
	const prev = useRef(value);
	const [flash, setFlash] = useState(false);
	useEffect(() => {
		if (prev.current === value) return;
		prev.current = value;
		setFlash(true);
		const t = setTimeout(() => setFlash(false), ms);
		return () => clearTimeout(t);
	}, [value, ms]);
	return flash;
}
