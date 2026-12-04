<p align="center">
  <img src="docs/logo.svg" width="76" height="76" alt="">
</p>

<h1 align="center">RouteBoard</h1>

<p align="center">
  <b>Every service in your cluster, on one live page.</b><br>
  RouteBoard discovers your Ingress and HTTPRoute resources, checks the health of each service<br>
  and keeps a real-time portal up to date. Install it with Helm; there is nothing to configure.
</p>

<p align="center">
  <a href="https://github.com/dhia-gharsallaoui/routeboard/actions/workflows/go.yml"><img src="https://github.com/dhia-gharsallaoui/routeboard/actions/workflows/go.yml/badge.svg" alt="Go build"></a>
  <a href="https://github.com/dhia-gharsallaoui/routeboard/actions/workflows/web.yml"><img src="https://github.com/dhia-gharsallaoui/routeboard/actions/workflows/web.yml/badge.svg" alt="Web build"></a>
  <a href="https://github.com/dhia-gharsallaoui/routeboard/releases"><img src="https://img.shields.io/github/v/release/dhia-gharsallaoui/routeboard?color=5b5bd6" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/dhia-gharsallaoui/routeboard?color=5b5bd6" alt="MIT license"></a>
</p>

<p align="center">
  <img src="docs/screenshots/demo.gif" width="100%" alt="RouteBoard in action: the dashboard loads, a service goes down and shows up as an incident, the list is filtered to services that are down, the command menu jumps to a service, and the theme switches to light">
</p>

## Why?

I run a homelab Kubernetes cluster with dozens of services — Grafana, Vaultwarden, Immich, Memos, Nextcloud, and more. Every time I added a new service, I had to manually update a static landing page. I wanted something that:

- **Just works** — deploy it and it discovers everything automatically
- **Stays current** — when I add or remove a service, the dashboard updates in real-time
- **Shows health** — at a glance, I can see which services are up, degraded, or down
- **Looks good** — not another ugly admin panel, but something I'd actually want as my browser homepage
- **Supports Gateway API** — most alternatives only support Ingress, but I've moved to HTTPRoute

Existing tools didn't fit: [Backstage](https://backstage.io/) is too heavy, [Homer](https://github.com/bastienwirtz/homer) is static, [Hajimari](https://github.com/toboshii/hajimari) and [Forecastle](https://github.com/stakater/Forecastle) only support Ingress and have no health monitoring. RouteBoard fills the gap.

## Features

- **Auto-discovery** — watches Kubernetes Ingress and HTTPRoute resources in real-time via informers
- **Zero config** — deploy with Helm and it works immediately, no configuration required
- **Health monitoring** — pings each service periodically, shows green/yellow/red status badges
- **Brand icons** — automatically fetches real SVG brand icons from [Simple Icons](https://simpleicons.org/) for 65+ services
- **Annotation-driven** — customize titles, descriptions, groups, and icons via Kubernetes annotations
- **Real-time updates** — Server-Sent Events push changes to the browser instantly
- **Gateway API first-class** — supports both `networking.k8s.io/v1 Ingress` and `gateway.networking.k8s.io/v1 HTTPRoute`
- **Dark & light mode** — with localStorage persistence
- **Service console** — services grouped by team or area, with the last 30 health checks, response-time trends and a detail panel for each one
- **Incidents at a glance** — overall availability, what is down or degraded right now, and a jump straight to it
- **Keyboard first** — `⌘K` command menu, `j`/`k` to move, `o` to open, `c` to copy the URL, `f` to pin, `/` to filter
- **Search & filter** — by name, host, namespace, group or health status; pin the services you use most
- **Click-to-copy URLs** — one click to copy any service URL to clipboard
- **Lightweight** — single Go binary (~69MB with embedded frontend), <30MB memory usage

## Screenshots

| Dark | Light |
|---|---|
| ![The dashboard in dark mode, with a service's details open](docs/screenshots/hero-dark.png) | ![The dashboard in light mode](docs/screenshots/hero-light.png) |

| Service details | Command menu |
|---|---|
| ![Details of a service that is down: availability, the last 30 checks and response times](docs/screenshots/details.png) | ![The command menu, opened with Cmd+K](docs/screenshots/command-menu.png) |

<p align="center">
  <img src="docs/screenshots/mobile.png" width="560" alt="RouteBoard on a phone: the service list and a service's details">
</p>

## Quick Start

### Helm (recommended)

```bash
helm install routeboard oci://ghcr.io/dhia-gharsallaoui/helm/routeboard \
  -n routeboard --create-namespace
```

Then port-forward and open in your browser:

```bash
kubectl port-forward -n routeboard svc/routeboard 8080:80
open http://localhost:8080
```

### From source

```bash
helm install routeboard deploy/helm/routeboard \
  -n routeboard --create-namespace
```

### Local Development

```bash
# Backend (requires KUBECONFIG)
make run

# Frontend (separate terminal)
make web-dev
```

### Docker

```bash
docker run -v ~/.kube/config:/home/nonroot/.kube/config:ro \
  ghcr.io/dhia-gharsallaoui/routeboard:latest
```

## Configuration

All configuration is via environment variables. Everything has sensible defaults — zero config is valid.

| Variable | Default | Description |
|---|---|---|
| `ROUTEBOARD_PORT` | `8080` | HTTP server port |
| `ROUTEBOARD_TITLE` | `RouteBoard` | Dashboard title |
| `ROUTEBOARD_WATCH_INGRESS` | `true` | Watch Ingress resources |
| `ROUTEBOARD_WATCH_HTTPROUTE` | `true` | Watch HTTPRoute resources |
| `ROUTEBOARD_NAMESPACE_DENYLIST` | `kube-system,kube-public,kube-node-lease` | Namespaces to exclude |
| `ROUTEBOARD_NAMESPACE_ALLOWLIST` | *(all)* | Only watch these namespaces |
| `ROUTEBOARD_HEALTH_ENABLED` | `true` | Enable health checks |
| `ROUTEBOARD_HEALTH_INTERVAL` | `30s` | Health check interval |
| `ROUTEBOARD_HEALTH_TIMEOUT` | `5s` | Health check timeout |
| `ROUTEBOARD_LOG_LEVEL` | `info` | Log level (debug/info/warn/error) |
| `ROUTEBOARD_LOG_FORMAT` | `text` | Log format (text/json) |
| `ROUTEBOARD_STATIC_ROUTES` | `""` | Path to a YAML file of static routes served alongside (or instead of) discovered ones |
| `ROUTEBOARD_KUBE_ENABLED` | `true` | Set `false` to run without Kubernetes (static routes only) |

## Annotations

Annotate your Ingress or HTTPRoute resources to customize how they appear on the dashboard. All annotations are optional — routes are discovered automatically by default.

```yaml
metadata:
  annotations:
    routeboard.io/title: "Grafana"              # Display name (default: titleized resource name)
    routeboard.io/description: "Monitoring"      # Short description
    routeboard.io/icon: "📊"                     # Override auto-detected icon
    routeboard.io/group: "Monitoring"            # Custom group (default: namespace)
    routeboard.io/order: "10"                    # Sort order within group
    routeboard.io/hidden: "true"                 # Hide from dashboard
    routeboard.io/url: "https://custom.url"      # Override computed URL
    routeboard.io/health: "false"                # Exclude from health checks (route stays listed)
    routeboard.io/health-path: "/health"         # Path probed by the health check, relative to the host root: it replaces the route path and query (default: the route URL as-is)
    routeboard.io/health-method: "GET"           # Method used by the health check: HEAD, GET or OPTIONS (default: HEAD)
```

## Static routes (no Kubernetes required)

RouteBoard can serve endpoints that don't live in a cluster — bare VMs,
appliances, homelab boxes. Point `ROUTEBOARD_STATIC_ROUTES` at a YAML file:

```yaml
routes:
  - name: grafana                  # required, unique
    url: http://192.168.10.30:3000 # required
    title: Grafana                 # optional (default: name)
    description: Metrics           # optional
    group: monitoring              # optional (default: "static")
    icon: si:grafana               # optional
    order: 1                       # optional
    health: true                   # optional, default true
    healthPath: /api/health        # optional, replaces the url path and query (default: the url as-is)
    healthMethod: GET              # optional: HEAD, GET or OPTIONS (default: HEAD)
```

Set `ROUTEBOARD_KUBE_ENABLED=false` to run fully standalone. The file is
read once at startup; restart the service after editing it.

## Architecture

```
Kubernetes API ──> Informers ──> Route Store ──> SSE Broker ──> React SPA
                   (Ingress)     (in-memory)     (push)        (real-time)
                   (HTTPRoute)       │
                                     └──> Health Checker (periodic HTTP requests)
```

- **Backend**: Go with `client-go` informers — native Kubernetes integration, no polling
- **Frontend**: React 19 + Vite + Tailwind CSS v4 — embedded in the Go binary
- **Real-time**: Server-Sent Events — no WebSocket complexity, one-directional push
- **No database**: In-memory store populated by informer cache, stateless

## RBAC

RouteBoard needs read-only access to Ingress and HTTPRoute resources. The Helm chart creates a ClusterRole with minimal permissions:

```yaml
rules:
  - apiGroups: ["networking.k8s.io"]
    resources: ["ingresses"]
    verbs: ["get", "list", "watch"]
  - apiGroups: ["gateway.networking.k8s.io"]
    resources: ["httproutes"]
    verbs: ["get", "list", "watch"]
```

## Tech Stack

| Component | Technology |
|---|---|
| Backend | Go 1.26, client-go, gateway-api |
| Frontend | React 19, Vite, Tailwind CSS v4 |
| Icons | [Lucide](https://lucide.dev/) + [Simple Icons](https://simpleicons.org/) CDN |
| Package manager | [Bun](https://bun.sh/) |
| Linter | [Biome](https://biomejs.dev/) (frontend), golangci-lint (backend) |
| Deployment | Helm, Docker (distroless) |

## API

RouteBoard exposes a JSON API alongside the dashboard:

| Endpoint | Description |
|---|---|
| `GET /api/routes` | All discovered routes (supports `?namespace=X&q=search`) |
| `GET /api/config` | Dashboard config (title, namespaces) |
| `GET /api/events` | SSE stream (route changes + health updates) |
| `GET /health` | Liveness probe |

## Development

```bash
make dev
```

Starts everything needed to work on the UI, with no cluster: a fake upstream, the backend in standalone mode serving the 44 sample routes in [dev/routes.yml](dev/routes.yml) (several groups, mixed health states and response times), and the Vite dev server with hot reload. Open the URL Vite prints (http://localhost:5173 by default) and edit files under `web/src`. Ctrl-C stops all of it.

Use `DEV_API_PORT=9090 make dev` if port 8080 is taken, or `DEV_ROUTES=my-routes.yml make dev` to serve your own routes file.

## Testing

```bash
make test       # Go unit tests
make e2e        # browser tests against the real binary, no cluster needed (~30s)
make e2e-kube   # browser tests against the Helm chart in a throwaway kind cluster
```

The end-to-end tests run locally and are not part of CI. See [e2e/README.md](e2e/README.md).

## Contributors

Thanks to everyone who has contributed to RouteBoard:

<a href="https://github.com/priiiiit"><img src="https://github.com/priiiiit.png?size=96" width="48" height="48" alt="priiiiit" title="priiiiit"></a>
<a href="https://github.com/baptiste-dauphin"><img src="https://github.com/baptiste-dauphin.png?size=96" width="48" height="48" alt="baptiste-dauphin" title="baptiste-dauphin"></a>
<a href="https://github.com/ghoudmon"><img src="https://github.com/ghoudmon.png?size=96" width="48" height="48" alt="ghoudmon" title="ghoudmon"></a>

- [@priiiiit](https://github.com/priiiiit) — health check settings in the Helm chart ([#10](https://github.com/dhia-gharsallaoui/routeboard/pull/10))
- [@baptiste-dauphin](https://github.com/baptiste-dauphin) — all hosts shown in the detail panel for multi-host Ingresses ([#17](https://github.com/dhia-gharsallaoui/routeboard/pull/17))
- [@ghoudmon](https://github.com/ghoudmon) — custom health check path and method ([#21](https://github.com/dhia-gharsallaoui/routeboard/pull/21))

Contributions are welcome: open an issue or a pull request. The full list is on the [contributors page](https://github.com/dhia-gharsallaoui/routeboard/graphs/contributors).

## License

MIT
