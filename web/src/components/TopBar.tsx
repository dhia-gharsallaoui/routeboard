import { ChevronRight, Menu, Search } from "lucide-react";
import type { RefObject } from "react";

interface TopBarProps {
	crumb: string;
	search: string;
	onSearch: (v: string) => void;
	searchRef: RefObject<HTMLInputElement | null>;
	onMenu: () => void;
}

export function TopBar({ crumb, search, onSearch, searchRef, onMenu }: TopBarProps) {
	return (
		<div className="rb-top">
			<button type="button" className="rb-ibtn rb-menu" onClick={onMenu} aria-label="Open navigation">
				<Menu size={16} />
			</button>
			<div className="rb-crumb">
				<span>Services</span>
				<ChevronRight size={14} />
				<b>{crumb}</b>
			</div>
			<label className="rb-search">
				<Search size={16} />
				<input
					ref={searchRef}
					type="search"
					value={search}
					onChange={(e) => onSearch(e.target.value)}
					placeholder="Filter services"
					aria-label="Filter services"
					autoComplete="off"
				/>
				{!search && <span className="rb-kbd">/</span>}
			</label>
		</div>
	);
}
