import { createContext, useContext } from "react";
import type React from "react";
import type { UserResponse } from '../features/auth';

export type ThemeMode = "light" | "dark";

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

export const useAppContext = (): AppContextValue => {
    const context = useContext(AppContextProvider);
    if (!context) {
        throw new Error("useAppContext must be used within an AppContext provider");
    }
    return context;
};
