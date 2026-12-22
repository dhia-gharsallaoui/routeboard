import { useSyncExternalStore } from "react";

interface ToastState {
	id: number;
	message: string;
	leaving: boolean;
}

const SHOW_MS = 1800;
const EXIT_MS = 160;

let current: ToastState | null = null;
let seq = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
let exitTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function emit() {
	for (const l of listeners) l();
}

export function toast(message: string) {
	seq += 1;
	// A new toast replaces the current one at once; only the last one fades out
	current = { id: seq, message, leaving: false };
	emit();
	clearTimeout(timer);
	clearTimeout(exitTimer);
	timer = setTimeout(() => {
		if (!current) return;
		current = { ...current, leaving: true };
		emit();
		exitTimer = setTimeout(() => {
			current = null;
			emit();
		}, EXIT_MS);
	}, SHOW_MS);
}

function subscribe(l: () => void) {
	listeners.add(l);
	return () => {
		listeners.delete(l);
	};
}

export function Toaster() {
	const t = useSyncExternalStore(
		subscribe,
		() => current,
		() => null,
	);
	return (
		<div role="status" aria-live="polite">
			{t && (
				<div key={t.id} className={`rb-toast${t.leaving ? " is-leaving" : ""}`}>
					{t.message}
				</div>
			)}
		</div>
	);
}
