import { Bookmark, Briefcase, Home, Store, User } from "lucide-react";
import type { ComponentType } from "react";
import { useContext } from "react";
import { Link, useLocation } from "react-router-dom";
import { AppContextProvider } from "../context/appContext";
import AccountMenu from "./AccountMenu";
import { getProfilePath } from "../lib/routes";

type Item = {
    icon: ComponentType<{ size?: number; strokeWidth?: number; fill?: string; className?: string }>;
    title: string;
    path: string;
    badge?: number;
};

const BottomNav = () => {
    const location = useLocation();
    const context = useContext(AppContextProvider);
    const userProfile = context?.userProfile ?? null;
    const savedCount = context?.savedPostIds?.length ?? 0;
    const profilePath = getProfilePath(userProfile?.nickname) ?? "/profile/edit";

    const items: Item[] = [
        { icon: Home, title: "Home", path: "/" },
        { icon: Briefcase, title: "Jobs", path: "/jobs" },
        { icon: Store, title: "Market", path: "/marketplace" },
        {
            icon: Bookmark,
            title: "Saved",
            path: "/saved",
            badge: savedCount > 0 ? savedCount : undefined,
        },
        { icon: User, title: "Profile", path: profilePath },
    ];

    return (
        <nav
            className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
            aria-label="Mobile navigation"
        >
            <div className="mx-auto grid max-w-lg grid-cols-6">
                {items.map((item) => {
                    const Icon = item.icon;
                    const isActive = location.pathname === item.path || (item.path !== "/" && location.pathname.startsWith(`${item.path}/`));
                    return (
                        <Link
                            key={item.title}
                            to={item.path}
                            aria-current={isActive ? "page" : undefined}
                            className={`relative flex min-h-14 flex-col items-center justify-center gap-1 px-2 text-xs font-medium transition-colors ${
                                isActive ? "font-semibold text-brand" : "text-muted hover:text-ink"
                            }`}
                        >
                            <Icon
                                size={21}
                                strokeWidth={isActive ? 2.4 : 2}
                                fill={isActive ? "currentColor" : "none"}
                            />
                            <span>{item.title}</span>
                            {item.badge !== undefined && (
                                <span className="absolute right-[calc(50%-18px)] top-1.5 rounded-full bg-brand-soft px-1.5 text-xs font-semibold leading-4 text-brand">
                                    {item.badge}
                                </span>
                            )}
                        </Link>
                    );
                })}
                <div className="flex min-h-14 flex-col items-center justify-center gap-1 px-2">
                    <AccountMenu variant="bottom" compact />
                </div>
            </div>
        </nav>
    );
};

export default BottomNav;
