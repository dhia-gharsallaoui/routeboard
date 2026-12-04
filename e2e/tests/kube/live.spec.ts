import { expect, test } from "@playwright/test";
import { Dashboard } from "../../support/dashboard";
import { applyFixtures, applyManifest, kubectl } from "../../support/kubectl";

const LIVE_INGRESS = `
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: live-added
  namespace: apps
  labels:
    routeboard-e2e: live
  annotations:
    routeboard.io/title: "Live Added"
spec:
  rules:
    - host: live.e2e.test
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: live
                port:
                  number: 80
`;

function removeLiveResources(): void {
	kubectl(["delete", "ingress", "-n", "apps", "-l", "routeboard-e2e=live", "--ignore-not-found"]);
}

test.describe("live cluster changes", () => {
	test.beforeEach(() => {
		removeLiveResources();
		applyFixtures();
	});

	test.afterEach(() => {
		removeLiveResources();
		applyFixtures();
	});

	test("adds, renames and removes a route as the Ingress changes, without a reload", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();
		await dashboard.expectServiceCount(6);

		let navigations = 0;
		page.on("framenavigated", (frame) => {
			if (frame === page.mainFrame()) navigations += 1;
		});

		applyManifest(LIVE_INGRESS);
		await expect(dashboard.row("Live Added")).toBeVisible();
		await expect(dashboard.row("Live Added")).toContainText("live.e2e.test");
		await dashboard.expectServiceCount(7);

		kubectl(["annotate", "ingress", "live-added", "-n", "apps", "--overwrite", "routeboard.io/title=Renamed Live"]);
		await expect(dashboard.row("Renamed Live")).toBeVisible();
		await expect(dashboard.row("Live Added")).toHaveCount(0);

		kubectl(["annotate", "ingress", "live-added", "-n", "apps", "--overwrite", "routeboard.io/hidden=true"]);
		await expect(dashboard.row("Renamed Live")).toHaveCount(0);
		await dashboard.expectServiceCount(6);

		kubectl(["annotate", "ingress", "live-added", "-n", "apps", "--overwrite", "routeboard.io/hidden=false"]);
		await expect(dashboard.row("Renamed Live")).toBeVisible();

		kubectl(["delete", "ingress", "live-added", "-n", "apps"]);
		await expect(dashboard.row("Renamed Live")).toHaveCount(0);
		await dashboard.expectServiceCount(6);

		expect(navigations).toBe(0);
	});

	test("updates an HTTPRoute URL when it moves to another Gateway listener", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		const openUrl = dashboard.row("Radio").getByRole("link", { name: "Open Radio" });
		await expect(openUrl).toHaveAttribute("href", "http://radio.e2e.test");

		kubectl([
			"patch",
			"httproute",
			"radio",
			"-n",
			"media",
			"--type=json",
			"-p",
			JSON.stringify([{ op: "replace", path: "/spec/parentRefs/0/sectionName", value: "edge" }]),
		]);
		await expect(openUrl).toHaveAttribute("href", "https://radio.e2e.test");
	});

	test("re-evaluates HTTPRoutes when the Gateway listener itself changes", async ({ page }) => {
		const dashboard = new Dashboard(page);
		await dashboard.open();

		const openUrl = dashboard.row("Jellyfin").getByRole("link", { name: "Open Jellyfin" });
		await expect(openUrl).toHaveAttribute("href", "https://jellyfin.e2e.test");

		// Turn the "edge" listener into plain HTTP: the route itself is untouched.
		kubectl([
			"patch",
			"gateway",
			"shared",
			"-n",
			"networking",
			"--type=json",
			"-p",
			JSON.stringify([
				{ op: "replace", path: "/spec/listeners/1/protocol", value: "HTTP" },
				{ op: "replace", path: "/spec/listeners/1/port", value: 8080 },
				{ op: "remove", path: "/spec/listeners/1/tls" },
			]),
		]);
		await expect(openUrl).toHaveAttribute("href", "http://jellyfin.e2e.test");
	});
});
