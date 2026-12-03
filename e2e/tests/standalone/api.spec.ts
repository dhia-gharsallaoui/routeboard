import { expect, test } from "@playwright/test";

interface ApiRoute {
	id: string;
	name: string;
	source: string;
	namespace: string;
	url: string;
	title: string;
	group: string;
	healthPath?: string;
	healthMethod?: string;
	healthDisabled?: boolean;
}

test.describe("HTTP API", () => {
	test("answers the liveness probe", async ({ request }) => {
		const res = await request.get("/health");
		expect(res.status()).toBe(200);
		expect(await res.text()).toBe("ok");
	});

	test("serves the configured title and namespaces", async ({ request }) => {
		const res = await request.get("/api/config");
		expect(res.ok()).toBe(true);
		expect(await res.json()).toEqual({ title: "E2E Board", namespaces: ["static"] });
	});

	test("lists every static route with its settings", async ({ request }) => {
		const res = await request.get("/api/routes");
		expect(res.ok()).toBe(true);
		const routes = (await res.json()) as ApiRoute[];

		expect(routes.map((r) => r.id).sort()).toEqual([
			"static/grafana",
			"static/legacy-api",
			"static/nas",
			"static/printer",
			"static/prometheus",
			"static/vault",
			"static/wiki",
		]);

		const vault = routes.find((r) => r.id === "static/vault");
		expect(vault).toMatchObject({ source: "Static", namespace: "static", group: "tools", healthPath: "/secure-health", healthMethod: "GET" });

		const printer = routes.find((r) => r.id === "static/printer");
		expect(printer).toMatchObject({ title: "printer", group: "static" });

		const nas = routes.find((r) => r.id === "static/nas");
		expect(nas).toMatchObject({ healthDisabled: true });
	});

	test("filters routes with the q and namespace parameters", async ({ request }) => {
		const byQuery = (await (await request.get("/api/routes?q=WIKI")).json()) as ApiRoute[];
		expect(byQuery.map((r) => r.id)).toEqual(["static/wiki"]);

		const otherNamespace = (await (await request.get("/api/routes?namespace=nope")).json()) as ApiRoute[];
		expect(otherNamespace).toEqual([]);
	});

	test("serves the app shell for unknown paths", async ({ request }) => {
		const res = await request.get("/some/deep/link");
		expect(res.status()).toBe(200);
		expect(await res.text()).toContain('<div id="root">');
	});

	test("streams a connected event on the events endpoint", async ({ page }) => {
		await page.goto("/");
		const firstEvent = await page.evaluate(
			() =>
				new Promise<string>((resolve, reject) => {
					const source = new EventSource("/api/events");
					const timer = setTimeout(() => {
						source.close();
						reject(new Error("no SSE event within 5s"));
					}, 5000);
					source.addEventListener("connected", () => {
						clearTimeout(timer);
						source.close();
						resolve("connected");
					});
				}),
		);
		expect(firstEvent).toBe("connected");
	});
});
