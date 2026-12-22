import { expect, test } from "@playwright/test";
import { Dashboard } from "../../support/dashboard";

test.describe("views and theme", () => {
	test("narrows the list to a group or to incidents from the sidebar", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await dashboard.nav("tools").click();
		await expect(dashboard.viewTitle).toHaveText("tools");
		await expect(dashboard.groupNames).toHaveText(["tools"]);
		await expect(dashboard.serviceNames).toHaveText(["Legacy API", "Team Wiki", "Vault"]);

		await dashboard.expectHealth("Legacy API", "Down");
		await dashboard.nav("Incidents").click();
		await expect(dashboard.viewTitle).toHaveText("Incidents");
		await expect(dashboard.serviceNames).toHaveText(["printer", "Legacy API", "Team Wiki"]);

		await dashboard.nav("All services").click();
		await expect(dashboard.serviceNames).toHaveCount(7);
	});

	test("collapses and expands a group", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		const toggle = dashboard.groupToggle("monitoring");
		await expect(toggle).toHaveAttribute("aria-expanded", "true");
		await toggle.click();
		await expect(toggle).toHaveAttribute("aria-expanded", "false");
		await expect(dashboard.row("Grafana")).toHaveCount(0);
		await expect(dashboard.serviceNames).toHaveCount(5);

		await toggle.click();
		await expect(dashboard.row("Grafana")).toBeVisible();
	});

	test("starts dark, switches to light and remembers the choice", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();
		await expect(page.locator("html")).toHaveClass(/dark/);

		await dashboard.sidebar.getByRole("button", { name: "Light mode" }).click();
		await expect(page.locator("html")).not.toHaveClass(/dark/);

		await page.reload();
		await expect(page.locator("html")).not.toHaveClass(/dark/);
		await expect(dashboard.sidebar.getByRole("button", { name: "Dark mode" })).toBeVisible();
	});
});

test.describe("keyboard", () => {
	test("moves through services with j and k", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await page.keyboard.press("j");
		await expect(dashboard.panel.title).toHaveText("Grafana");
		await page.keyboard.press("j");
		await expect(dashboard.panel.title).toHaveText("Prometheus");
		await page.keyboard.press("k");
		await expect(dashboard.panel.title).toHaveText("Grafana");
		await expect(dashboard.row("Grafana").getByRole("button", { name: /^Grafana,/ })).toHaveAttribute("aria-current", "true");

		await page.keyboard.press("Escape");
		await expect(dashboard.panel.root).toHaveCount(0);
	});

	test("opens, copies and pins the selected service with o, c and f", async ({ page, context }) => {
		await context.grantPermissions(["clipboard-read", "clipboard-write"]);
		// Answer the new tab here so the fake upstream's request log only holds health probes.
		await context.route("http://127.0.0.1:18181/**", (route) => route.fulfill({ body: "ok" }));
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await page.keyboard.press("j");
		await expect(dashboard.panel.title).toHaveText("Grafana");

		const popup = page.waitForEvent("popup");
		await page.keyboard.press("o");
		expect((await popup).url()).toBe("http://127.0.0.1:18181/healthy");

		await page.bringToFront();
		await page.keyboard.press("c");
		await expect(dashboard.toast).toHaveText("Copied 127.0.0.1:18181/healthy");
		expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("http://127.0.0.1:18181/healthy");

		await page.keyboard.press("f");
		await expect(dashboard.navCount("Pinned")).toHaveText("1");
		await expect(dashboard.panel.pinButton).toHaveAttribute("aria-pressed", "true");
	});

	test("opens the command menu with Ctrl+K and jumps to a service", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		await page.keyboard.press("Control+k");
		await expect(dashboard.palette).toBeFocused();

		await dashboard.palette.fill("Legacy");
		await page.keyboard.press("Enter");

		await expect(dashboard.panel.title).toHaveText("Legacy API");
		await expect(dashboard.palette).toHaveCount(0);
	});

	test("runs an action from the command menu", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();
		await dashboard.expectHealth("Legacy API", "Down");

		await dashboard.sidebar.getByRole("button", { name: /^Search/ }).click();
		await dashboard.palette.fill("incidents");
		await page.keyboard.press("Enter");

		await expect(dashboard.viewTitle).toHaveText("Incidents");
		await expect(dashboard.row("Grafana")).toHaveCount(0);
		await expect(dashboard.row("Legacy API")).toBeVisible();
	});
});
