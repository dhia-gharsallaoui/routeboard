#!/usr/bin/env bash
# Kubernetes e2e tier: builds the Docker image, installs the Helm chart into a
# throwaway kind cluster, applies the fixtures and runs Playwright against it.
#
#   ./e2e/scripts/kube.sh                 # full run, cluster deleted afterwards
#   E2E_KEEP_CLUSTER=1 ./e2e/scripts/kube.sh   # keep the cluster for faster reruns
#
# A cluster that already exists when the script starts is reused and never
# deleted by it: only a cluster created by this run is removed on exit.
#   ./e2e/scripts/kube.sh -g "live"       # extra arguments go to `playwright test`
#
# The cluster gets its own kubeconfig (e2e/.kube/config); your default
# kubeconfig and current context are never touched.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
E2E="$ROOT/e2e"

CLUSTER="${E2E_CLUSTER_NAME:-routeboard-e2e}"
IMAGE_REPO="routeboard"
IMAGE_TAG="e2e"
NAMESPACE="routeboard"
LOCAL_PORT=18280
# Keep in sync with sigs.k8s.io/gateway-api in go.mod. Set GATEWAY_API_CRDS to
# a local file to run without network access.
GATEWAY_API_VERSION="v1.5.0"
GATEWAY_API_CRDS="${GATEWAY_API_CRDS:-https://github.com/kubernetes-sigs/gateway-api/releases/download/${GATEWAY_API_VERSION}/standard-install.yaml}"

export KUBECONFIG="$E2E/.kube/config"
PORT_FORWARD_PID=""
CLUSTER_CREATED=0
PORT_FORWARD_LOG="$E2E/test-results/port-forward.log"

log() { printf '\n==> %s\n' "$*"; }

require() {
	for tool in "$@"; do
		if ! command -v "$tool" >/dev/null 2>&1; then
			echo "e2e-kube needs '$tool' on PATH (required: $*)" >&2
			exit 1
		fi
	done
}

cleanup() {
	local status=$?
	if [[ -n "$PORT_FORWARD_PID" ]]; then
		kill "$PORT_FORWARD_PID" 2>/dev/null || true
	fi
	if [[ "$CLUSTER_CREATED" != "1" || "${E2E_KEEP_CLUSTER:-0}" == "1" ]]; then
		echo "Keeping cluster '$CLUSTER' (KUBECONFIG=$KUBECONFIG). Delete it with: kind delete cluster --name $CLUSTER"
	elif kind delete cluster --name "$CLUSTER" >/dev/null 2>&1; then
		rm -f "$KUBECONFIG"
	else
		echo "WARNING: could not delete cluster '$CLUSTER'. Remove it with: kind delete cluster --name $CLUSTER" >&2
	fi
	exit "$status"
}

dump_diagnostics() {
	echo "--- routeboard pods" >&2
	kubectl -n "$NAMESPACE" get pods -o wide >&2 || true
	echo "--- routeboard logs" >&2
	kubectl -n "$NAMESPACE" logs deploy/routeboard --tail=50 >&2 || true
}

wait_for_http() {
	local url=$1
	for _ in $(seq 1 60); do
		if curl -fs -o /dev/null "$url"; then
			return 0
		fi
		if ! kill -0 "$PORT_FORWARD_PID" 2>/dev/null; then
			echo "port-forward exited early:" >&2
			cat "$PORT_FORWARD_LOG" >&2 || true
			return 1
		fi
		sleep 0.5
	done
	echo "timed out waiting for $url" >&2
	return 1
}

require docker kind kubectl helm curl bun
mkdir -p "$(dirname "$KUBECONFIG")" "$(dirname "$PORT_FORWARD_LOG")"
trap cleanup EXIT

if kind get clusters 2>/dev/null | grep -qx "$CLUSTER"; then
	log "Reusing kind cluster '$CLUSTER'"
	kind export kubeconfig --name "$CLUSTER" --kubeconfig "$KUBECONFIG" >/dev/null
	if ! kubectl cluster-info --request-timeout=15s >/dev/null 2>&1; then
		echo "Cluster '$CLUSTER' exists but its API server is not reachable (stopped container?)." >&2
		echo "Delete it with 'kind delete cluster --name $CLUSTER' and run again." >&2
		exit 1
	fi
else
	log "Creating kind cluster '$CLUSTER'"
	kind create cluster --name "$CLUSTER" --kubeconfig "$KUBECONFIG" --wait 120s
	CLUSTER_CREATED=1
fi

log "Building image $IMAGE_REPO:$IMAGE_TAG"
docker build -t "$IMAGE_REPO:$IMAGE_TAG" "$ROOT"
kind load docker-image "$IMAGE_REPO:$IMAGE_TAG" --name "$CLUSTER"

log "Installing Gateway API CRDs ($GATEWAY_API_VERSION)"
kubectl apply --server-side -f "$GATEWAY_API_CRDS" >/dev/null
kubectl wait --for=condition=Established --timeout=60s \
	crd/gateways.gateway.networking.k8s.io crd/httproutes.gateway.networking.k8s.io >/dev/null

log "Installing the Helm chart"
if ! helm upgrade --install routeboard "$ROOT/deploy/helm/routeboard" \
	--namespace "$NAMESPACE" --create-namespace \
	--set image.repository="$IMAGE_REPO" \
	--set image.tag="$IMAGE_TAG" \
	--set image.pullPolicy=Never \
	--set config.title="E2E Kube Board" \
	--set config.healthInterval=3s \
	--set config.healthTimeout=2s \
	--wait --timeout 180s; then
	dump_diagnostics
	exit 1
fi
if [[ "$CLUSTER_CREATED" != "1" ]]; then
	# A reused cluster keeps the old pod when only the image content changed.
	# Delete it and wait until it is gone, so the port-forward below cannot
	# attach to a pod that is shutting down.
	kubectl -n "$NAMESPACE" delete pod -l app.kubernetes.io/instance=routeboard --wait=true >/dev/null
	if ! kubectl -n "$NAMESPACE" rollout status deploy/routeboard --timeout=180s; then
		dump_diagnostics
		exit 1
	fi
fi

log "Applying fixtures"
kubectl delete ingress -n apps -l routeboard-e2e=live --ignore-not-found >/dev/null 2>&1 || true
kubectl apply -f "$E2E/fixtures/kube" >/dev/null

log "Forwarding http://127.0.0.1:$LOCAL_PORT to the routeboard Service"
kubectl -n "$NAMESPACE" port-forward svc/routeboard "$LOCAL_PORT:80" >"$PORT_FORWARD_LOG" 2>&1 &
PORT_FORWARD_PID=$!
wait_for_http "http://127.0.0.1:$LOCAL_PORT/health"

log "Running Playwright"
cd "$E2E"
if ! E2E_TARGET=kube bunx playwright test "$@"; then
	dump_diagnostics
	exit 1
fi
