import { Bookmark, Briefcase, Feather, Home, Settings, Store, User, Users } from "lucide-react";
import type { ComponentType } from "react";
import { useContext } from "react";
import { Link, useLocation } from "react-router-dom";
import { AppContextProvider } from "../context/appContext";
import BrandLogo from "./BrandLogo";
import AccountMenu from "./AccountMenu";
import NotificationBell from "./NotificationBell";

type NavItem = {
    icon: ComponentType<{ size?: number; strokeWidth?: number; fill?: string; stroke?: string; className?: string }>;
    title: string;
    path: string;
    badge?: number;
    knockoutStroke?: boolean;
};

interface SidebarProps {
    onOpenFriends?: () => void;
    onOpenPost?: () => void;
}

const Sidebar = ({ onOpenFriends, onOpenPost }: SidebarProps) => {
    const location = useLocation();
    const context = useContext(AppContextProvider);
    const userProfile = context?.userProfile ?? null;
    const savedCount = context?.savedPostIds?.length ?? 0;
    const setIsPostModelOpen = context?.setIsPostModelOpen;

    const nickname = userProfile?.nickname;
    const profilePath = nickname ? `/${nickname.replace(/^@/, "")}` : "/profile/edit";

    const items: NavItem[] = [
        { icon: Home, title: "Home", path: "/", knockoutStroke: true },
        { icon: Briefcase, title: "Jobs", path: "/jobs", knockoutStroke: true },
        { icon: Store, title: "Marketplace", path: "/marketplace", knockoutStroke: true },
        {
            icon: Bookmark,
            title: "Saved",
            path: "/saved",
            badge: savedCount > 0 ? savedCount : undefined,
        },
        { icon: User, title: "Profile", path: profilePath },
        { icon: Settings, title: "Settings", path: "/profile/edit", knockoutStroke: true },
    ];

    const handlePostClick = () => {
        if (onOpenPost) {
            onOpenPost();
        } else {
            setIsPostModelOpen?.(true);
        }
    };

    return (
        <div className="flex h-full flex-col justify-between gap-6 py-4 md:px-2 desk:px-4">
            <div className="flex flex-col gap-5">
                <div className="flex justify-center desk:justify-start desk:px-3">
                    <Link to="/" aria-label="khsocial home" className="sidebar-compact-inline">
                        <BrandLogo size="sm" showText={false} />
                    </Link>
                    <Link to="/" className="sidebar-desktop-inline">
                        <BrandLogo size="md" />
                    </Link>
                </div>

                <nav className="flex flex-col items-center gap-1 desk:items-start" aria-label="Main navigation">
                    {items.slice(0, 1).map((item) => {
                        const Icon = item.icon;
                        const isActive = location.pathname === item.path || (item.path !== "/" && location.pathname.startsWith(`${item.path}/`));
                        return (
                            <Link
                                key={item.title}
                                to={item.path}
                                title={item.title}
                                aria-current={isActive ? "page" : undefined}
                                className={`relative flex h-[52px] w-[52px] items-center justify-center gap-3.5 rounded-full text-[18px] leading-tight transition-colors desk:w-fit desk:justify-start desk:px-4 ${
                                    isActive
                                        ? "bg-subtle font-bold text-ink"
                                        : "font-normal text-ink hover:bg-hover"
                                }`}
                            >
                                <Icon
                                    size={24}
                                    strokeWidth={isActive ? 1.8 : 1.75}
                                    fill={isActive ? "currentColor" : "none"}
                                    stroke={isActive && item.knockoutStroke ? "var(--bg-subtle)" : "currentColor"}
                                    className="shrink-0"
                                />
                                <span className="sidebar-desktop-inline">{item.title}</span>
                                {item.badge !== undefined && (
                                    <span
                                        className={`absolute right-1.5 top-1.5 rounded-full px-1.5 py-0.5 text-xs font-semibold leading-none tabular-nums desk:static desk:ml-1 ${
                                            isActive
                                                ? "bg-page text-ink"
                                                : "bg-subtle text-muted"
                                        }`}
                                    >
                                        {item.badge}
                                    </span>
                                )}
                            </Link>
                        );
                    })}
                    <NotificationBell variant="sidebar" />
                    {items.slice(1).map((item) => {
                        const Icon = item.icon;
                        const isActive = location.pathname === item.path || (item.path !== "/" && location.pathname.startsWith(`${item.path}/`));
                        return (
                            <Link
                                key={item.title}
                                to={item.path}
                                title={item.title}
                                aria-current={isActive ? "page" : undefined}
                                className={`relative flex h-[52px] w-[52px] items-center justify-center gap-3.5 rounded-full text-[18px] leading-tight transition-colors desk:w-fit desk:justify-start desk:px-4 ${
                                    isActive
                                        ? "bg-subtle font-bold text-ink"
                                        : "font-normal text-ink hover:bg-hover"
                                }`}
                            >
                                <Icon
                                    size={24}
                                    strokeWidth={isActive ? 1.8 : 1.75}
                                    fill={isActive ? "currentColor" : "none"}
                                    stroke={isActive && item.knockoutStroke ? "var(--bg-subtle)" : "currentColor"}
                                    className="shrink-0"
                                />
                                <span className="sidebar-desktop-inline">{item.title}</span>
                                {item.badge !== undefined && (
                                    <span
                                        className={`absolute right-1.5 top-1.5 rounded-full px-1.5 py-0.5 text-xs font-semibold leading-none tabular-nums desk:static desk:ml-1 ${
                                            isActive
                                                ? "bg-page text-ink"
                                                : "bg-subtle text-muted"
                                        }`}
                                    >
                                        {item.badge}
                                    </span>
                                )}
                            </Link>
                        );
                    })}
                    {onOpenFriends && (
                        <button
                            type="button"
                            onClick={onOpenFriends}
                            title="People"
                            className="sidebar-compact-only h-[52px] w-[52px] items-center justify-center rounded-full text-ink transition-colors hover:bg-hover"
                            aria-label="Open people"
                        >
                            <Users size={24} strokeWidth={1.75} />
                        </button>
                    )}
                </nav>

                <div className="flex justify-center desk:block desk:pt-1">
                    <button
                        type="button"
                        onClick={handlePostClick}
                        title="Post"
                        aria-label="Create post"
                        className="sidebar-compact-only h-12 w-12 items-center justify-center rounded-full bg-[var(--brand)] text-white transition-colors hover:bg-[var(--brand-hover)] dark:text-slate-950"
                    >
                        <Feather size={22} />
                    </button>
                    <button
                        type="button"
                        onClick={handlePostClick}
                        className="sidebar-desktop-inline h-12 w-full items-center justify-center rounded-full bg-[var(--brand)] px-6 text-[16px] font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] dark:text-slate-950"
                    >
                        Post
                    </button>
                </div>
            </div>

            <div className="sidebar-compact-only justify-center border-t border-line pt-3">
                <AccountMenu variant="sidebar" compact />
            </div>
            <div className="sidebar-desktop-only border-t border-line pt-3">
                <AccountMenu variant="sidebar" />
            </div>
        </div>
    );
};

export default Sidebar;
