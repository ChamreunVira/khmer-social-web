import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { UserResponse } from '../types/auth';
import { authService } from '../service/authService';
import { AppContextProvider, type AppContextValue, type ThemeMode } from './appContext';
import { AUTH_UNAUTHORIZED_EVENT } from '../lib/authEvents';
import { clearPostCache } from '../lib/postCache';

const BOOKMARKS_KEY_PREFIX = "kh_social_saved_posts";
const LEGACY_BOOKMARKS_KEY = "kh_social_saved_posts";
const THEME_KEY = "kh_social_theme";

const bookmarksKey = (userId: number): string => `${BOOKMARKS_KEY_PREFIX}_${userId}`;

const readSavedPosts = (userId: number): number[] => {
    try {
        const raw =
            localStorage.getItem(bookmarksKey(userId)) ??
            localStorage.getItem(LEGACY_BOOKMARKS_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        const ids = parsed.filter((id): id is number => typeof id === "number");
        // Migrate the old shared key to a per-account key.
        if (!localStorage.getItem(bookmarksKey(userId))) {
            localStorage.setItem(bookmarksKey(userId), JSON.stringify(ids));
            localStorage.removeItem(LEGACY_BOOKMARKS_KEY);
        }
        return ids;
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
    const [savedPostIds, setSavedPostIds] = useState<number[]>([]);
    const [theme, setTheme] = useState<ThemeMode>(() => readInitialTheme());
    const savedPostIdsRef = useRef<number[]>([]);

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

    // Load bookmarks scoped to the signed-in account so accounts sharing a
    // browser do not see each other's saved posts.
    useEffect(() => {
        const userId = userProfile?.id;
        if (!userId) {
            savedPostIdsRef.current = [];
            setSavedPostIds([]);
            return;
        }
        const loaded = readSavedPosts(userId);
        savedPostIdsRef.current = loaded;
        setSavedPostIds(loaded);
    }, [userProfile?.id]);

    const toggleSavePost = useCallback(
        (postId: number): boolean => {
            const current = savedPostIdsRef.current;
            const exists = current.includes(postId);
            const next = exists
                ? current.filter((id) => id !== postId)
                : [postId, ...current];
            savedPostIdsRef.current = next;
            setSavedPostIds(next);
            const userId = userProfile?.id;
            if (userId) {
                try {
                    localStorage.setItem(bookmarksKey(userId), JSON.stringify(next));
                } catch {
                    // ignore storage errors
                }
            }
            return !exists;
        },
        [userProfile?.id],
    );

    const isPostSaved = useCallback(
        (postId: number) => savedPostIds.includes(postId),
        [savedPostIds],
    );

    const refreshProfile = useCallback(async () => {
        try {
            const response = await authService.getProfile();
            if (response.success) {
                setUserProfile(response.data);
            }
        } catch (e) {
            console.error("Failed to fetch user profile:", e);
        }
    }, []);

    // Bootstrap session once. Route protection is handled by AppRoute so that
    // no protected page renders or fires API calls before auth is resolved.
    useEffect(() => {
        let active = true;

        const checkAuth = async () => {
            try {
                const isAuthenticated = await authService.isAuthenticated();
                if (!active) return;

                if (!isAuthenticated) {
                    setIsLoggedIn(false);
                    setUserProfile(null);
                    return;
                }

                try {
                    const response = await authService.getProfile();
                    if (active && response.success) {
                        setUserProfile(response.data);
                    }
                } catch (e) {
                    console.error("Failed to fetch user profile:", e);
                }
                if (active) setIsLoggedIn(true);
            } catch {
                if (!active) return;
                setIsLoggedIn(false);
                setUserProfile(null);
            } finally {
                if (active) setAuthLoading(false);
            }
        };

        void checkAuth();
        return () => {
            active = false;
        };
    }, []);

    // Clear session state when any API request reports an expired/invalid token.
    useEffect(() => {
        const handleUnauthorized = () => {
            setIsLoggedIn(false);
            setUserProfile(null);
            clearPostCache();
        };
        window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
        return () => window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    }, []);

    const contextValue = useMemo<AppContextValue>(() => ({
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
    }), [
        isLoggedIn,
        userProfile,
        isPostModelOpen,
        searchQuery,
        refreshProfile,
        authLoading,
        savedPostIds,
        toggleSavePost,
        isPostSaved,
        theme,
        toggleTheme,
    ]);

    return (
        <AppContextProvider.Provider value={contextValue}>
            {children}
        </AppContextProvider.Provider>
    );
};

export default AppContext;
