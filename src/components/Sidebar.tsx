import { Bookmark, Home, PenSquare, Settings, User } from "lucide-react";
import type React from "react";
import { type ReactElement, useContext } from "react";
import { Link, useLocation } from "react-router-dom";
import { AppContextProvider } from "../context/AppContext";

type NavItem = {
    icon: ReactElement;
    title: string;
    path: string;
    badge?: number;
};

const Sidebar: React.FC = () => {
    const location = useLocation();
    const context = useContext(AppContextProvider);
    const savedCount = context?.savedPostIds?.length ?? 0;
    const nickname = context?.userProfile?.nickname;
    const setIsPostModelOpen = context?.setIsPostModelOpen;
    const profilePath = nickname ? `/${nickname.replace(/^@/, "")}` : "/profile/edit";

    const items: NavItem[] = [
        {
            icon: <Home size={16} />,
            title: "Feed",
            path: "/",
        },
        {
            icon: <Bookmark size={16} />,
            title: "Saved",
            path: "/saved",
            badge: savedCount > 0 ? savedCount : undefined,
        },
        {
            icon: <User size={16} />,
            title: "Profile",
            path: profilePath,
        },
        {
            icon: <Settings size={16} />,
            title: "Settings",
            path: "/profile/edit",
        },
    ];

    return (
        <div className="flex flex-col gap-3">
            <nav className="w-full card p-1.5 flex flex-col gap-0.5" aria-label="Main navigation">
                {items.map((item) => {
                    const isActive = location.pathname === item.path;
                    return (
                        <Link
                            key={item.title}
                            to={item.path}
                            className={`flex items-center justify-between gap-3 px-3 py-2 rounded-sm text-sm font-medium transition-colors ${
                                isActive
                                    ? "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300"
                                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white"
                            }`}
                        >
                            <div className="flex items-center gap-2.5">
                                <span
                                    className={
                                        isActive
                                            ? "text-indigo-600 dark:text-indigo-400"
                                            : "text-slate-400 dark:text-slate-500"
                                    }
                                >
                                    {item.icon}
                                </span>
                                <span>{item.title}</span>
                            </div>
                            {item.badge !== undefined && (
                                <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded-sm bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200 tabular-nums">
                                    {item.badge}
                                </span>
                            )}
                        </Link>
                    );
                })}
            </nav>

            <button
                type="button"
                onClick={() => setIsPostModelOpen?.(true)}
                className="w-full card py-2.5 px-3 text-sm font-medium text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-center gap-2"
            >
                <PenSquare size={15} className="text-slate-500 dark:text-slate-400" />
                <span>Create Post</span>
            </button>
        </div>
    );
};

export default Sidebar;
