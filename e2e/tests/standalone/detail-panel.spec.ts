import { expect, test } from "@playwright/test";
import { Dashboard } from "../../support/dashboard";
import { HEALTH_WAIT_MS } from "../../support/env";

test.describe("detail panel", () => {
	test("shows route metadata and health for the selected card", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();
		await dashboard.expectHealth("Grafana", "Healthy");

		const panel = await dashboard.openDetails("Grafana");

		await expect(panel.root).toContainText("Metrics and dashboards");
		await expect(panel.meta("Namespace")).toHaveText("static");
		await expect(panel.meta("Source")).toHaveText("Static");
		await expect(panel.meta("TLS")).toHaveText("No");
		await expect(panel.healthText).toHaveText("healthy");
		await expect(panel.root.getByText(/^\d+% uptime$/)).toBeVisible();
		await expect(panel.root.getByText("Response Time")).toBeVisible({ timeout: HEALTH_WAIT_MS });
		await expect(panel.openLink).toHaveAttribute("href", "http://127.0.0.1:18181/healthy");
	});

	test("closes with Escape and with a click on the backdrop", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await dashboard.openDetails("Vault");
		await page.keyboard.press("Escape");
		await expect(dashboard.panel.root).toHaveCount(0);

		await dashboard.openDetails("Vault");
		await page.locator('div[role="presentation"]').click({ position: { x: 20, y: 300 } });
		await expect(dashboard.panel.root).toHaveCount(0);
	});

	test("copies the route URL to the clipboard", async ({ page, context }) => {
		await context.grantPermissions(["clipboard-read", "clipboard-write"]);
		const dashboard = new Dashboard(page);
		await dashboard.open();

		const panel = await dashboard.openDetails("Team Wiki");
		await panel.root.getByRole("button", { name: "Copy URL" }).click();

		await expect(panel.root.getByRole("button", { name: "Copied" })).toBeVisible();
		expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("http://127.0.0.1:18181/degraded");
	});
});

test.describe("favorites", () => {
	test("pins a route to the top, keeps it after a reload and unpins it", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();
		await expect(dashboard.group("Pinned")).toHaveCount(0);

		const panel = await dashboard.openDetails("Vault");
		await panel.pinButton.click();
		await expect(panel.pinButton).toHaveText("Pinned");
		await page.keyboard.press("Escape");

		await expect(dashboard.groupNames.first()).toHaveText("Pinned");
		await expect(dashboard.pinnedCard("Vault")).toBeVisible();
		// The route stays in its own group as well.
		await expect(dashboard.card("Vault")).toBeVisible();

		await page.reload();
		await expect(dashboard.pinnedCard("Vault")).toBeVisible();

		await dashboard.pinnedCard("Vault").hover();
		await dashboard.pinnedCard("Vault").getByTitle("Unpin").click();
		await expect(dashboard.group("Pinned")).toHaveCount(0);
	});
});
