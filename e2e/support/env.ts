// Shared settings for both e2e tiers. Ports are fixed (and unusual) so the
// checked-in fixtures can reference them and a dev server on :8080 is left alone.

export type Target = "standalone" | "kube";

export const TARGET: Target = process.env.E2E_TARGET === "kube" ? "kube" : "standalone";

export const STANDALONE_PORT = 18180;
export const UPSTREAM_PORT = 18181;
export const KUBE_PORT = 18280;

export const UPSTREAM_URL = `http://127.0.0.1:${UPSTREAM_PORT}`;

export const BASE_URL = TARGET === "kube" ? `http://127.0.0.1:${KUBE_PORT}` : `http://127.0.0.1:${STANDALONE_PORT}`;

// RouteBoard waits 5s before its first health sweep, then repeats every
// HEALTH_INTERVAL. Assertions on health poll for up to HEALTH_WAIT_MS.
export const HEALTH_INTERVAL = "2s";
export const HEALTH_TIMEOUT = "2s";
export const HEALTH_WAIT_MS = 25_000;
