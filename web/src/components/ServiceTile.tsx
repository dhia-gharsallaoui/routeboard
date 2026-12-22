import type { Route } from "../types";
import { ServiceIcon } from "./ServiceIcon";

const SIZES = { sm: 14, md: 17, lg: 22 } as const;

/** Bordered tile holding the service's brand icon. */
export function ServiceTile({ route, size = "md" }: { route: Route; size?: keyof typeof SIZES }) {
	return (
		<span className={`rb-tile${size === "md" ? "" : ` is-${size}`}`}>
			<ServiceIcon serviceName={route.serviceName} resourceName={route.name} size={SIZES[size]} />
		</span>
	);
}
