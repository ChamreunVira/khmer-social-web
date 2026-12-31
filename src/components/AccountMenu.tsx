import { useContext, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronDown, LogOut, Moon, Pencil, Sun, User } from "lucide-react";
import { AppContextProvider } from "../context/appContext";
import { authService } from "../service/authService";
import { removeToken } from "../utils/tokenManager";
import { useClickOutside } from "../hooks/useClickOutside";
import Avatar from "./Avatar";
import VerifiedBadge from "./VerifiedBadge";
import { getDisplayName, getHandle } from "../lib/format";
import { clearPostCache } from "../lib/postCache";
import { getProfilePath } from "../lib/routes";

interface AccountMenuProps {
    variant?: "sidebar" | "header" | "bottom";
    compact?: boolean;
}

const AccountMenu = ({ variant = "sidebar", compact = false }: AccountMenuProps) => {
    const context = useContext(AppContextProvider);
    const userProfile = context?.userProfile ?? null;
    const isLoggedIn = context?.isLoggedIn ?? false;
    const theme = context?.theme ?? "light";
    const toggleTheme = context?.toggleTheme;
    const setIsLoggedIn = context?.setIsLoggedIn;
    const setUserProfile = context?.setUserProfile;

    const [open, setOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null!);
    const navigate = useNavigate();
    useClickOutside(menuRef, () => setOpen(false));

    if (!userProfile || !isLoggedIn) {
        return (
            <Link
                to="/login"
                className={`flex items-center gap-3 rounded-md p-2 text-sm font-medium text-ink transition-colors hover:bg-hover ${
                    compact ? "justify-center" : ""
                }`}
                title="Sign in"
            >
                <User size={19} className="text-muted" />
                {!compact && <span>Sign in</span>}
            </Link>
        );
    }

    const displayName = getDisplayName(userProfile);
    const handle = getHandle(userProfile);
    const profilePath = getProfilePath(userProfile.nickname) ?? "/profile/edit";

    const handleLogout = async () => {
        try {
            await authService.logout();
        } catch (e) {
            console.error("Logout error:", e);
        } finally {
            removeToken();
            clearPostCache();
            setIsLoggedIn?.(false);
            setUserProfile?.(null);
            setOpen(false);
            navigate("/login", { replace: true });
        }
    };

    const isHeader = variant === "header";
    const isBottom = variant === "bottom";

    return (
        <div className="relative" ref={menuRef}>
            <button
                type="button"
                onClick={() => setOpen((prev) => !prev)}
                className={`flex items-center gap-2.5 rounded-full text-left transition-colors hover:bg-hover ${
                    compact ? "h-11 w-11 justify-center" : "w-full p-2"
                }`}
                aria-label="Account menu"
                aria-haspopup="menu"
                aria-expanded={open}
            >
                <Avatar src={userProfile.profile} name={displayName} size="sm" />
                {!compact && (
                    <>
                        <span className="min-w-0 flex-1 leading-[1.45]">
                            <span className="flex items-center gap-1 text-sm font-semibold text-ink">
                                <span className="truncate">{displayName}</span>
                                {userProfile.verified && <VerifiedBadge size="xs" />}
                            </span>
                            {handle && (
                                <span className="block truncate text-xs text-muted">{handle}</span>
                            )}
                        </span>
                        <ChevronDown size={15} className="shrink-0 text-muted" />
                    </>
                )}
            </button>

            {open && (
                <div
                    role="menu"
                    className={`absolute z-50 w-56 rounded-2xl border border-line bg-surface p-1.5 shadow-sm ${
                        isHeader
                            ? "right-0 top-full mt-2"
                            : isBottom
                            ? "bottom-full right-0 mb-2"
                            : `bottom-full mb-2 ${compact ? "left-2" : "left-0"}`
                    }`}
                >
                    {!isHeader && (
                        <div className="border-b border-line px-2.5 py-2">
                            <p className="truncate text-sm font-semibold text-ink">{displayName}</p>
                            {handle && <p className="truncate text-xs text-muted">{handle}</p>}
                        </div>
                    )}
                    <Link
                        to={profilePath}
                        role="menuitem"
                        onClick={() => setOpen(false)}
                        className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-secondary transition-colors hover:bg-hover hover:text-ink"
                    >
                        <User size={16} className="text-muted" />
                        Profile
                    </Link>
                    <Link
                        to="/profile/edit"
                        role="menuitem"
                        onClick={() => setOpen(false)}
                        className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-secondary transition-colors hover:bg-hover hover:text-ink"
                    >
                        <Pencil size={16} className="text-muted" />
                        Settings
                    </Link>
                    <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                            toggleTheme?.();
                            setOpen(false);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm text-secondary transition-colors hover:bg-hover hover:text-ink"
                    >
                        {theme === "dark" ? (
                            <Sun size={16} className="text-muted" />
                        ) : (
                            <Moon size={16} className="text-muted" />
                        )}
                        {theme === "dark" ? "Light mode" : "Dark mode"}
                    </button>
                    <div className="my-1 border-t border-line" />
                    <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                    >
                        <LogOut size={16} />
                        Log out
                    </button>
                </div>
            )}
        </div>
    );
};

export default AccountMenu;
