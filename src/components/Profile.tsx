import React, { useContext } from "react";
import { AppContextProvider } from "../context/AppContext";
import { useNavigate } from "react-router-dom";
import { ChevronRight } from "lucide-react";

interface ProfileProps {
    onOpenProfile?: (userId: number) => void;
}

const Profile: React.FC<ProfileProps> = () => {
    const context = useContext(AppContextProvider);
    const userProfile = context?.userProfile ?? null;
    const navigate = useNavigate();

    const handleProfileClick = () => {
        if (userProfile?.nickname) {
            navigate(`/${userProfile.nickname.replace(/^@/, "")}`);
        } else {
            navigate("/profile/edit");
        }
    };

    return (
        <button
            type="button"
            onClick={handleProfileClick}
            className="w-full text-left flex items-center gap-3 card p-3 hover:border-slate-300 dark:hover:border-slate-600 transition-colors group"
        >
            <div className="w-10 h-10 rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0 border border-slate-200 dark:border-slate-700 flex items-center justify-center font-semibold text-slate-600 dark:text-slate-300 text-sm">
                {userProfile?.profile ? (
                    <img
                        src={userProfile.profile}
                        alt={userProfile.username}
                        className="w-full h-full object-cover"
                    />
                ) : (
                    userProfile?.username?.[0]?.toUpperCase() || "U"
                )}
            </div>
            <div className="min-w-0 flex-1 leading-tight">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {userProfile?.username || "Guest"}
                </h4>
                <p className="text-slate-500 dark:text-slate-400 text-xs truncate mt-0.5">
                    {userProfile?.nickname || userProfile?.email || "Set up profile"}
                </p>
            </div>
            <ChevronRight
                size={15}
                className="text-slate-300 dark:text-slate-600 group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-colors shrink-0"
            />
        </button>
    );
};

export default Profile;
