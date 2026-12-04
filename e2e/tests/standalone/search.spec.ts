import { expect, test } from "@playwright/test";
import { Dashboard } from "../../support/dashboard";

test.describe("search", () => {
	test("filters by title, description, URL and name as you type", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await dashboard.search.fill("wiki");
		await expect(dashboard.serviceNames).toHaveText(["Team Wiki"]);
		await dashboard.expectServiceCount(1);

		await dashboard.search.fill("TIME SERIES");
		await expect(dashboard.serviceNames).toHaveText(["Prometheus"]);

		await dashboard.search.fill("18199");
		await expect(dashboard.serviceNames).toHaveText(["printer"]);

		await dashboard.search.fill("legacy-api");
		await expect(dashboard.serviceNames).toHaveText(["Legacy API"]);
	});

	test("shows an empty state when nothing matches and recovers when reset", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await dashboard.search.fill("no-such-service");
		await expect(dashboard.emptyState).toHaveText("No services match");
		await expect(dashboard.serviceNames).toHaveCount(0);

		await page.getByRole("button", { name: "reset all filters" }).click();
		await expect(dashboard.search).toHaveValue("");
		await expect(dashboard.serviceNames).toHaveCount(7);
	});

	test("focuses the search box with the / shortcut", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await page.keyboard.press("/");
		await expect(dashboard.search).toBeFocused();

		await page.keyboard.type("vault");
		await expect(dashboard.serviceNames).toHaveText(["Vault"]);

		// Escape leaves the box, so the list shortcuts work again.
		await page.keyboard.press("Escape");
		await expect(dashboard.search).not.toBeFocused();
	});

	test("focuses the search box with the / shortcut on a narrow screen", async ({ page }) => {
		await page.setViewportSize({ width: 480, height: 800 });
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await expect(dashboard.search).toBeVisible();
		await page.keyboard.press("/");
		await expect(dashboard.search).toBeFocused();
	});

	test("hides the namespace filter when every route shares one namespace", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		// All static routes live in the "static" namespace, so there is nothing to choose.
		await expect(dashboard.serviceNames).toHaveCount(7);
		await expect(dashboard.namespaceFilter).toHaveCount(0);
	});
});
