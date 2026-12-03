import { expect, test } from "@playwright/test";
import { Dashboard } from "../../support/dashboard";
import { HEALTH_WAIT_MS } from "../../support/env";
import { setFlakyStatus } from "../../support/upstream";

test.describe("live updates", () => {
	test.beforeEach(async () => {
		await setFlakyStatus(200);
	});

	test.afterEach(async () => {
		await setFlakyStatus(200);
	});

	test("pushes health changes to an open page without a reload", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();
		await dashboard.expectHealth("Prometheus", "Healthy");

		// Any navigation from here on would be a reload: fail if one happens.
		let navigations = 0;
		page.on("framenavigated", (frame) => {
			if (frame === page.mainFrame()) navigations += 1;
		});

		await setFlakyStatus(503);
		await dashboard.expectHealth("Prometheus", "Unhealthy");
		await expect(dashboard.healthFilter("unhealthy")).toHaveText("3", { timeout: HEALTH_WAIT_MS });

		await setFlakyStatus(401);
		await dashboard.expectHealth("Prometheus", "Degraded");

		await setFlakyStatus(200);
		await dashboard.expectHealth("Prometheus", "Healthy");

		expect(navigations).toBe(0);
	});

	test("keeps an open detail panel in sync and records the outage in uptime", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();
		await dashboard.expectHealth("Prometheus", "Healthy");

		const panel = await dashboard.openDetails("Prometheus");
		await expect(panel.healthText).toHaveText("healthy");

		const uptime = async (): Promise<number> => Number.parseInt((await panel.root.getByText(/^\d+% uptime$/).innerText()).replace("%", ""), 10);

		// Earlier tests may already have dented the history, so compare against
		// the value just before this outage rather than against 100%.
		await setFlakyStatus(500);
		await expect(panel.healthText).toHaveText("unhealthy", { timeout: HEALTH_WAIT_MS });
		const atFirstFailure = await uptime();

		// While the outage lasts, every further sweep adds a failed check.
		await expect.poll(uptime, { timeout: HEALTH_WAIT_MS }).toBeLessThan(atFirstFailure);
	});
});
