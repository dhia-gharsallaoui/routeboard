import { expect, type Locator, type Page } from "@playwright/test";
import { HEALTH_WAIT_MS } from "./env";

export type Health = "Healthy" | "Degraded" | "Unhealthy" | "Unknown";

// Page object for the dashboard. The UI has no test ids, so locators lean on
// what a user sees: headings, titles (tooltips) and placeholder text.
export class Dashboard {
	constructor(readonly page: Page) {}

	async open(): Promise<void> {
		await this.page.goto("/");
		await expect(this.page.locator("main h3").first()).toBeVisible();
	}

	get heading(): Locator {
		return this.page.locator("header h1");
	}

	/** Asserts the exact "N routes" counter in the header ("1 route" for one). */
	async expectRouteCount(count: number): Promise<void> {
		const label = count === 1 ? "1 route" : `${count} routes`;
		await expect(this.page.locator("header").getByText(label, { exact: true })).toBeVisible();
	}

	get liveIndicator(): Locator {
		return this.page.locator('header [title^="Connected"]');
	}

	get search(): Locator {
		return this.page.getByPlaceholder("Search routes...").first();
	}

	get groupNames(): Locator {
		return this.page.locator("main section h2");
	}

	get cardTitles(): Locator {
		return this.page.locator("main h3");
	}

	group(name: string): Locator {
		return this.page.locator("main section", { has: this.page.getByRole("heading", { level: 2, name, exact: true }) });
	}

	/** A route card in its own group, ignoring the copy shown under "Pinned". */
	card(title: string): Locator {
		return this.page
			.locator("main section", { hasNot: this.page.getByRole("heading", { level: 2, name: "Pinned", exact: true }) })
			.locator("button", { has: this.page.getByRole("heading", { level: 3, name: title, exact: true }) });
	}

	pinnedCard(title: string): Locator {
		return this.group("Pinned").locator("button", { has: this.page.getByRole("heading", { level: 3, name: title, exact: true }) });
	}

	healthDot(title: string, health: Health): Locator {
		return this.card(title).locator(`[title^="${health}"]`);
	}

	async expectHealth(title: string, health: Health): Promise<void> {
		await expect(this.healthDot(title, health), `${title} should be ${health}`).toBeVisible({ timeout: HEALTH_WAIT_MS });
	}

	healthFilter(health: "healthy" | "degraded" | "unhealthy"): Locator {
		return this.page.locator(`header button[title="Show ${health} only"]`);
	}

	get panel(): DetailPanel {
		return new DetailPanel(this.page);
	}

	async openDetails(title: string): Promise<DetailPanel> {
		await this.card(title).click();
		await expect(this.panel.title).toHaveText(title);
		return this.panel;
	}
}

export class DetailPanel {
	readonly root: Locator;

	constructor(readonly page: Page) {
		this.root = page.locator("div.fixed.right-0");
	}

	get title(): Locator {
		return this.root.locator("h2").first();
	}

	/** The value cell of a metadata row such as "Source" or "Hosts". */
	meta(label: string): Locator {
		return this.root.locator("div.flex.items-baseline", { has: this.page.getByText(label, { exact: true }) }).locator("> :nth-child(2)");
	}

	get healthText(): Locator {
		return this.root.locator("span.capitalize");
	}

	get pinButton(): Locator {
		return this.root.getByRole("button", { name: /^(Pin|Pinned)$/ });
	}

	get openLink(): Locator {
		return this.root.getByRole("link", { name: "Open" });
	}
}
