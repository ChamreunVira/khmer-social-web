import {
    Bookmark,
    Home,
    LogOut,
    Moon,
    Plus,
    Settings,
    Sun,
    User,
} from "lucide-react";
import type React from "react";
import { type ReactElement, useContext } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AppContextProvider } from "../context/appContext";
import BrandLogo from "./BrandLogo";
import VerifiedBadge from "./VerifiedBadge";
import { removeToken } from "../utils/tokenManager";
import { atuhService } from "../service/authService";

type NavItem = {
    icon: ReactElement;
    title: string;
    path: string;
    badge?: number;
};

const Sidebar: React.FC = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const context = useContext(AppContextProvider);
    const userProfile = context?.userProfile ?? null;
    const isLoggedIn = context?.isLoggedIn ?? false;
    const savedCount = context?.savedPostIds?.length ?? 0;
    const theme = context?.theme ?? "light";
    const toggleTheme = context?.toggleTheme;
    const setIsPostModelOpen = context?.setIsPostModelOpen;
    const setIsLoggedIn = context?.setIsLoggedIn;
    const setUserProfile = context?.setUserProfile;

    const nickname = userProfile?.nickname;
    const profilePath = nickname ? `/${nickname.replace(/^@/, "")}` : "/profile/edit";

    const items: NavItem[] = [
        {
            icon: <Home size={19} />,
            title: "Home",
            path: "/",
        },
        {
            icon: <Bookmark size={19} />,
            title: "Saved",
            path: "/saved",
            badge: savedCount > 0 ? savedCount : undefined,
        },
        {
            icon: <User size={19} />,
            title: "Profile",
            path: profilePath,
        },
        {
            icon: <Settings size={19} />,
            title: "Settings",
            path: "/profile/edit",
        },
    ];

    const handleLogout = async () => {
        try {
            await atuhService.logout();
        } catch (e) {
            console.error("Logout error:", e);
        } finally {
            removeToken();
            setIsLoggedIn?.(false);
            setUserProfile?.(null);
            navigate("/login");
        }
    };

    return (
        <div className="flex flex-col justify-between h-full py-5 px-3">
            <div className="flex flex-col gap-6">
                {/* Brand */}
                <Link to="/" className="px-2.5 w-fit">
                    <BrandLogo size="md" />
                </Link>

                {/* Primary Nav */}
                <nav className="flex flex-col gap-1" aria-label="Main navigation">
                    {items.map((item) => {
                        const isActive = location.pathname === item.path;
                        return (
                            <Link
                                key={item.title}
                                to={item.path}
                                className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-md text-[15px] transition-colors ${
                                    isActive
                                        ? "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold"
                                        : "text-slate-700 dark:text-slate-300 font-medium hover:bg-slate-100 dark:hover:bg-slate-900"
                                }`}
                            >
                                <span className="flex items-center gap-3">
                                    <span
                                        className={
                                            isActive
                                                ? "text-indigo-600 dark:text-indigo-400"
                                                : "text-slate-500 dark:text-slate-400"
                                        }
                                    >
                                        {item.icon}
                                    </span>
                                    <span>{item.title}</span>
                                </span>
                                {item.badge !== undefined && (
                                    <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded-sm bg-indigo-100 dark:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 tabular-nums">
                                        {item.badge}
                                    </span>
                                )}
                            </Link>
                        );
                    })}

                    <button
                        type="button"
                        onClick={toggleTheme}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-md text-[15px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors text-left"
                    >
                        <span className="text-slate-500 dark:text-slate-400">
                            {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
                        </span>
                        <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
                    </button>
                </nav>

                {/* Primary Post CTA */}
                {isLoggedIn && (
                    <button
                        type="button"
                        onClick={() => setIsPostModelOpen?.(true)}
                        className="btn w-full py-2.5 text-sm font-semibold gap-2"
                    >
                        <Plus size={16} strokeWidth={2.5} />
                        <span>New Post</span>
                    </button>
                )}
            </div>

            {/* Bottom Account Slot */}
            {userProfile && isLoggedIn ? (
                <div className="flex items-center justify-between gap-2 pt-4 mt-4 border-t border-slate-200 dark:border-slate-800 px-1">
                    <Link
                        to={profilePath}
                        className="flex items-center gap-2.5 min-w-0 flex-1 group"
                    >
                        {userProfile.profile ? (
                            <img
                                src={userProfile.profile}
                                alt={userProfile.username}
                                className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                            />
                        ) : (
                            <div className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center font-semibold text-xs border border-slate-200 dark:border-slate-700 shrink-0">
                                {userProfile.username?.[0]?.toUpperCase() || "U"}
                            </div>
                        )}
                        <div className="min-w-0 leading-tight">
                            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate group-hover:underline flex items-center gap-1">
                                <span className="truncate">{userProfile.username}</span>
                                {userProfile.verified && <VerifiedBadge size="xs" />}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                {userProfile.nickname || userProfile.email}
                            </p>
                        </div>
                    </Link>

                    <button
                        type="button"
                        onClick={handleLogout}
                        className="p-2 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors shrink-0"
                        title="Sign out"
                        aria-label="Sign out"
                    >
                        <LogOut size={16} />
                    </button>
                </div>
            ) : (
                <Link
                    to="/login"
                    className="flex items-center gap-3 px-3 py-2.5 rounded-md border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
                >
                    <User size={18} className="text-slate-500" />
                    <div className="leading-tight">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">Sign in</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Join the conversation</p>
                    </div>
                </Link>
            )}
        </div>
    );
};

export default Sidebar;
