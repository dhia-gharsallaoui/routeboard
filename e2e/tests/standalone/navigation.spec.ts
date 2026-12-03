import { expect, test } from "@playwright/test";
import { Dashboard } from "../../support/dashboard";

test.describe("view and theme", () => {
	test("switches between grid and list view", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await page.getByTitle("List view").click();
		// List rows show the full host and path next to the title instead of a card heading.
		await expect(page.locator("main h3")).toHaveCount(0);
		await expect(page.locator("main").getByText("Grafana", { exact: true })).toBeVisible();
		await expect(page.locator("main").getByText("127.0.0.1:18181/healthy")).toBeVisible();

		await page.getByTitle("Grid view").click();
		await expect(dashboard.cardTitles).toHaveCount(7);
	});

	test("starts dark, switches to light and remembers the choice", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();
		await expect(page.locator("html")).toHaveClass(/dark/);

		await page.getByTitle("Switch to light mode").click();
		await expect(page.locator("html")).not.toHaveClass(/dark/);

		await page.reload();
		await expect(page.locator("html")).not.toHaveClass(/dark/);
		await expect(page.getByTitle("Switch to dark mode")).toBeVisible();
	});
});

test.describe("keyboard", () => {
	test("moves through cards with j and k and opens one with Enter", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await page.keyboard.press("j");
		await page.keyboard.press("j");
		await page.keyboard.press("k");
		await page.keyboard.press("Enter");

		// j, j, k lands on the first route again (the API lists Grafana first).
		await expect(dashboard.panel.title).toHaveText("Grafana");
	});

	test("opens the command palette with Ctrl+K and jumps to a route", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await page.keyboard.press("Control+k");
		const palette = page.getByPlaceholder("Type a command or search...");
		await expect(palette).toBeFocused();

		await palette.fill("Legacy");
		await page.keyboard.press("Enter");

		await expect(dashboard.panel.title).toHaveText("Legacy API");
		await expect(palette).toHaveCount(0);
	});

	test("runs an action from the command palette", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await page.getByTitle("Command palette").click();
		await page.getByPlaceholder("Type a command or search...").fill("list view");
		await page.keyboard.press("Enter");

		await expect(page.locator("main h3")).toHaveCount(0);
		await expect(page.locator("main").getByText("Grafana", { exact: true })).toBeVisible();
	});
});
