import { useContext, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { friendService } from "../service/friendService";
import type { FriendResponse, FriendSenderResponse } from "../types/friend";
import { AppContextProvider } from "../context/appContext";
import { UserPlus, UserCheck, Trash2, Users, Check } from "lucide-react";
import VerifiedBadge from "./VerifiedBadge";

interface FriendsProps {
    onSelectUser?: (userId: number) => void;
}

const Friends: React.FC<FriendsProps> = ({ onSelectUser }) => {
    const context = useContext(AppContextProvider);
    const userProfile = context?.userProfile ?? null;

    const [friends, setFriends] = useState<FriendResponse[]>([]);
    const [pending, setPending] = useState<FriendSenderResponse[]>([]);
    const [suggestions, setSuggestions] = useState<FriendResponse[]>([]);
    const [sentRequests, setSentRequests] = useState<number[]>([]);
    const [loading, setLoading] = useState(false);
    const [showAllSuggestions, setShowAllSuggestions] = useState(false);

    const fetchFriendsData = async () => {
        if (!userProfile?.id) return;
        try {
            const [friendList, pendingList, suggestionList] = await Promise.all([
                friendService.getFriends(userProfile.id),
                friendService.getPending(userProfile.id),
                friendService.getSuggestions(),
            ]);
            setFriends(friendList ?? []);
            setPending((pendingList ?? []).filter((p) => p.status === "PENDING"));
            setSuggestions(suggestionList ?? []);
        } catch (e: any) {
            console.error("Error fetching friend data:", e);
            setFriends([]);
            setPending([]);
            setSuggestions([]);
        }
    };

    useEffect(() => {
        fetchFriendsData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [userProfile?.id]);

    const handleAccept = async (requestId: number) => {
        setLoading(true);
        try {
            await friendService.accept(requestId);
            toast.success("Friend request accepted");
            fetchFriendsData();
        } catch (e: any) {
            const errorMsg = e.response?.data?.message || e.response?.data || e.message || "Failed to accept request";
            toast.error(errorMsg);
        } finally {
            setLoading(false);
        }
    };

    const handleReject = async (requestId: number) => {
        setLoading(true);
        try {
            await friendService.reject(requestId);
            toast.success("Request declined");
            setPending((prev) => prev.filter((p) => p.id !== requestId));
        } catch (e: any) {
            const errorMsg = e.response?.data?.message || e.response?.data || e.message || "Failed to reject request";
            toast.error(errorMsg);
        } finally {
            setLoading(false);
        }
    };

    const handleAcceptAll = async () => {
        if (pending.length === 0) return;
        setLoading(true);
        try {
            await Promise.all(pending.map((p) => friendService.accept(p.id)));
            toast.success("Accepted all requests");
            fetchFriendsData();
        } catch (e: any) {
            const errorMsg = e.response?.data?.message || e.response?.data || e.message || "Failed to accept all requests";
            toast.error(errorMsg);
            fetchFriendsData();
        } finally {
            setLoading(false);
        }
    };

    const handleRejectAll = async () => {
        if (pending.length === 0) return;
        setLoading(true);
        try {
            await Promise.all(pending.map((p) => friendService.reject(p.id)));
            toast.success("Cleared requests");
            fetchFriendsData();
        } catch (e: any) {
            const errorMsg = e.response?.data?.message || e.response?.data || e.message || "Failed to reject all requests";
            toast.error(errorMsg);
            fetchFriendsData();
        } finally {
            setLoading(false);
        }
    };

    const handleSendRequest = async (receiverId: number) => {
        try {
            await friendService.sendRequest(receiverId);
            toast.success("Friend request sent");
            setSentRequests((prev) => [...prev, receiverId]);
            setTimeout(() => {
                setSuggestions((prev) => prev.filter((s) => s.userId !== receiverId));
                setSentRequests((prev) => prev.filter((id) => id !== receiverId));
            }, 900);
        } catch (e: any) {
            const errorMsg = e.response?.data?.message || e.response?.data || e.message || "Failed to send request";
            toast.error(errorMsg);
        }
    };

    const handleRemoveFriend = async (friendId: number) => {
        try {
            await friendService.deleteFriend(friendId);
            toast.info("Friend removed");
            setFriends((prev) => prev.filter((f) => f.userId !== friendId));
            fetchFriendsData();
        } catch (e: any) {
            const errorMsg = e.response?.data?.message || e.response?.data || e.message || "Failed to remove friend";
            toast.error(errorMsg);
        }
    };

    const displayedSuggestions = showAllSuggestions ? suggestions : suggestions.slice(0, 5);

    return (
        <div className="flex flex-col gap-3 w-full">
            {/* Pending Friend Requests */}
            {pending.length > 0 && (
                <div className="card p-3.5">
                    <div className="flex items-center justify-between mb-3 gap-2">
                        <h3 className="font-semibold text-slate-900 dark:text-white text-xs uppercase tracking-wider flex items-center gap-1.5">
                            <UserCheck className="w-3.5 h-3.5 text-slate-500" />
                            <span>Requests</span>
                            <span className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-bold rounded-sm leading-none tabular-nums">
                                {pending.length}
                            </span>
                        </h3>
                        <div className="flex items-center gap-1">
                            <button
                                disabled={loading}
                                onClick={handleAcceptAll}
                                className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline px-1.5 py-0.5 disabled:opacity-50"
                            >
                                Accept all
                            </button>
                            <button
                                disabled={loading}
                                onClick={handleRejectAll}
                                className="text-[11px] font-medium text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 px-1.5 py-0.5 disabled:opacity-50"
                            >
                                Clear
                            </button>
                        </div>
                    </div>
                    <div className="flex flex-col gap-2">
                        {pending.map((req) => (
                            <div
                                key={req.id}
                                className="flex items-center gap-2.5 p-1.5 rounded-sm hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                            >
                                <div
                                    onClick={() => onSelectUser?.(req.sender.userId)}
                                    className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 text-xs font-semibold shrink-0 cursor-pointer overflow-hidden border border-slate-200 dark:border-slate-700"
                                >
                                    {req.sender.profile ? (
                                        <img
                                            src={req.sender.profile}
                                            alt={req.sender.username}
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        req.sender.username?.[0]?.toUpperCase()
                                    )}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p
                                        onClick={() => onSelectUser?.(req.sender.userId)}
                                        className="text-xs font-semibold text-slate-900 dark:text-white truncate cursor-pointer hover:underline flex items-center gap-1"
                                    >
                                        <span className="truncate">{req.sender.username}</span>
                                        {req.sender.verified && <VerifiedBadge size="xs" />}
                                    </p>
                                    <div className="flex gap-1.5 mt-1">
                                        <button
                                            disabled={loading}
                                            onClick={() => handleAccept(req.id)}
                                            className="bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-700 text-white text-[11px] px-2.5 py-1 rounded-sm font-medium transition-colors disabled:opacity-50"
                                        >
                                            Accept
                                        </button>
                                        <button
                                            disabled={loading}
                                            onClick={() => handleReject(req.id)}
                                            className="text-[11px] px-2.5 py-1 rounded-sm font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors disabled:opacity-50"
                                        >
                                            Decline
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Friend Suggestions */}
            <div className="card p-3.5">
                <div className="flex items-center justify-between mb-2.5">
                    <h3 className="font-semibold text-slate-900 dark:text-white text-xs uppercase tracking-wider flex items-center gap-1.5">
                        <UserPlus className="w-3.5 h-3.5 text-slate-500" />
                        Suggested
                    </h3>
                    {suggestions.length > 5 && (
                        <button
                            onClick={() => setShowAllSuggestions(!showAllSuggestions)}
                            className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium hover:underline"
                        >
                            {showAllSuggestions ? "Less" : `All (${suggestions.length})`}
                        </button>
                    )}
                </div>

                {suggestions.length === 0 ? (
                    <div className="text-center py-4 px-2">
                        <p className="text-slate-400 text-xs">No suggestions right now.</p>
                    </div>
                ) : (
                    <div className="flex flex-col gap-1">
                        {displayedSuggestions.map((user) => {
                            const isSent = sentRequests.includes(user.userId);
                            return (
                                <div
                                    key={user.userId}
                                    className="flex items-center justify-between gap-2 p-1.5 rounded-sm hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                                >
                                    <div
                                        onClick={() => onSelectUser?.(user.userId)}
                                        className="flex items-center gap-2.5 cursor-pointer min-w-0 flex-1"
                                    >
                                        <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center text-xs font-semibold shrink-0 overflow-hidden border border-slate-200 dark:border-slate-700">
                                            {user.profile ? (
                                                <img
                                                    src={user.profile}
                                                    alt={user.username}
                                                    className="w-full h-full object-cover"
                                                />
                                            ) : (
                                                user.username?.[0]?.toUpperCase()
                                            )}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate hover:underline flex items-center gap-1">
                                                <span className="truncate">{user.username}</span>
                                                {user.verified && <VerifiedBadge size="xs" />}
                                            </p>
                                            <p className="text-[11px] text-slate-400 truncate">
                                                {user.nickname || user.email}
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        disabled={isSent}
                                        onClick={() => handleSendRequest(user.userId)}
                                        className={`px-2 py-1 rounded-sm text-[11px] font-medium border transition-colors flex items-center gap-1 shrink-0 ${
                                            isSent
                                                ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900"
                                                : "bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700"
                                        }`}
                                        title="Add Friend"
                                    >
                                        {isSent ? (
                                            <>
                                                <Check className="w-3 h-3" />
                                                <span>Sent</span>
                                            </>
                                        ) : (
                                            <>
                                                <UserPlus className="w-3 h-3" />
                                                <span>Add</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Friends List */}
            <div className="card p-3.5">
                <div className="flex items-center justify-between mb-2.5">
                    <h3 className="font-semibold text-slate-900 dark:text-white text-xs uppercase tracking-wider flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-slate-500" />
                        Friends
                    </h3>
                    <span className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold rounded-sm tabular-nums">
                        {friends.length}
                    </span>
                </div>
                {friends.length === 0 ? (
                    <p className="text-slate-400 text-xs text-center py-3">No friends yet.</p>
                ) : (
                    <div className="flex flex-col gap-0.5">
                        {friends.map((friend) => (
                            <div
                                key={friend.userId}
                                className="flex items-center justify-between gap-2 p-1.5 rounded-sm hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors group"
                            >
                                <div
                                    onClick={() => onSelectUser?.(friend.userId)}
                                    className="flex items-center gap-2.5 cursor-pointer min-w-0 flex-1"
                                >
                                    <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center text-xs font-semibold shrink-0 overflow-hidden border border-slate-200 dark:border-slate-700">
                                        {friend.profile ? (
                                            <img
                                                src={friend.profile}
                                                alt={friend.username}
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            friend.username?.[0]?.toUpperCase()
                                        )}
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate group-hover:underline flex items-center gap-1">
                                            <span className="truncate">{friend.username}</span>
                                            {friend.verified && <VerifiedBadge size="xs" />}
                                        </p>
                                        {friend.nickname && (
                                            <p className="text-[11px] text-slate-400 truncate">{friend.nickname}</p>
                                        )}
                                    </div>
                                </div>
                                <button
                                    onClick={() => handleRemoveFriend(friend.userId)}
                                    className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-600 p-1 transition-colors rounded-sm hover:bg-rose-50 dark:hover:bg-rose-950/50"
                                    title="Remove Friend"
                                    aria-label={`Remove ${friend.username}`}
                                >
                                    <Trash2 className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default Friends;
