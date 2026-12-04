import { expect, test } from "@playwright/test";
import { Dashboard } from "../../support/dashboard";
import { HEALTH_WAIT_MS } from "../../support/env";

test.describe("details panel", () => {
	test("shows route metadata and health for the selected service", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();
		await dashboard.expectHealth("Grafana", "Operational");

		const panel = await dashboard.openDetails("Grafana");

		await expect(panel.root).toContainText("Metrics and dashboards");
		await expect(panel.meta("Group")).toHaveText("monitoring");
		await expect(panel.meta("Namespace")).toHaveText("static");
		await expect(panel.meta("Source")).toHaveText("Static");
		await expect(panel.meta("TLS")).toHaveText("Not enabled");
		await expect(panel.status).toHaveText("Operational");
		await expect(panel.root.getByText(/^Checked /)).toBeVisible();
		expect(await panel.uptime()).toBeGreaterThan(0);
		await expect(panel.root.getByRole("heading", { name: /^Response time/ })).toBeVisible({ timeout: HEALTH_WAIT_MS });
		await expect(panel.openLink).toHaveAttribute("href", "http://127.0.0.1:18181/healthy");
		await expect(panel.openLink).toHaveAttribute("target", "_blank");
	});

	test("says when health checks are off", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();
		// Wait for a sweep: NAS must still be unmonitored afterwards.
		await dashboard.expectHealth("Grafana", "Operational");
		await dashboard.expectHealth("NAS", "Not monitored");
		await expect(dashboard.row("NAS")).toContainText("Health checks off");

		const panel = await dashboard.openDetails("NAS");
		await expect(panel.status).toHaveText("Not monitored");
		await expect(panel.root).toContainText("health checks are off");
		// The API sends a zero timestamp for a route that was never checked.
		await expect(panel.root.getByText(/^Checked /)).toHaveCount(0);
	});

	test("closes with Escape and with the close button", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await dashboard.openDetails("Vault");
		await page.keyboard.press("Escape");
		await expect(dashboard.panel.root).toHaveCount(0);

		const panel = await dashboard.openDetails("Vault");
		await panel.closeButton.click();
		await expect(dashboard.panel.root).toHaveCount(0);
	});

	test("steps through services in list order", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		const panel = await dashboard.openDetails("Grafana");
		await expect(panel.position).toHaveText("1 of 7");

		await panel.nextButton.click();
		await expect(panel.title).toHaveText("Prometheus");
		await expect(panel.position).toHaveText("2 of 7");

		await panel.previousButton.click();
		await panel.previousButton.click();
		// Wraps around to the last row of the last group.
		await expect(panel.title).toHaveText("Vault");
		await expect(panel.position).toHaveText("7 of 7");
	});

	test("copies the route URL to the clipboard", async ({ page, context }) => {
		await context.grantPermissions(["clipboard-read", "clipboard-write"]);
		const dashboard = new Dashboard(page);
		await dashboard.open();

		const panel = await dashboard.openDetails("Team Wiki");
		await panel.copyButton.click();

		await expect(dashboard.toast).toHaveText("Copied 127.0.0.1:18181/degraded");
		expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("http://127.0.0.1:18181/degraded");
	});
});

test.describe("favorites", () => {
	test("pins a service, keeps it after a reload and unpins it", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();
		await expect(dashboard.navCount("Pinned")).toHaveText("0");

		const panel = await dashboard.openDetails("Vault");
		await expect(panel.pinButton).toHaveAttribute("aria-pressed", "false");
		await panel.pinButton.click();
		await expect(panel.pinButton).toHaveAttribute("aria-pressed", "true");
		await expect(dashboard.toast).toHaveText("Pinned Vault");
		await page.keyboard.press("Escape");

		await expect(dashboard.navCount("Pinned")).toHaveText("1");
		await dashboard.nav("Pinned").click();
		await expect(dashboard.viewTitle).toHaveText("Pinned");
		await expect(dashboard.serviceNames).toHaveText(["Vault"]);

		await page.reload();
		await expect(dashboard.navCount("Pinned")).toHaveText("1");
		await dashboard.nav("Pinned").click();
		await expect(dashboard.serviceNames).toHaveText(["Vault"]);

		await dashboard.row("Vault").getByRole("button", { name: "Unpin Vault" }).click();
		await expect(dashboard.navCount("Pinned")).toHaveText("0");
		await expect(dashboard.serviceNames).toHaveCount(0);
		await expect(dashboard.emptyState).toHaveText("No pinned services");
	});
});
