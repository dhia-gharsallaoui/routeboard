import { expect, test } from "@playwright/test";
import { Dashboard } from "../../support/dashboard";

test.describe("dashboard", () => {
	test("shows the configured title, route count and live connection", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await expect(dashboard.heading).toHaveText("E2E Board");
		await dashboard.expectRouteCount(7);
		await expect(dashboard.liveIndicator).toBeVisible();
	});

	test("groups routes alphabetically and orders cards by order then title", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await expect(dashboard.groupNames).toHaveText(["monitoring", "static", "tools"]);
		await expect(dashboard.group("monitoring").locator("h3")).toHaveText(["Grafana", "Prometheus"]);
		await expect(dashboard.group("tools").locator("h3")).toHaveText(["Legacy API", "Team Wiki", "Vault"]);
	});

	test("falls back to the route name and the static group when unset", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await expect(dashboard.group("static").locator("h3")).toHaveText(["NAS", "printer"]);
	});

	test("shows description, URL without scheme, source and namespace on a card", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		const card = dashboard.card("Grafana");
		await expect(card).toContainText("Metrics and dashboards");
		await expect(card).toContainText("127.0.0.1:18181/healthy");
		await expect(card).not.toContainText("http://");
		await expect(card.getByText("Static", { exact: true })).toBeVisible();
		await expect(card.getByText("static", { exact: true })).toBeVisible();
	});

	test("links each card to its route in a new tab", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		const link = dashboard.card("Grafana").getByTitle("Open URL");
		await expect(link).toHaveAttribute("href", "http://127.0.0.1:18181/healthy");
		await expect(link).toHaveAttribute("target", "_blank");
		await expect(link).toHaveAttribute("rel", /noopener/);
	});
});
