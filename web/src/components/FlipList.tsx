import { Component, createRef, type ReactNode, type RefObject } from "react";
import { DUR, EASE_OUT, offsetWithin, reducedMotion } from "../utils/motion";

interface FlipListProps {
	className?: string;
	/** Changes when the set or order of items changes; only then do items animate. */
	flipKey: string;
	/** Stagger the first screenful of items in on mount (the page-load sequence). */
	intro?: boolean;
	/** Share the root element with another hook (e.g. a selection highlight). */
	rootRef?: RefObject<HTMLDivElement | null>;
	children: ReactNode;
}

type Snapshot = Map<string, number> | null;

const MAX_ANIMATED = 250;
const MAX_STAGGERED = 12;
const MAX_TRAVEL = 240;

/**
 * FLIP for a list: children marked `data-flip="<id>"` glide from their old
 * place to their new one when filtering, collapsing or regrouping reorders
 * them, and new ones fade in. A class component because positions must be
 * read right before React touches the DOM (getSnapshotBeforeUpdate).
 */
export class FlipList extends Component<FlipListProps> {
	private ownRef = createRef<HTMLDivElement>();

	private get ref(): RefObject<HTMLDivElement | null> {
		return this.props.rootRef ?? this.ownRef;
	}

	private positions(): Map<string, number> {
		const map = new Map<string, number>();
		const root = this.ref.current;
		if (!root) return map;
		for (const el of root.querySelectorAll<HTMLElement>("[data-flip]")) {
			map.set(el.dataset.flip as string, offsetWithin(el, root).y);
		}
		return map;
	}

	componentDidMount() {
		const root = this.ref.current;
		if (!this.props.intro || !root || reducedMotion()) return;
		const items = [...root.querySelectorAll<HTMLElement>("[data-flip]")].slice(0, MAX_STAGGERED + 4);
		items.forEach((el, i) => {
			el.animate(
				[
					{ opacity: 0, transform: "translateY(6px)" },
					{ opacity: 1, transform: "none" },
				],
				{
					duration: DUR.slow,
					// after the heading, figures and filters (index.css, .is-intro)
					delay: 300 + Math.min(i, MAX_STAGGERED) * 26,
					easing: EASE_OUT,
					fill: "backwards",
				},
			);
		});
	}

	getSnapshotBeforeUpdate(prev: FlipListProps): Snapshot {
		if (prev.flipKey === this.props.flipKey || reducedMotion()) return null;
		return this.positions();
	}

	componentDidUpdate(_prev: FlipListProps, _state: unknown, before: Snapshot) {
		const root = this.ref.current;
		if (!before || !root) return;
		const items = root.querySelectorAll<HTMLElement>("[data-flip]");
		if (items.length > MAX_ANIMATED) return;
		let entering = 0;
		for (const el of items) {
			const id = el.dataset.flip as string;
			const y = offsetWithin(el, root).y;
			const old = before.get(id);
			if (old === undefined) {
				el.animate(
					[
						{ opacity: 0, transform: "translateY(-4px)" },
						{ opacity: 1, transform: "none" },
					],
					{
						duration: DUR.base,
						delay: Math.min(entering++, MAX_STAGGERED) * 16,
						easing: EASE_OUT,
						fill: "backwards",
					},
				);
			} else if (old !== y) {
				// Long trips read as a blur: cap the distance and fade in instead
				const dy = old - y;
				const far = Math.abs(dy) > MAX_TRAVEL;
				el.animate(
					[
						{ transform: `translateY(${far ? Math.sign(dy) * MAX_TRAVEL : dy}px)`, opacity: far ? 0 : 1 },
						{ transform: "none", opacity: 1 },
					],
					{ duration: DUR.slow, easing: EASE_OUT },
				);
			}
		}
	}

	render() {
		return (
			<div ref={this.ref} className={this.props.className}>
				{this.props.children}
			</div>
		);
	}
}
