import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CommandPalette } from "./components/CommandPalette";
import { EmptyState } from "./components/EmptyState";
import { Inspector } from "./components/Inspector";
import { Overview } from "./components/Overview";
import { ServiceTable } from "./components/ServiceTable";
import { Sidebar, type View } from "./components/Sidebar";
import { Skeleton } from "./components/Skeleton";
import { Toaster, toast } from "./components/Toaster";
import { Toolbar } from "./components/Toolbar";
import { TopBar } from "./components/TopBar";
import { useFavorites } from "./hooks/useFavorites";
import { useKeyboardNav } from "./hooks/useKeyboardNav";
import { usePresence } from "./hooks/usePresence";
import { useRoutes } from "./hooks/useRoutes";
import { useTheme } from "./hooks/useTheme";
import type { Route } from "./types";
import { copyText } from "./utils/clipboard";
import { displayHost, GROUP_COLORS, groupName, groupRoutes, isIncident } from "./utils/health";

const VIEW_TITLES: Record<View, string> = { all: "All services", incidents: "Incidents", pinned: "Pinned" };

function App() {
	const { allRoutes, config, loading, connected, search, setSearch, namespace, setNamespace, healthFilter, setHealthFilter } = useRoutes();
	const { favorites, toggle, isFavorite } = useFavorites();
	const { dark, toggle: toggleTheme } = useTheme();

	const [view, setView] = useState<View>("all");
	const [group, setGroup] = useState("");
	const [selectedId, setSelectedId] = useState<string | null>(null);
	const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
	const [navOpen, setNavOpen] = useState(false);
	const [paletteOpen, setPaletteOpen] = useState(false);
	const searchRef = useRef<HTMLInputElement>(null);

	// ─── Derived data ───
	const routes = useMemo(() => allRoutes.filter((r) => r.url), [allRoutes]);
	const groups = useMemo(() => [...new Set(routes.map(groupName))].sort(), [routes]);
	const groupColor = useCallback((g: string) => GROUP_COLORS[Math.max(0, groups.indexOf(g)) % GROUP_COLORS.length], [groups]);

	// Scope = sidebar selection (view or group); the overview figures describe this scope
	const scope = useMemo(
		() =>
			routes.filter(
				(r) => (view !== "pinned" || favorites.has(r.id)) && (view !== "incidents" || isIncident(r)) && (!group || groupName(r) === group),
			),
		[routes, view, group, favorites],
	);

	const visible = useMemo(() => {
		const q = search.trim().toLowerCase();
		return scope.filter(
			(r) =>
				(!namespace || r.namespace === namespace) &&
				(!healthFilter || r.health === healthFilter) &&
				(!q || [r.title, r.name, r.url, r.namespace, r.description, r.group].some((f) => f?.toLowerCase().includes(q))),
		);
	}, [scope, namespace, healthFilter, search]);

	const grouped = useMemo(() => groupRoutes(visible), [visible]);
	const ordered = useMemo(() => grouped.flatMap(([g, rs]) => (collapsed.has(g) ? [] : rs)), [grouped, collapsed]);
	const selected = selectedId ? (routes.find((r) => r.id === selectedId) ?? null) : null;
	const filtering = !!(search || namespace || healthFilter);

	// ─── Actions ───
	const resetFilters = useCallback(() => {
		setSearch("");
		setNamespace("");
		setHealthFilter("");
	}, [setSearch, setNamespace, setHealthFilter]);

	const showView = useCallback(
		(v: View) => {
			setView(v);
			setGroup("");
			setHealthFilter("");
			setNavOpen(false);
		},
		[setHealthFilter],
	);

	const showGroup = useCallback(
		(g: string) => {
			setView("all");
			setGroup(g);
			setHealthFilter("");
			setNavOpen(false);
		},
		[setHealthFilter],
	);

	const copyRoute = useCallback(async (r: Route) => {
		toast((await copyText(r.url)) ? `Copied ${displayHost(r.url)}` : "Couldn't copy the URL");
	}, []);

	const togglePin = useCallback(
		(r: Route) => {
			toast(isFavorite(r.id) ? `Unpinned ${r.title}` : `Pinned ${r.title}`);
			toggle(r.id);
		},
		[isFavorite, toggle],
	);

	const openRoute = useCallback((r: Route) => {
		window.open(r.url, "_blank", "noopener,noreferrer");
	}, []);

	const toggleGroup = useCallback((g: string) => {
		setCollapsed((prev) => {
			const next = new Set(prev);
			if (next.has(g)) next.delete(g);
			else next.add(g);
			return next;
		});
	}, []);

	// Jump to a service from anywhere (palette, incidents): make sure it is visible, then select it
	const inspect = useCallback(
		(id: string) => {
			const r = routes.find((x) => x.id === id);
			if (r && !visible.some((x) => x.id === id)) {
				setView("all");
				setGroup("");
				resetFilters();
			}
			if (r) {
				setCollapsed((prev) => {
					if (!prev.has(groupName(r))) return prev;
					const next = new Set(prev);
					next.delete(groupName(r));
					return next;
				});
			}
			setSelectedId(id);
		},
		[routes, visible, resetFilters],
	);

	const step = (delta: number) => {
		if (!ordered.length) return;
		const i = selected ? ordered.findIndex((r) => r.id === selected.id) : -1;
		setSelectedId(ordered[(i < 0 ? 0 : i + delta + ordered.length) % ordered.length].id);
	};

	useKeyboardNav({
		routes: ordered,
		selectedId,
		disabled: paletteOpen,
		searchInputRef: searchRef,
		onSelect: setSelectedId,
		onOpen: openRoute,
		onCopy: copyRoute,
		onTogglePin: togglePin,
	});

	// ⌘K / Ctrl+K toggles the command menu
	useEffect(() => {
		const onKeyDown = (e: KeyboardEvent) => {
			if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
				e.preventDefault();
				setPaletteOpen((o) => !o);
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, []);

	const title = group || VIEW_TITLES[view];

	// Panels stay mounted briefly after closing so they can animate out
	const inspector = usePresence(selected, 180);
	const palette = usePresence(paletteOpen ? true : null, 140);
	const shownInspector = inspector.item;
	const shownPosition = shownInspector ? ordered.findIndex((r) => r.id === shownInspector.id) + 1 : 0;

	// The page-load sequence plays once, when the first data arrives
	const [intro, setIntro] = useState(true);
	useEffect(() => {
		if (loading) return;
		const t = setTimeout(() => setIntro(false), 1600);
		return () => clearTimeout(t);
	}, [loading]);

	return (
		<div className="rb-app">
			<Sidebar
				title={config.title}
				routes={routes}
				groups={groups}
				groupColor={groupColor}
				pinnedCount={routes.filter((r) => favorites.has(r.id)).length}
				view={view}
				group={group}
				connected={connected}
				dark={dark}
				open={navOpen}
				onView={showView}
				onGroup={showGroup}
				onOpenPalette={() => setPaletteOpen(true)}
				onToggleTheme={toggleTheme}
				onClose={() => setNavOpen(false)}
			/>

			<main className="rb-main">
				<TopBar crumb={title} search={search} onSearch={setSearch} searchRef={searchRef} onMenu={() => setNavOpen(true)} />
				<div className="rb-body">
					<div className={`rb-content${intro && !loading ? " is-intro" : ""}`}>
						{loading ? (
							<Skeleton />
						) : routes.length === 0 ? (
							<EmptyState kind="none" onReset={resetFilters} />
						) : (
							<>
								<Overview
									title={title}
									routes={scope}
									showIncidents={view !== "incidents"}
									onInspect={inspect}
									onShowAllIncidents={() => showView("incidents")}
									intro={intro}
								/>
								<Toolbar
									routes={scope}
									status={healthFilter}
									onStatus={setHealthFilter}
									namespaces={config.namespaces.length ? config.namespaces : [...new Set(routes.map((r) => r.namespace))].sort()}
									namespace={namespace}
									onNamespace={setNamespace}
									filtering={filtering}
									onReset={resetFilters}
									shown={visible.length}
									total={scope.length}
								/>
								{grouped.length > 0 ? (
									<ServiceTable
										groups={grouped}
										collapsed={collapsed}
										groupColor={groupColor}
										selectedId={selectedId}
										isFavorite={isFavorite}
										onToggleGroup={toggleGroup}
										onSelect={setSelectedId}
										onTogglePin={togglePin}
										onCopy={copyRoute}
										intro={intro}
									/>
								) : (
									<EmptyState kind={filtering || view === "all" ? "filtered" : view} onReset={resetFilters} />
								)}
							</>
						)}
					</div>

					{shownInspector && (
						<Inspector
							route={shownInspector}
							closing={inspector.closing}
							position={shownPosition}
							total={ordered.length}
							groupColor={groupColor}
							pinned={isFavorite(shownInspector.id)}
							onPrev={() => step(-1)}
							onNext={() => step(1)}
							onClose={() => setSelectedId(null)}
							onTogglePin={togglePin}
							onCopy={copyRoute}
						/>
					)}
				</div>
			</main>

			{palette.item && (
				<CommandPalette
					closing={palette.closing}
					routes={routes}
					dark={dark}
					onSelectRoute={inspect}
					onShowIncidents={() => showView("incidents")}
					onShowPinned={() => showView("pinned")}
					onClearFilters={() => {
						resetFilters();
						showView("all");
					}}
					onToggleTheme={toggleTheme}
					onClose={() => setPaletteOpen(false)}
				/>
			)}

			<Toaster />
		</div>
	);
}

export default App;
