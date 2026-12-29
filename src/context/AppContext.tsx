import React, { createContext, useCallback, useEffect, useState } from 'react';
import type { UserResponse } from '../types/auth';
import { atuhService } from '../service/authService';
import { useLocation, useNavigate } from 'react-router-dom';

export type ThemeMode = 'light' | 'dark';

export interface AppContextValue {
    isLoggedIn: boolean;
    setIsLoggedIn: React.Dispatch<React.SetStateAction<boolean>>;
    userProfile: UserResponse | null;
    setUserProfile: React.Dispatch<React.SetStateAction<UserResponse | null>>;
    isPostModelOpen: boolean;
    setIsPostModelOpen: React.Dispatch<React.SetStateAction<boolean>>;
    searchQuery: string;
    setSearchQuery: React.Dispatch<React.SetStateAction<string>>;
    refreshProfile: () => Promise<void>;
    authLoading: boolean;
    savedPostIds: number[];
    toggleSavePost: (postId: number) => boolean;
    isPostSaved: (postId: number) => boolean;
    theme: ThemeMode;
    toggleTheme: () => void;
}

export const AppContextProvider = createContext<AppContextValue | null>(null);

const PUBLIC_PATHS = ["/login", "/register"];
const BOOKMARKS_KEY = "kh_social_saved_posts";
const THEME_KEY = "kh_social_theme";

const readSavedPosts = (): number[] => {
    try {
        const raw = localStorage.getItem(BOOKMARKS_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "number") : [];
    } catch {
        return [];
    }
};

const readInitialTheme = (): ThemeMode => {
    try {
        const stored = localStorage.getItem(THEME_KEY);
        if (stored === "dark" || stored === "light") return stored;
    } catch {
        // ignore storage errors
    }
    return "light";
};

const AppContext: React.FC<React.PropsWithChildren> = ({ children }) => {
    const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
    const [userProfile, setUserProfile] = useState<UserResponse | null>(null);
    const [isPostModelOpen, setIsPostModelOpen] = useState<boolean>(false);
    const [searchQuery, setSearchQuery] = useState<string>("");
    const [authLoading, setAuthLoading] = useState<boolean>(true);
    const [savedPostIds, setSavedPostIds] = useState<number[]>(() => readSavedPosts());
    const [theme, setTheme] = useState<ThemeMode>(() => readInitialTheme());
    const navigate = useNavigate();
    const location = useLocation();

    useEffect(() => {
        const root = document.documentElement;
        if (theme === "dark") {
            root.classList.add("dark");
        } else {
            root.classList.remove("dark");
        }
        try {
            localStorage.setItem(THEME_KEY, theme);
        } catch {
            // ignore storage errors
        }
    }, [theme]);

    const toggleTheme = useCallback(() => {
        setTheme((prev) => (prev === "dark" ? "light" : "dark"));
    }, []);

    const toggleSavePost = useCallback((postId: number): boolean => {
        let added = false;
        setSavedPostIds((prev) => {
            const exists = prev.includes(postId);
            added = !exists;
            const next = exists ? prev.filter((id) => id !== postId) : [postId, ...prev];
            try {
                localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
            } catch {
                // ignore storage errors
            }
            return next;
        });
        return added;
    }, []);

    const isPostSaved = useCallback(
        (postId: number) => savedPostIds.includes(postId),
        [savedPostIds]
    );

    const refreshProfile = useCallback(async () => {
        try {
            const response = await atuhService.getProfile();
            if (response.success) {
                setUserProfile(response.data);
            }
        } catch (e) {
            console.error("Failed to fetch user profile:", e);
        }
    }, []);

    useEffect(() => {
        let active = true;

        const checkAuth = async () => {
            const isPublic = PUBLIC_PATHS.includes(location.pathname);
            try {
                const isAuthenticated = await atuhService.isAuthenticated();
                if (!active) return;

                if (isAuthenticated) {
                    await refreshProfile();
                    setIsLoggedIn(true);
                } else {
                    setIsLoggedIn(false);
                    setUserProfile(null);
                    if (!isPublic) {
                        navigate("/login", { replace: true });
                    }
                }
            } catch {
                if (!active) return;
                setIsLoggedIn(false);
                setUserProfile(null);
                if (!isPublic) {
                    navigate("/login", { replace: true });
                }
            } finally {
                if (active) setAuthLoading(false);
            }
        };

        checkAuth();
        return () => {
            active = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const contextValue: AppContextValue = {
        isLoggedIn,
        setIsLoggedIn,
        userProfile,
        setUserProfile,
        isPostModelOpen,
        setIsPostModelOpen,
        searchQuery,
        setSearchQuery,
        refreshProfile,
        authLoading,
        savedPostIds,
        toggleSavePost,
        isPostSaved,
        theme,
        toggleTheme,
    };

    return (
        <AppContextProvider.Provider value={contextValue}>
            {children}
        </AppContextProvider.Provider>
    );
};

export default AppContext;
