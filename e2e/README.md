# End-to-end tests

Playwright tests that drive the real RouteBoard UI in a browser. They are meant
to be run locally before merging; they are not part of CI.

| Tier | Command | What runs | Needs | Time |
|------|---------|-----------|-------|------|
| Standalone | `make e2e` | The real binary with the embedded UI, in static-routes mode, against a fake upstream | Go, Bun | ~30s |
| Kubernetes | `make e2e-kube` | The Docker image, installed with the Helm chart into a throwaway [kind](https://kind.sigs.k8s.io/) cluster | Docker, kind, kubectl, helm, Bun | a few minutes |

Both commands install the Playwright dependencies and Chromium on first use.

## Standalone tier

`make e2e` builds `bin/routeboard`, then Playwright starts two processes:

- `fixtures/upstream.mjs`, one small HTTP server that plays every monitored
  service (healthy, behind auth, down, switchable at runtime).
- `bin/routeboard` on port 18180, reading `fixtures/static-routes.yml`.

It covers the dashboard, grouping and ordering, health checks (including
`healthPath` / `healthMethod`), live updates over SSE, search and filters, the
detail panel, favorites, theme, keyboard shortcuts, the command palette and the
HTTP API.

## Kubernetes tier

`make e2e-kube` runs `scripts/kube.sh`, which:

1. creates a kind cluster named `routeboard-e2e`,
2. builds the Docker image and loads it into the cluster,
3. installs the Gateway API CRDs and the Helm chart from `deploy/helm/routeboard`,
4. applies the Ingress, Gateway and HTTPRoute fixtures in `fixtures/kube/`,
5. port-forwards the Service to port 18280 and runs Playwright,
6. deletes the cluster it created.

It covers what the standalone tier cannot: the image, the chart and its RBAC,
Ingress and HTTPRoute discovery, Gateway listener lookup, annotations, the
namespace denylist, in-cluster health checks, and live changes made with
`kubectl` while the page is open.

The cluster uses its own kubeconfig at `e2e/.kube/config`. Your default
kubeconfig and current context are not touched.

Step 3 downloads the Gateway API CRDs from GitHub. To run offline, point
`GATEWAY_API_CRDS` at a local copy of `standard-install.yaml`.

## Useful variations

```bash
# Keep the cluster between runs (much faster reruns). A cluster that already
# exists is reused and left in place, so delete it yourself when done.
E2E_KEEP_CLUSTER=1 make e2e-kube
make e2e-kube
kind delete cluster --name routeboard-e2e

# Run one file or one test (after `make build` for the standalone tier)
cd e2e
E2E_TARGET=standalone bunx playwright test tests/standalone/health.spec.ts
E2E_TARGET=standalone bunx playwright test -g "command palette"

# Watch the browser, or step through with the inspector
E2E_TARGET=standalone bunx playwright test --headed
E2E_TARGET=standalone bunx playwright test --debug

# Open the HTML report of the last run (traces and screenshots of failures)
make e2e-report
```

## Layout

```text
e2e/
├── fixtures/
│   ├── upstream.mjs        fake upstream services (standalone)
│   ├── static-routes.yml   routes served in standalone mode
│   └── kube/               Ingress, Gateway and HTTPRoute manifests
├── scripts/kube.sh         cluster lifecycle for the Kubernetes tier
├── support/                page object and helpers shared by the specs
└── tests/
    ├── standalone/
    └── kube/
```

## Writing tests

- Use the `Dashboard` page object in `support/dashboard.ts`. The UI has no test
  ids, so it locates elements by what a user sees: headings, tooltips, labels.
- Health results arrive asynchronously. Assert them with
  `dashboard.expectHealth(...)`, which polls, and never with a fixed sleep.
- Tests share one running RouteBoard and run one at a time. A test that changes
  shared state (the fake upstream's status, cluster resources) must restore it.
