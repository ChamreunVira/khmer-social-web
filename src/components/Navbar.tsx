import type React from "react";
import { useContext, useEffect, useRef } from "react";
import { AppContextProvider } from "../context/appContext";
import { Link } from "react-router-dom";
import { Search, Users, X } from "lucide-react";
import BrandLogo from "./BrandLogo";
import AccountMenu from "./AccountMenu";
import NotificationBell from "./NotificationBell";

interface NavbarProps {
    onOpenFriends?: () => void;
    className?: string;
}

const isAppleDevice =
    typeof navigator !== "undefined" &&
    /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
const SEARCH_SHORTCUT = isAppleDevice ? "⌘K" : "Ctrl K";

const Navbar: React.FC<NavbarProps> = ({ onOpenFriends, className = "" }) => {
    const context = useContext(AppContextProvider);
    const userProfile = context?.userProfile ?? null;
    const isLoggedIn = context?.isLoggedIn ?? false;
    const searchQuery = context?.searchQuery ?? "";
    const setSearchQuery = context?.setSearchQuery;
    const searchInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
                e.preventDefault();
                searchInputRef.current?.focus();
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, []);

    return (
        <header
            className={`sticky top-0 z-40 border-b border-line bg-surface ${className}`}
        >
            <nav className="app-container flex h-14 items-center justify-between gap-3">
                <Link to="/" className="shrink-0" aria-label="khsocial home">
                    <BrandLogo size="sm" />
                </Link>

                <div className="relative hidden flex-1 md:block max-w-md">
                    <Search
                        size={16}
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                    />
                    <input
                        ref={searchInputRef}
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery?.(e.target.value)}
                        className="h-10 w-full rounded-md border border-line bg-subtle pl-9 pr-10 text-sm text-ink placeholder:text-muted focus:border-[var(--brand)] focus:outline-none"
                        placeholder="Search posts or creators"
                        aria-label="Search posts or creators"
                    />
                    {searchQuery ? (
                        <button
                            type="button"
                            onClick={() => setSearchQuery?.("")}
                            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-2 text-muted hover:text-ink"
                            aria-label="Clear search"
                        >
                            <X size={15} />
                        </button>
                    ) : (
                        <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md border border-line bg-surface px-1.5 py-0.5 text-xs font-medium text-muted">
                            {SEARCH_SHORTCUT}
                        </kbd>
                    )}
                </div>

                <div className="flex shrink-0 items-center gap-1">
                    {isLoggedIn && <NotificationBell variant="header" />}
                    {onOpenFriends && isLoggedIn && (
                        <button
                            type="button"
                            onClick={onOpenFriends}
                            className="inline-flex h-10 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-secondary transition-colors hover:bg-hover"
                            aria-label="Open friends"
                        >
                            <Users size={17} />
                            <span className="hidden sm:inline">People</span>
                        </button>
                    )}
                    {userProfile && isLoggedIn ? (
                        <AccountMenu variant="header" compact />
                    ) : (
                        <Link to="/login" className="btn px-3.5 py-1.5 text-xs">
                            Sign in
                        </Link>
                    )}
                </div>
            </nav>
        </header>
    );
};

export default Navbar;
