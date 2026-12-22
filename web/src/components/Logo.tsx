/** RouteBoard mark: one entry point fanning out to three services. */
export function Logo({ size = 28 }: { size?: number }) {
	return (
		<svg viewBox="0 0 32 32" width={size} height={size} className="rb-logo" aria-hidden="true">
			<rect width="32" height="32" rx="9" fill="#5b5bd6" />
			<circle cx="8.5" cy="16" r="3" fill="#fff" />
			<path
				d="M11.5 16H14c3 0 3.5-7 7.5-7M14 16h7.5M14 16c3 0 3.5 7 7.5 7"
				fill="none"
				stroke="#fff"
				strokeWidth="2.4"
				strokeLinecap="round"
				strokeLinejoin="round"
			/>
			<circle cx="24" cy="9" r="2.4" fill="#fff" />
			<circle cx="24" cy="16" r="2.4" fill="#fff" />
			<circle cx="24" cy="23" r="2.4" fill="#fff" />
		</svg>
	);
}
