import { Bookmark, ChevronDown, LogOut, Moon, Pencil, Search, Sun, User, Users, X } from "lucide-react";
import type React from "react";
import { useContext, useEffect, useRef, useState } from "react";
import { AppContextProvider } from "../context/AppContext";
import { Link, useNavigate } from "react-router-dom";
import { useClickOutside } from "../hooks/useClickOutside";
import { removeToken } from "../utils/tokenManager";
import { atuhService } from "../service/authService";

interface NavbarProps {
    onOpenFriends?: () => void;
}

const Navbar: React.FC<NavbarProps> = ({ onOpenFriends }) => {
    const context = useContext(AppContextProvider);
    const userProfile = context?.userProfile ?? null;
    const isLoggedIn = context?.isLoggedIn ?? false;
    const searchQuery = context?.searchQuery ?? "";
    const setSearchQuery = context?.setSearchQuery;
    const setIsLoggedIn = context?.setIsLoggedIn;
    const setUserProfile = context?.setUserProfile;
    const theme = context?.theme ?? "light";
    const toggleTheme = context?.toggleTheme;
    const savedCount = context?.savedPostIds?.length ?? 0;

    const [isDropDownOpen, setIsDropDownOpen] = useState<boolean>(false);
    const dropDownRef = useRef<HTMLDivElement>(null!);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const navigate = useNavigate();

    useClickOutside(dropDownRef, () => setIsDropDownOpen(false));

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

    const handleLogout = async () => {
        try {
            await atuhService.logout();
        } catch (e) {
            console.error("Logout request error:", e);
        } finally {
            removeToken();
            setIsLoggedIn?.(false);
            setUserProfile?.(null);
            setIsDropDownOpen(false);
            navigate("/login");
        }
    };

    const profileRoute = userProfile?.nickname
        ? `/${userProfile.nickname.replace(/^@/, "")}`
        : "/profile/edit";

    return (
        <header className="sticky top-0 left-0 z-40 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
            <nav className="flex app-container justify-between items-center gap-3 h-14">
                {/* Brand */}
                <Link to="/" className="flex items-center gap-2 shrink-0">
                    <div className="w-7 h-7 rounded-md bg-indigo-600 flex items-center justify-center text-white font-bold text-xs tracking-tight">
                        KH
                    </div>
                    <span className="font-bold text-base tracking-tight text-slate-900 dark:text-white">
                        KH <span className="text-slate-900 dark:text-white">SOCIAL</span>
                    </span>
                </Link>

                {/* Search */}
                <div className="relative hidden md:block flex-1 max-w-md">
                    <Search
                        size={15}
                        className="text-slate-400 absolute top-1/2 left-3 -translate-y-1/2 pointer-events-none"
                    />
                    <input
                        ref={searchInputRef}
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery?.(e.target.value)}
                        className="w-full h-9 pl-9 pr-14 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-400 dark:focus:border-indigo-500 transition-colors outline-none"
                        placeholder="Search posts or creators..."
                    />
                    {searchQuery ? (
                        <button
                            type="button"
                            onClick={() => setSearchQuery?.("")}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-0.5 rounded-sm transition-colors"
                            aria-label="Clear search"
                        >
                            <X size={14} />
                        </button>
                    ) : (
                        <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-medium text-slate-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-sm pointer-events-none">
                            ⌘K
                        </kbd>
                    )}
                </div>

                {/* Right Controls */}
                <div className="flex gap-1.5 items-center shrink-0">
                    <button
                        type="button"
                        onClick={toggleTheme}
                        className="w-8 h-8 rounded-md flex items-center justify-center text-slate-600 dark:text-slate-300 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                        title={theme === "dark" ? "Light mode" : "Dark mode"}
                        aria-label="Toggle color theme"
                    >
                        {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
                    </button>

                    {userProfile && isLoggedIn ? (
                        <>
                            {onOpenFriends && (
                                <button
                                    type="button"
                                    onClick={onOpenFriends}
                                    className="xl:hidden inline-flex h-8 items-center gap-1.5 rounded-md bg-slate-50 dark:bg-slate-800 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-slate-300 transition-colors"
                                    aria-label="Open friends"
                                >
                                    <Users size={14} />
                                    <span className="hidden sm:inline">Friends</span>
                                </button>
                            )}
                            <div className="relative" ref={dropDownRef}>
                                <button
                                    type="button"
                                    onClick={() => setIsDropDownOpen(!isDropDownOpen)}
                                    className="flex items-center gap-2 rounded-md px-1.5 py-1 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                                    aria-label="Account menu"
                                >
                                    {userProfile.profile ? (
                                        <img
                                            src={userProfile.profile}
                                            alt={userProfile.username}
                                            className="w-7 h-7 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                                        />
                                    ) : (
                                        <div className="w-7 h-7 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center font-semibold text-xs">
                                            {userProfile.username?.[0]?.toUpperCase() || "U"}
                                        </div>
                                    )}
                                    <div className="hidden sm:block text-left leading-tight">
                                        <p className="text-xs font-semibold text-slate-900 dark:text-white max-w-[110px] truncate">
                                            {userProfile.username}
                                        </p>
                                        {userProfile.nickname && (
                                            <p className="text-[10px] text-slate-400 max-w-[110px] truncate">
                                                {userProfile.nickname}
                                            </p>
                                        )}
                                    </div>
                                    <ChevronDown size={13} className="hidden sm:block text-slate-400" />
                                </button>

                                {isDropDownOpen && (
                                    <div className="absolute right-0 mt-1.5 w-52 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-1 z-50">
                                        <div className="px-2.5 py-2 border-b border-slate-100 dark:border-slate-800 mb-1">
                                            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                                {userProfile.username}
                                            </p>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                                {userProfile.email}
                                            </p>
                                        </div>
                                        <Link
                                            to={profileRoute}
                                            onClick={() => setIsDropDownOpen(false)}
                                            className="w-full flex items-center gap-2 px-2.5 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-sm transition-colors"
                                        >
                                            <User size={14} className="text-slate-400" />
                                            Profile
                                        </Link>
                                        <Link
                                            to="/saved"
                                            onClick={() => setIsDropDownOpen(false)}
                                            className="w-full flex items-center justify-between gap-2 px-2.5 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-sm transition-colors"
                                        >
                                            <span className="flex items-center gap-2">
                                                <Bookmark size={14} className="text-slate-400" />
                                                Saved
                                            </span>
                                            {savedCount > 0 && (
                                                <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-sm bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 tabular-nums">
                                                    {savedCount}
                                                </span>
                                            )}
                                        </Link>
                                        <Link
                                            to="/profile/edit"
                                            onClick={() => setIsDropDownOpen(false)}
                                            className="w-full flex items-center gap-2 px-2.5 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-sm transition-colors"
                                        >
                                            <Pencil size={14} className="text-slate-400" />
                                            Edit Profile
                                        </Link>
                                        <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                                        <button
                                            onClick={handleLogout}
                                            className="w-full flex items-center gap-2 px-2.5 py-2 text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-sm transition-colors"
                                        >
                                            <LogOut size={14} />
                                            Sign out
                                        </button>
                                    </div>
                                )}
                            </div>
                        </>
                    ) : (
                        <Link to="/login" className="btn text-xs py-1.5 px-3.5">
                            Sign in
                        </Link>
                    )}
                </div>
            </nav>
        </header>
    );
};

export default Navbar;
