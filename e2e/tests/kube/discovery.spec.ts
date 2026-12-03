import { expect, test } from "@playwright/test";
import { Dashboard } from "../../support/dashboard";
import { HEALTH_WAIT_MS } from "../../support/env";

interface ApiRoute {
	id: string;
	url: string;
	tls: boolean;
}

test.describe("route discovery from the cluster", () => {
	test("lists Ingress and HTTPRoute resources, grouped by annotation or namespace", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await expect(dashboard.heading).toHaveText("E2E Kube Board");
		await expect(dashboard.liveIndicator).toBeVisible();
		await dashboard.expectRouteCount(6);

		await expect(dashboard.groupNames).toHaveText(["Observability", "apps", "media"]);
		await expect(dashboard.group("Observability").locator("h3")).toHaveText(["Grafana"]);
		await expect(dashboard.group("apps").locator("h3")).toHaveText(["Batch Console", "Customer Portal", "RouteBoard"]);
		await expect(dashboard.group("media").locator("h3")).toHaveText(["Jellyfin", "Radio"]);
	});

	test("leaves out hidden routes and denylisted namespaces", async ({ page, request }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await expect(dashboard.card("Secret Admin")).toHaveCount(0);
		await expect(dashboard.card("Cluster Internal")).toHaveCount(0);

		const routes = (await (await request.get("/api/routes")).json()) as ApiRoute[];
		expect(routes.map((r) => r.id).sort()).toEqual([
			"HTTPRoute:media/jellyfin",
			"HTTPRoute:media/radio",
			"Ingress:apps/batch-console",
			"Ingress:apps/customer-portal",
			"Ingress:apps/grafana",
			"Ingress:apps/self-check",
		]);
	});

	test("reads host, TLS, backend service, labels and annotations from an Ingress", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await expect(dashboard.card("Grafana")).toContainText("Dashboards and alerts");
		await expect(dashboard.card("Grafana")).toContainText("grafana.e2e.test");

		const panel = await dashboard.openDetails("Grafana");
		await expect(panel.meta("Namespace")).toHaveText("apps");
		await expect(panel.meta("Source")).toHaveText("Ingress");
		await expect(panel.meta("Service")).toHaveText("grafana:3000");
		await expect(panel.meta("TLS")).toHaveText("Yes");
		await expect(panel.openLink).toHaveAttribute("href", "https://grafana.e2e.test");
		await expect(panel.root.getByText("team=platform")).toBeVisible();
	});

	test("derives title and URL without annotations and lists every host", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		const panel = await dashboard.openDetails("Customer Portal");
		await expect(panel.openLink).toHaveAttribute("href", "http://portal.e2e.test");
		await expect(panel.meta("Service")).toHaveText("portal:http");
		await expect(panel.meta("TLS")).toHaveText("No");

		const hosts = panel.meta("Hosts").getByRole("link");
		await expect(hosts).toHaveText(["portal.e2e.test", "portal-eu.e2e.test", "portal-us.e2e.test"]);
		await expect(hosts.nth(2)).toBeVisible();
		await expect(hosts.nth(2)).toHaveAttribute("href", "http://portal-us.e2e.test");
	});

	test("resolves an HTTPRoute scheme from its parent Gateway listener", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		const jellyfin = await dashboard.openDetails("Jellyfin");
		await expect(jellyfin.meta("Source")).toHaveText("HTTPRoute");
		await expect(jellyfin.meta("Namespace")).toHaveText("media");
		await expect(jellyfin.meta("Service")).toHaveText("jellyfin:8096");
		await expect(jellyfin.meta("TLS")).toHaveText("Yes");
		await expect(jellyfin.openLink).toHaveAttribute("href", "https://jellyfin.e2e.test");
		await page.keyboard.press("Escape");

		const radio = await dashboard.openDetails("Radio");
		await expect(radio.meta("TLS")).toHaveText("No");
		await expect(radio.openLink).toHaveAttribute("href", "http://radio.e2e.test");
	});

	test("offers the discovered namespaces as a filter", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		const namespaces = page.locator("header select");
		await expect(namespaces.locator("option")).toHaveText(["All namespaces", "apps", "media"]);

		await namespaces.selectOption("media");
		await expect(dashboard.cardTitles).toHaveText(["Jellyfin", "Radio"]);
		await dashboard.expectRouteCount(2);
	});

	test("health-checks routes from inside the cluster and honours the annotations", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		// Reachable in-cluster through the url annotation, probed with GET /health.
		await dashboard.expectHealth("RouteBoard", "Healthy");
		// *.e2e.test does not resolve, so every other checked route fails. Waiting
		// for all four proves a full sweep finished before the next assertion.
		await dashboard.expectHealth("Grafana", "Unhealthy");
		await expect(dashboard.healthFilter("unhealthy")).toHaveText("4", { timeout: HEALTH_WAIT_MS });
		// routeboard.io/health: "false": still unknown after that sweep.
		await dashboard.expectHealth("Batch Console", "Unknown");
	});
});
