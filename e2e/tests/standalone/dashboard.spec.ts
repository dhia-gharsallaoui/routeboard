import { expect, test } from "@playwright/test";
import { Dashboard } from "../../support/dashboard";

test.describe("dashboard", () => {
	test("shows the configured title, service count and live connection", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await expect(dashboard.heading).toHaveText("E2E Board");
		await expect(dashboard.viewTitle).toHaveText("All services");
		await dashboard.expectServiceCount(7);
		await expect(dashboard.liveIndicator).toBeVisible();
	});

	test("groups services alphabetically and orders rows by order then title", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await expect(dashboard.groupNames).toHaveText(["monitoring", "static", "tools"]);
		await expect(dashboard.group("monitoring").locator(".rb-svc b")).toHaveText(["Grafana", "Prometheus"]);
		await expect(dashboard.group("tools").locator(".rb-svc b")).toHaveText(["Legacy API", "Team Wiki", "Vault"]);
	});

	test("falls back to the route name and the static group when unset", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await expect(dashboard.group("static").locator(".rb-svc b")).toHaveText(["NAS", "printer"]);
	});

	test("keeps rows in place when health changes", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		// printer is down and NAS is not monitored: the configured order still wins.
		await dashboard.expectHealth("printer", "Down");
		await expect(dashboard.group("static").locator(".rb-svc b")).toHaveText(["NAS", "printer"]);
		await expect(dashboard.group("tools").locator(".rb-svc b")).toHaveText(["Legacy API", "Team Wiki", "Vault"]);
	});

	test("shows the URL without scheme, source and namespace in a row", async ({ page }) => {
		// The namespace column needs a wide list; narrower screens drop it first.
		await page.setViewportSize({ width: 1440, height: 900 });
		const dashboard = new Dashboard(page);
		await dashboard.open();

		const row = dashboard.row("Grafana");
		await expect(row).toContainText("127.0.0.1:18181/healthy");
		await expect(row).not.toContainText("http://");
		await expect(row.getByText("Static", { exact: true })).toBeVisible();
		await expect(row.getByText("static", { exact: true })).toBeVisible();
	});

	test("links each row to its service in a new tab", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		const link = dashboard.row("Grafana").getByRole("link", { name: "Open Grafana" });
		await expect(link).toHaveAttribute("href", "http://127.0.0.1:18181/healthy");
		await expect(link).toHaveAttribute("target", "_blank");
		await expect(link).toHaveAttribute("rel", /noopener/);
	});

	test("summarises health and lists current incidents", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();
		await dashboard.expectHealth("Team Wiki", "Degraded");
		await dashboard.expectHealth("Legacy API", "Down");

		await expect(page.locator(".rb-sum")).toContainText("services need attention");
		await expect(page.getByRole("button", { name: /^Team Wiki is degraded/ })).toBeVisible();

		await page.getByRole("button", { name: /^Legacy API is down/ }).click();
		await expect(dashboard.panel.title).toHaveText("Legacy API");
	});
});
