import { defineConfig, devices, type PlaywrightTestConfig } from "@playwright/test";
import { BASE_URL, HEALTH_INTERVAL, HEALTH_TIMEOUT, STANDALONE_PORT, TARGET, UPSTREAM_PORT, UPSTREAM_URL } from "./support/env";

// Standalone tier: Playwright starts the fake upstream and the real RouteBoard
// binary (built by `make build`). Kube tier: scripts/kube.sh owns the cluster
// and the port-forward, so there is nothing to start here.
const standaloneServers: PlaywrightTestConfig["webServer"] = [
	{
		command: "node fixtures/upstream.mjs",
		url: `${UPSTREAM_URL}/__ready`,
		env: { UPSTREAM_PORT: String(UPSTREAM_PORT) },
		reuseExistingServer: false,
		stdout: "pipe",
	},
	{
		command: "../bin/routeboard",
		url: `${BASE_URL}/health`,
		env: {
			ROUTEBOARD_PORT: String(STANDALONE_PORT),
			ROUTEBOARD_ADDRESS: "127.0.0.1",
			ROUTEBOARD_KUBE_ENABLED: "false",
			ROUTEBOARD_STATIC_ROUTES: "fixtures/static-routes.yml",
			ROUTEBOARD_TITLE: "E2E Board",
			ROUTEBOARD_HEALTH_INTERVAL: HEALTH_INTERVAL,
			ROUTEBOARD_HEALTH_TIMEOUT: HEALTH_TIMEOUT,
		},
		reuseExistingServer: false,
		stdout: "pipe",
	},
];

export default defineConfig({
	testDir: `./tests/${TARGET}`,
	outputDir: "./test-results",
	// The tiers share one running RouteBoard whose state some tests change
	// (upstream status, cluster resources), so tests run one at a time.
	fullyParallel: false,
	workers: 1,
	forbidOnly: !!process.env.CI,
	retries: 0,
	timeout: 60_000,
	expect: { timeout: 10_000 },
	reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
	use: {
		baseURL: BASE_URL,
		trace: "retain-on-failure",
		screenshot: "only-on-failure",
	},
	projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
	webServer: TARGET === "standalone" ? standaloneServers : undefined,
});
