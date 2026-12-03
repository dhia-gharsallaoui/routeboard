import { expect, test } from "@playwright/test";
import { Dashboard } from "../../support/dashboard";
import { HEALTH_WAIT_MS } from "../../support/env";
import { setFlakyStatus, upstreamRequests } from "../../support/upstream";

test.describe("health checks", () => {
	test.beforeAll(async () => {
		await setFlakyStatus(200);
	});

	test("maps upstream responses to healthy, degraded, unhealthy and unknown", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await dashboard.expectHealth("Grafana", "Healthy");
		await dashboard.expectHealth("Prometheus", "Healthy");
		await dashboard.expectHealth("Team Wiki", "Degraded");
		await dashboard.expectHealth("Legacy API", "Unhealthy");
		await dashboard.expectHealth("printer", "Unhealthy");
		await dashboard.expectHealth("NAS", "Unknown");
	});

	test("probes the configured health path with the configured method", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		// /secure answers 401 and /secure-health rejects HEAD, so Vault is only
		// healthy when both healthPath and healthMethod are applied.
		await dashboard.expectHealth("Vault", "Healthy");

		const requests = await upstreamRequests();
		expect(requests.some((r) => r.path === "/secure-health" && r.method === "GET")).toBe(true);
		expect(requests.filter((r) => r.path === "/secure")).toEqual([]);
	});

	test("uses HEAD by default and identifies itself", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();
		await dashboard.expectHealth("Grafana", "Healthy");

		const probes = (await upstreamRequests()).filter((r) => r.path === "/healthy");
		expect(probes.length).toBeGreaterThan(0);
		expect(new Set(probes.map((r) => r.method))).toEqual(new Set(["HEAD"]));
		expect(new Set(probes.map((r) => r.userAgent))).toEqual(new Set(["RouteBoard-HealthCheck/1.0"]));
	});

	test("never probes a route with health checks disabled", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();
		// Wait until a sweep has certainly happened before reading the log.
		await dashboard.expectHealth("Grafana", "Healthy");

		const requests = await upstreamRequests();
		expect(requests.filter((r) => r.path === "/unchecked")).toEqual([]);
	});

	test("shows response time once a route has been checked", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await expect(dashboard.card("Grafana").locator('[title^="Response time:"]')).toBeVisible({ timeout: HEALTH_WAIT_MS });
	});

	test("counts routes per status and filters by status", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await expect(dashboard.healthFilter("healthy")).toHaveText("3", { timeout: HEALTH_WAIT_MS });
		await expect(dashboard.healthFilter("degraded")).toHaveText("1");
		await expect(dashboard.healthFilter("unhealthy")).toHaveText("2");

		await dashboard.healthFilter("unhealthy").click();
		await expect(dashboard.cardTitles).toHaveText(["printer", "Legacy API"]);
		await dashboard.expectRouteCount(2);

		await dashboard.healthFilter("degraded").click();
		await expect(dashboard.cardTitles).toHaveText(["Team Wiki"]);

		await page.locator('header button[title="All statuses"]').click();
		await expect(dashboard.cardTitles).toHaveCount(7);
	});
});
