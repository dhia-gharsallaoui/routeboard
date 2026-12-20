import { expect, test } from "@playwright/test";
import { Dashboard } from "../../support/dashboard";
import { HEALTH_WAIT_MS } from "../../support/env";
import { setFlakyStatus, upstreamRequests } from "../../support/upstream";

test.describe("health checks", () => {
	test.beforeAll(async () => {
		await setFlakyStatus(200);
	});

	test("renders routes that have no health yet as pending", async ({ page }) => {
		// Cluster routes come back with an empty health until their first check.
		await page.route("**/api/routes", async (route) => {
			const routes = (await (await route.fetch()).json()) as Record<string, unknown>[];
			await route.fulfill({ json: routes.map((r) => ({ ...r, health: "", healthHistory: undefined, healthCheckedAt: undefined })) });
		});
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await expect(dashboard.serviceNames).toHaveCount(7);
		await expect(dashboard.status("Grafana")).toHaveText("Pending");
	});

	test("maps upstream responses to operational, degraded, down and not monitored", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await dashboard.expectHealth("Grafana", "Operational");
		await dashboard.expectHealth("Prometheus", "Operational");
		await dashboard.expectHealth("Team Wiki", "Degraded");
		await dashboard.expectHealth("Legacy API", "Down");
		await dashboard.expectHealth("printer", "Down");
		await dashboard.expectHealth("NAS", "Not monitored");
	});

	test("probes the configured health path with the configured method", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		// /secure answers 401 and /secure-health rejects HEAD, so Vault is only
		// healthy when both healthPath and healthMethod are applied.
		await dashboard.expectHealth("Vault", "Operational");

		const requests = await upstreamRequests();
		expect(requests.some((r) => r.path === "/secure-health" && r.method === "GET")).toBe(true);
		expect(requests.filter((r) => r.path === "/secure")).toEqual([]);
	});

	test("uses HEAD by default and identifies itself", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();
		await dashboard.expectHealth("Grafana", "Operational");

		const probes = (await upstreamRequests()).filter((r) => r.path === "/healthy");
		expect(probes.length).toBeGreaterThan(0);
		expect(new Set(probes.map((r) => r.method))).toEqual(new Set(["HEAD"]));
		expect(new Set(probes.map((r) => r.userAgent))).toEqual(new Set(["RouteBoard-HealthCheck/1.0"]));
	});

	test("never probes a route with health checks disabled", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();
		// Wait until a sweep has certainly happened before reading the log.
		await dashboard.expectHealth("Grafana", "Operational");

		const requests = await upstreamRequests();
		expect(requests.filter((r) => r.path === "/unchecked")).toEqual([]);
	});

	test("shows response time once a route has been checked", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await expect(dashboard.row("Grafana").locator(".rb-lat")).toHaveText(/^\d+ ms$/, { timeout: HEALTH_WAIT_MS });
	});

	test("counts routes per status and filters by status", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await expect(dashboard.statusCount("Operational")).toHaveText("3", { timeout: HEALTH_WAIT_MS });
		await expect(dashboard.statusCount("Degraded")).toHaveText("1");
		await expect(dashboard.statusCount("Down")).toHaveText("2");
		await expect(dashboard.statusCount("All")).toHaveText("7");

		await dashboard.statusFilter("Down").click();
		await expect(dashboard.statusFilter("Down")).toHaveAttribute("aria-pressed", "true");
		await expect(dashboard.serviceNames).toHaveText(["printer", "Legacy API"]);
		await dashboard.expectServiceCount(2);

		await dashboard.statusFilter("Degraded").click();
		await expect(dashboard.serviceNames).toHaveText(["Team Wiki"]);

		await dashboard.statusFilter("All").click();
		await expect(dashboard.serviceNames).toHaveCount(7);
	});
});
