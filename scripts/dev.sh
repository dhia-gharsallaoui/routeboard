#!/usr/bin/env bash
# Full local dev environment, no Kubernetes needed:
#
#   fake upstream   sample services with mixed health and response times
#   backend         RouteBoard in standalone mode, serving dev/routes.yml
#   Vite            the UI with hot reload, proxying /api to the backend
#
# Open the Vite URL it prints (http://localhost:5173 by default), edit files
# under web/src and the page updates. Ctrl-C stops all three processes.
#
#   DEV_API_PORT=9090 ./scripts/dev.sh        # backend port (default 8080)
#   DEV_ROUTES=path/to/routes.yml ./scripts/dev.sh   # use your own routes file
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
API_PORT="${DEV_API_PORT:-8080}"
# Must match the port used in dev/routes.yml.
UPSTREAM_PORT=18191
ROUTES_FILE="${DEV_ROUTES:-$ROOT/dev/routes.yml}"
PIDS=()

log() { printf '\n==> %s\n' "$*"; }

require() {
	for tool in "$@"; do
		if ! command -v "$tool" >/dev/null 2>&1; then
			echo "make dev needs '$tool' on PATH (required: $*)" >&2
			exit 1
		fi
	done
}

port_in_use() {
	(exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null
}

# Called with an explicit status for Ctrl-C / SIGTERM (a normal way to stop,
# so exit 0), and with the failing status otherwise.
cleanup() {
	local status=${1:-$?}
	trap - EXIT INT TERM
	for pid in "${PIDS[@]}"; do
		# Each process runs in its own process group (set -m below), so this
		# also stops children such as the binary started by `go run`.
		kill -TERM -- "-$pid" 2>/dev/null || true
	done
	wait 2>/dev/null || true
	exit "$status"
}

# Runs a command from a directory in the background, prefixing every line of
# its output with a name.
run() {
	local name=$1 dir=$2
	shift 2
	(cd "$dir" && exec "$@") > >(sed -u "s/^/[$name] /") 2>&1 &
	PIDS+=("$!")
}

require go bun node
if [[ ! -f "$ROUTES_FILE" ]]; then
	echo "routes file not found: $ROUTES_FILE" >&2
	exit 1
fi
for port in "$API_PORT" "$UPSTREAM_PORT"; do
	if port_in_use "$port"; then
		echo "port $port is already in use. Stop what is using it, or pick another backend port with DEV_API_PORT." >&2
		exit 1
	fi
done

# go:embed needs the directory to exist; the UI itself is served by Vite.
mkdir -p "$ROOT/internal/server/dist"
[[ -n "$(ls -A "$ROOT/internal/server/dist")" ]] || touch "$ROOT/internal/server/dist/.gitkeep"

if [[ ! -d "$ROOT/web/node_modules" ]]; then
	log "Installing web dependencies"
	(cd "$ROOT/web" && bun install)
fi

set -m
trap cleanup EXIT
trap 'cleanup 0' INT TERM

log "Starting fake upstream, backend (:$API_PORT) and Vite"
run upstream "$ROOT" env UPSTREAM_PORT="$UPSTREAM_PORT" node e2e/fixtures/upstream.mjs
run backend "$ROOT" env \
	ROUTEBOARD_PORT="$API_PORT" \
	ROUTEBOARD_ADDRESS=127.0.0.1 \
	ROUTEBOARD_KUBE_ENABLED=false \
	ROUTEBOARD_STATIC_ROUTES="$ROUTES_FILE" \
	ROUTEBOARD_TITLE="RouteBoard (dev)" \
	ROUTEBOARD_HEALTH_INTERVAL=5s \
	ROUTEBOARD_HEALTH_TIMEOUT=5s \
	go run ./cmd/routeboard
run web "$ROOT/web" env ROUTEBOARD_API_URL="http://127.0.0.1:$API_PORT" bun run dev

# Stop everything as soon as any one of the three exits.
wait -n || true
echo "a dev process exited; stopping the others" >&2
exit 1
