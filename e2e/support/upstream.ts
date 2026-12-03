import { UPSTREAM_URL } from "./env";

export interface UpstreamRequest {
	method: string;
	path: string;
	query: string;
	userAgent: string;
}

/** Sets the status the fake upstream answers on /flaky. */
export async function setFlakyStatus(status: number): Promise<void> {
	const res = await fetch(`${UPSTREAM_URL}/__control/flaky`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ status }),
	});
	if (!res.ok) {
		throw new Error(`fake upstream refused status ${status}: ${res.status} ${await res.text()}`);
	}
}

/** Every request the fake upstream has received from RouteBoard so far. */
export async function upstreamRequests(): Promise<UpstreamRequest[]> {
	const res = await fetch(`${UPSTREAM_URL}/__log`);
	if (!res.ok) {
		throw new Error(`fake upstream log unavailable: ${res.status}`);
	}
	return (await res.json()) as UpstreamRequest[];
}
