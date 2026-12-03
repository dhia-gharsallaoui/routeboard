import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

// Always the kind cluster's own kubeconfig, written by scripts/kube.sh. Never
// fall back to the ambient KUBECONFIG: these tests create and delete resources.
const E2E_DIR = path.resolve(import.meta.dirname, "..");
const KUBECONFIG = path.join(E2E_DIR, ".kube/config");
// execFileSync blocks the worker, so Playwright's own timeout cannot interrupt
// a hung kubectl; bound each call here instead.
const KUBECTL_TIMEOUT_MS = 60_000;

/** Runs kubectl against the e2e kind cluster and returns its stdout. */
export function kubectl(args: readonly string[], stdin?: string): string {
	if (!existsSync(KUBECONFIG)) {
		throw new Error(`${KUBECONFIG} not found: run the kube tier through \`make e2e-kube\`, which creates the cluster.`);
	}
	return execFileSync("kubectl", [...args], {
		env: { ...process.env, KUBECONFIG },
		input: stdin,
		encoding: "utf8",
		stdio: ["pipe", "pipe", "pipe"],
		timeout: KUBECTL_TIMEOUT_MS,
		killSignal: "SIGKILL",
	});
}

export function applyManifest(manifest: string): void {
	kubectl(["apply", "-f", "-"], manifest);
}

export function applyFixtures(): void {
	kubectl(["apply", "-f", path.join(E2E_DIR, "fixtures/kube")]);
}
