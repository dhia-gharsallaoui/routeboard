import { expect, type Locator, type Page } from "@playwright/test";
import { HEALTH_WAIT_MS } from "./env";

/** Status as the UI words it: in the status pill, the filters and the details panel. */
export type Status = "Operational" | "Degraded" | "Down" | "Not monitored" | "Pending";

/** The status filter buttons above the list. */
export type StatusFilter = "All" | "Operational" | "Degraded" | "Down";

function escapeRegExp(text: string): string {
	return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Page object for the dashboard. The UI has no test ids, so locators lean on
// what a user or a screen reader sees (roles, accessible names, visible text)
// and fall back to the rb-* component classes where there is no role.
export class Dashboard {
	constructor(readonly page: Page) {}

	async open(): Promise<void> {
		await this.page.goto("/");
		await expect(this.rows.first()).toBeVisible();
	}

	/** The sidebar: board title, views, groups, connection and theme. */
	get sidebar(): Locator {
		return this.page.getByRole("complementary", { name: "Navigation" });
	}

	/** The board title from ROUTEBOARD_TITLE, at the top of the sidebar. */
	get heading(): Locator {
		return this.sidebar.locator(".rb-ws b");
	}

	/** The title of the current view ("All services", "Incidents", "Pinned" or a group). */
	get viewTitle(): Locator {
		return this.page.getByRole("heading", { level: 1 });
	}

	/** Asserts the "N of M services" counter: N rows shown after filters. */
	async expectServiceCount(count: number): Promise<void> {
		await expect(this.page.locator(".rb-count")).toHaveText(new RegExp(`^${count} of \\d+ services?$`));
	}

	get liveIndicator(): Locator {
		return this.sidebar.getByText("Live updates on", { exact: true });
	}

	get search(): Locator {
		return this.page.getByRole("searchbox", { name: "Filter services" });
	}

	get namespaceFilter(): Locator {
		return this.page.getByRole("combobox", { name: "Namespace" });
	}

	/** A view or group entry in the sidebar, e.g. "Pinned" or "monitoring". */
	nav(name: string): Locator {
		return this.sidebar.getByRole("button", { name: new RegExp(`^${escapeRegExp(name)}\\b`) });
	}

	/** The count next to a sidebar entry. */
	navCount(name: string): Locator {
		return this.nav(name).locator(".rb-nav-count");
	}

	get groupNames(): Locator {
		return this.page.locator(".rb-list .rb-group-name");
	}

	get rows(): Locator {
		return this.page.locator(".rb-list .rb-tr");
	}

	/** Service names of every visible row, in list order. */
	get serviceNames(): Locator {
		return this.rows.locator(".rb-svc b");
	}

	group(name: string): Locator {
		return this.page.locator(".rb-list").getByRole("region", { name, exact: true });
	}

	/** Collapses or expands a group. */
	groupToggle(name: string): Locator {
		return this.group(name).locator("button.rb-group");
	}

	/** The row of a service, by its exact name. */
	row(title: string): Locator {
		return this.rows.filter({ has: this.page.locator(".rb-svc b").getByText(title, { exact: true }) });
	}

	/** The status pill in a service's row. */
	status(title: string): Locator {
		return this.row(title).locator(".rb-pill");
	}

	async expectHealth(title: string, status: Status): Promise<void> {
		await expect(this.status(title), `${title} should be ${status}`).toHaveText(status, { timeout: HEALTH_WAIT_MS });
	}

	statusFilter(status: StatusFilter): Locator {
		return this.page.getByRole("group", { name: "Filter by status" }).getByRole("button", { name: new RegExp(`^${status}\\b`) });
	}

	/** The number of services shown on a status filter button. */
	statusCount(status: StatusFilter): Locator {
		return this.statusFilter(status).locator(".rb-seg-count");
	}

	/** The message shown while the list is empty. */
	get emptyState(): Locator {
		return this.page.locator(".rb-empty").getByRole("heading", { level: 2 });
	}

	get toast(): Locator {
		return this.page.getByRole("status");
	}

	get palette(): Locator {
		return this.page.getByRole("combobox", { name: "Search services and actions" });
	}

	get panel(): DetailPanel {
		return new DetailPanel(this.page);
	}

	/** Selects a service in the list, which opens its details panel. */
	async openDetails(title: string): Promise<DetailPanel> {
		await this.row(title)
			.getByRole("button", { name: new RegExp(`^${escapeRegExp(title)},`) })
			.click();
		await expect(this.panel.title).toHaveText(title);
		return this.panel;
	}
}

export class DetailPanel {
	readonly root: Locator;

	constructor(readonly page: Page) {
		this.root = page.getByRole("complementary", { name: / details$/ });
	}

	get title(): Locator {
		return this.root.getByRole("heading", { level: 2 });
	}

	/** "3 of 7": where the service sits in the list as filtered. */
	get position(): Locator {
		return this.root.locator(".rb-insp-pos");
	}

	/** The value of a property such as "Source", "Backend" or "Hosts". */
	meta(label: string): Locator {
		return this.root
			.locator("dl.rb-props > dt")
			.filter({ hasText: new RegExp(`^${escapeRegExp(label)}$`) })
			.locator("xpath=following-sibling::dd[1]");
	}

	get status(): Locator {
		return this.root.locator(".rb-insp-status .rb-pill");
	}

	/** Share of passed checks, e.g. 96.7, read from the Availability figure. */
	async uptime(): Promise<number> {
		const text = (await this.root.locator(".rb-big").textContent()) ?? "";
		const match = /^([\d.]+)%/.exec(text.trim());
		if (!match) throw new Error(`no uptime figure in "${text}"`);
		return Number.parseFloat(match[1]);
	}

	/** Pin toggle; aria-pressed tells whether the service is pinned. */
	get pinButton(): Locator {
		return this.root.getByRole("button", { name: /^(Pin|Unpin)$/ });
	}

	get copyButton(): Locator {
		return this.root.getByRole("button", { name: "Copy URL", exact: true });
	}

	get openLink(): Locator {
		return this.root.getByRole("link", { name: "Open", exact: true });
	}

	get closeButton(): Locator {
		return this.root.getByRole("button", { name: "Close (Esc)" });
	}

	get nextButton(): Locator {
		return this.root.getByRole("button", { name: "Next service (j)" });
	}

	get previousButton(): Locator {
		return this.root.getByRole("button", { name: "Previous service (k)" });
	}
}
