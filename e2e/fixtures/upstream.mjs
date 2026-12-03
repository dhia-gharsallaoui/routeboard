// Fake upstream services for the standalone e2e tier and for `make dev`. One HTTP server plays
// every service RouteBoard probes; each path behaves like a different app.
//
//   /healthy        always 200
//   /degraded       always 401 (an app behind an auth wall)
//   /down           always 500
//   /secure         401 on every method (auth wall on the app itself)
//   /secure-health  200 on GET only, 405 otherwise (its unauthenticated probe)
//   /flaky          status is switchable at runtime, 200 by default
//   /unchecked      200, but RouteBoard must never call it (health: false)
//   /unstable       503 on roughly one request in six, 200 otherwise
//
// Any path accepts ?delay=<ms> to answer after about that long (+/-30%). The
// e2e fixtures use neither /unstable nor delay, so their results stay
// deterministic; `make dev` uses both to make the dashboard look alive.
//
// Test control endpoints (never probed by RouteBoard):
//   GET  /__ready           readiness for the Playwright webServer
//   POST /__control/flaky   body {"status": 500} sets the /flaky status
//   GET  /__log             every request received, as JSON
import { createServer } from "node:http";

const port = Number(process.env.UPSTREAM_PORT ?? 18181);
// RouteBoard records response times in whole milliseconds and hides a value
// of 0, so every probe is answered after a small delay to keep them visible.
const RESPONSE_DELAY_MS = 5;
const MAX_DELAY_MS = 30_000;
const DELAY_JITTER = 0.3;
const UNSTABLE_FAILURE_RATE = 1 / 6;
const state = { flakyStatus: 200 };
const requestLog = [];

function readBody(req) {
	return new Promise((resolve, reject) => {
		let data = "";
		req.on("data", (chunk) => {
			data += chunk;
		});
		req.on("end", () => resolve(data));
		req.on("error", reject);
	});
}

function sendJson(res, status, payload) {
	res.writeHead(status, { "Content-Type": "application/json" });
	res.end(JSON.stringify(payload));
}

async function handleControl(req, res, path) {
	if (path === "/__ready") return sendJson(res, 200, { ready: true });
	if (path === "/__log") return sendJson(res, 200, requestLog);
	if (path === "/__control/flaky" && req.method === "POST") {
		let status;
		try {
			status = Number(JSON.parse(await readBody(req)).status);
		} catch {
			return sendJson(res, 400, { error: "body must be JSON" });
		}
		if (!Number.isInteger(status) || status < 100 || status > 599) {
			return sendJson(res, 400, { error: "status must be an HTTP status code" });
		}
		state.flakyStatus = status;
		return sendJson(res, 200, { flakyStatus: status });
	}
	return sendJson(res, 404, { error: "unknown control endpoint" });
}

function statusFor(method, path) {
	switch (path) {
		case "/healthy":
		case "/unchecked":
			return 200;
		case "/degraded":
		case "/secure":
			return 401;
		case "/down":
			return 500;
		case "/secure-health":
			return method === "GET" ? 200 : 405;
		case "/flaky":
			return state.flakyStatus;
		case "/unstable":
			return Math.random() < UNSTABLE_FAILURE_RATE ? 503 : 200;
		default:
			return 404;
	}
}

/** Delay before answering: the fixed default, or a jittered ?delay=<ms>. */
function delayFor(searchParams) {
	const requested = Number(searchParams.get("delay"));
	if (!Number.isFinite(requested) || requested <= 0) return RESPONSE_DELAY_MS;
	const jitter = 1 + (Math.random() * 2 - 1) * DELAY_JITTER;
	return Math.min(Math.round(requested * jitter), MAX_DELAY_MS);
}

const server = createServer((req, res) => {
	const { pathname, search, searchParams } = new URL(req.url ?? "/", `http://127.0.0.1:${port}`);

	if (pathname.startsWith("/__")) {
		handleControl(req, res, pathname).catch((err) => sendJson(res, 500, { error: String(err) }));
		return;
	}

	requestLog.push({ method: req.method, path: pathname, query: search, userAgent: req.headers["user-agent"] ?? "" });
	setTimeout(() => {
		res.writeHead(statusFor(req.method, pathname), { "Content-Type": "text/plain" });
		res.end(req.method === "HEAD" ? undefined : "ok");
	}, delayFor(searchParams));
});

server.listen(port, "127.0.0.1", () => {
	process.stdout.write(`fake upstream listening on http://127.0.0.1:${port}\n`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
	process.on(signal, () => server.close(() => process.exit(0)));
}
