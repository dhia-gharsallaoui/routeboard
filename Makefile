.PHONY: build run test lint clean dev web-dev web-build docker-build helm-lint helm-template e2e e2e-kube e2e-deps e2e-report

BINARY  := routeboard
VERSION ?= $(shell git describe --tags --always --dirty 2>/dev/null || echo "dev")
LDFLAGS := -X main.version=$(VERSION)
GOFLAGS := -trimpath -ldflags "$(LDFLAGS)"

## Build Go binary with embedded frontend
build: web-build embed
	go build $(GOFLAGS) -o bin/$(BINARY) ./cmd/routeboard

## Copy web dist into embed location
embed:
	rm -rf internal/server/dist
	cp -r web/dist internal/server/dist

## Run Go server locally (without embedded frontend — use web-dev proxy)
run:
	go run ./cmd/routeboard

## Run tests
test:
	go test ./... -race -cover -count=1

## Lint
lint:
	golangci-lint run ./...

## Build React frontend
web-build:
	cd web && bun install && bun run build

## Dev: run React dev server (proxies /api to Go backend on :8080)
web-dev:
	cd web && bun run dev

## Docker
docker-build:
	docker build -t $(BINARY):$(VERSION) .

## Helm
helm-lint:
	helm lint deploy/helm/routeboard

helm-template:
	helm template routeboard deploy/helm/routeboard

## End-to-end tests (local only, not run in CI). See e2e/README.md
e2e-deps:
	cd e2e && bun install && bunx playwright install chromium

## E2E: real binary + embedded UI + fake upstreams, no cluster needed
e2e: build e2e-deps
	cd e2e && E2E_TARGET=standalone bunx playwright test

## E2E: Docker image + Helm chart in a throwaway kind cluster (needs docker, kind, kubectl, helm)
e2e-kube: e2e-deps
	./e2e/scripts/kube.sh

e2e-report:
	cd e2e && bunx playwright show-report

## Clean
clean:
	rm -rf bin/ web/dist/ web/node_modules/ internal/server/dist/ e2e/node_modules/ e2e/test-results/ e2e/playwright-report/

## Dev: backend with ~40 sample routes + UI with hot reload, no cluster needed.
## Open the Vite URL it prints; Ctrl-C stops everything. See scripts/dev.sh
dev:
	./scripts/dev.sh
