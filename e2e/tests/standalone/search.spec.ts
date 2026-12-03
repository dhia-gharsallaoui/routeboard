import { expect, test } from "@playwright/test";
import { Dashboard } from "../../support/dashboard";

test.describe("search", () => {
	test("filters by title, description, URL and name as you type", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await dashboard.search.fill("wiki");
		await expect(dashboard.cardTitles).toHaveText(["Team Wiki"]);
		await dashboard.expectRouteCount(1);

		await dashboard.search.fill("TIME SERIES");
		await expect(dashboard.cardTitles).toHaveText(["Prometheus"]);

		await dashboard.search.fill("18199");
		await expect(dashboard.cardTitles).toHaveText(["printer"]);

		await dashboard.search.fill("legacy-api");
		await expect(dashboard.cardTitles).toHaveText(["Legacy API"]);
	});

	test("shows an empty state when nothing matches and recovers when cleared", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await dashboard.search.fill("no-such-service");
		await expect(page.getByRole("heading", { name: "No routes match" })).toBeVisible();
		await expect(dashboard.cardTitles).toHaveCount(0);

		await dashboard.search.fill("");
		await expect(dashboard.cardTitles).toHaveCount(7);
	});

	test("focuses the search box with the / shortcut", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await page.keyboard.press("/");
		await expect(dashboard.search).toBeFocused();

		await page.keyboard.type("vault");
		await expect(dashboard.cardTitles).toHaveText(["Vault"]);
	});

	test("focuses the mobile search box with the / shortcut on a narrow screen", async ({ page }) => {
		await page.setViewportSize({ width: 480, height: 800 });
		const dashboard = new Dashboard(page);
		await dashboard.open();

		const mobileSearch = page.getByPlaceholder("Search routes...").last();
		await expect(mobileSearch).toBeVisible();

		await page.keyboard.press("/");
		await expect(mobileSearch).toBeFocused();
	});

	test("filters by namespace", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		const namespaces = page.locator("header select");
		await expect(namespaces.locator("option")).toHaveText(["All namespaces", "static"]);

		await namespaces.selectOption("static");
		await expect(dashboard.cardTitles).toHaveCount(7);
	});
});
