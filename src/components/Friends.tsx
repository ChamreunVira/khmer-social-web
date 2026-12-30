import { useContext, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { friendService } from "../service/friendService";
import type { FriendResponse, FriendSenderResponse } from "../types/friend";
import { AppContextProvider } from "../context/appContext";
import { UserPlus, Trash2, Users, Check } from "lucide-react";
import VerifiedBadge from "./VerifiedBadge";
import ConfirmDialog from "./ConfirmDialog";
import Avatar from "./Avatar";
import { getDisplayName } from "../lib/format";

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
    const [friendToRemove, setFriendToRemove] = useState<FriendResponse | null>(null);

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
        } catch (e) {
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
        } catch (e: unknown) {
            const err = e as { response?: { data?: { message?: string } | string }; message?: string };
            const errorMsg = err.response?.data && typeof err.response.data === "object"
                ? err.response.data.message
                : (err.response?.data as string | undefined) || err.message || "Failed to accept request";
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
        } catch (e: unknown) {
            const err = e as { response?: { data?: { message?: string } | string }; message?: string };
            const errorMsg = err.response?.data && typeof err.response.data === "object"
                ? err.response.data.message
                : (err.response?.data as string | undefined) || err.message || "Failed to reject request";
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
        } catch (e: unknown) {
            const err = e as { response?: { data?: { message?: string } | string }; message?: string };
            const errorMsg = err.response?.data && typeof err.response.data === "object"
                ? err.response.data.message
                : (err.response?.data as string | undefined) || err.message || "Failed to accept all requests";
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
        } catch (e: unknown) {
            const err = e as { response?: { data?: { message?: string } | string }; message?: string };
            const errorMsg = err.response?.data && typeof err.response.data === "object"
                ? err.response.data.message
                : (err.response?.data as string | undefined) || err.message || "Failed to reject all requests";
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
            setSentRequests((prev) => (prev.includes(receiverId) ? prev : [...prev, receiverId]));
        } catch (e: unknown) {
            const err = e as { response?: { data?: { message?: string } | string }; message?: string };
            const errorMsg = err.response?.data && typeof err.response.data === "object"
                ? err.response.data.message
                : (err.response?.data as string | undefined) || err.message || "Failed to send request";
            toast.error(errorMsg);
        }
    };

    const handleRemoveFriend = async (friendId: number) => {
        setLoading(true);
        try {
            await friendService.deleteFriend(friendId);
            toast.info("Friend removed");
            setFriends((prev) => prev.filter((f) => f.userId !== friendId));
            setFriendToRemove(null);
            fetchFriendsData();
        } catch (e: unknown) {
            const err = e as { response?: { data?: { message?: string } | string }; message?: string };
            const errorMsg = err.response?.data && typeof err.response.data === "object"
                ? err.response.data.message
                : (err.response?.data as string | undefined) || err.message || "Failed to remove friend";
            toast.error(errorMsg);
        } finally {
            setLoading(false);
        }
    };

    const displayedSuggestions = showAllSuggestions ? suggestions : suggestions.slice(0, 5);

    return (
        <div className="flex w-full flex-col gap-4">
            {/* Pending Friend Requests */}
            {pending.length > 0 && (
                <section className="rounded-2xl border border-line bg-surface p-4">
                    <div className="mb-3 flex items-center justify-between gap-2">
                        <h3 className="flex items-center gap-1.5 text-[15px] font-semibold text-ink">
                            <span>Requests</span>
                            <span className="rounded-full bg-subtle px-2 py-0.5 text-xs font-semibold leading-none text-muted tabular-nums">
                                {pending.length}
                            </span>
                        </h3>
                        <div className="flex items-center gap-1">
                            <button
                                disabled={loading}
                                onClick={handleAcceptAll}
                                className="px-1.5 py-1 text-xs font-medium text-brand hover:underline disabled:opacity-50"
                            >
                                Accept all
                            </button>
                            <button
                                disabled={loading}
                                onClick={handleRejectAll}
                                className="px-1.5 py-1 text-xs font-medium text-muted hover:text-ink disabled:opacity-50"
                            >
                                Clear
                            </button>
                        </div>
                    </div>
                    <div className="flex flex-col gap-2">
                        {pending.map((req) => (
                            <div key={req.id} className="flex items-center gap-2.5 py-1">
                                <button
                                    type="button"
                                    onClick={() => onSelectUser?.(req.sender.userId)}
                                    className="shrink-0 rounded-full"
                                    aria-label={`Open ${getDisplayName(req.sender)}`}
                                >
                                    <Avatar src={req.sender.profile} name={getDisplayName(req.sender)} size="sm" />
                                </button>
                                <div className="min-w-0 flex-1">
                                    <button
                                        type="button"
                                        onClick={() => onSelectUser?.(req.sender.userId)}
                                        className="flex max-w-full items-center gap-1 truncate text-sm font-semibold leading-[1.5] text-ink hover:underline"
                                    >
                                        <span className="truncate">{getDisplayName(req.sender)}</span>
                                        {req.sender.verified && <VerifiedBadge size="xs" />}
                                    </button>
                                    <div className="mt-1.5 flex gap-1.5">
                                        <button
                                            disabled={loading}
                                            onClick={() => handleAccept(req.id)}
                                            className="btn rounded-full px-3 py-1 text-xs disabled:opacity-50"
                                        >
                                            Accept
                                        </button>
                                        <button
                                            disabled={loading}
                                            onClick={() => handleReject(req.id)}
                                            className="btn-secondary rounded-full px-3 py-1 text-xs disabled:opacity-50"
                                        >
                                            Decline
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {/* Friend Suggestions — hidden when empty */}
            {suggestions.length > 0 && (
                <section className="rounded-2xl border border-line bg-surface p-4">
                    <div className="mb-3 flex items-center justify-between">
                        <h3 className="flex items-center gap-1.5 text-[15px] font-semibold text-ink">
                            <UserPlus className="h-4 w-4 text-muted" />
                            Suggested
                        </h3>
                        {suggestions.length > 5 && (
                            <button
                                onClick={() => setShowAllSuggestions(!showAllSuggestions)}
                                className="text-xs font-medium text-brand hover:underline"
                            >
                                {showAllSuggestions ? "Less" : `All (${suggestions.length})`}
                            </button>
                        )}
                    </div>

                    <div className="flex flex-col gap-1">
                        {displayedSuggestions.map((user) => {
                            const isSent = sentRequests.includes(user.userId);
                            const displayName = getDisplayName(user);
                            return (
                                <div
                                    key={user.userId}
                                    className="flex items-center justify-between gap-2 py-1.5"
                                >
                                    <button
                                        type="button"
                                        onClick={() => onSelectUser?.(user.userId)}
                                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                                    >
                                        <Avatar src={user.profile} name={displayName} size="sm" />
                                        <span className="min-w-0">
                                            <span className="flex items-center gap-1 truncate text-sm font-semibold leading-[1.5] text-ink">
                                                <span className="truncate">{displayName}</span>
                                                {user.verified && <VerifiedBadge size="xs" />}
                                            </span>
                                            {user.nickname && !user.nickname.includes("@") && (
                                                <span className="block truncate text-xs text-muted">
                                                    {user.nickname}
                                                </span>
                                            )}
                                        </span>
                                    </button>
                                    <button
                                        type="button"
                                        disabled={isSent}
                                        onClick={() => handleSendRequest(user.userId)}
                                        className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                            isSent
                                                ? "border-line bg-subtle text-muted"
                                                : "border-line bg-surface text-ink hover:bg-hover"
                                        }`}
                                        title="Add friend"
                                    >
                                        {isSent ? (
                                            <span className="inline-flex items-center gap-1">
                                                <Check className="h-3.5 w-3.5" />
                                                Sent
                                            </span>
                                        ) : (
                                            "Add friend"
                                        )}
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                </section>
            )}

            {/* Friends List */}
            <section className="rounded-2xl border border-line bg-surface p-4">
                <div className="mb-3 flex items-center justify-between">
                    <h3 className="flex items-center gap-1.5 text-[15px] font-semibold text-ink">
                        <Users className="h-4 w-4 text-muted" />
                        Friends
                    </h3>
                    <span className="rounded-full bg-subtle px-2 py-0.5 text-xs font-semibold leading-none text-muted tabular-nums">
                        {friends.length}
                    </span>
                </div>
                {friends.length === 0 ? (
                    <p className="py-1 text-sm text-muted">No friends yet.</p>
                ) : (
                    <div className="flex flex-col gap-1">
                        {friends.map((friend) => {
                            const displayName = getDisplayName(friend);
                            return (
                                <div
                                    key={friend.userId}
                                    className="group flex items-center justify-between gap-2 py-1.5"
                                >
                                    <button
                                        type="button"
                                        onClick={() => onSelectUser?.(friend.userId)}
                                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                                    >
                                        <Avatar src={friend.profile} name={displayName} size="sm" />
                                        <span className="min-w-0">
                                            <span className="flex items-center gap-1 truncate text-sm font-semibold leading-[1.5] text-ink">
                                                <span className="truncate">{displayName}</span>
                                                {friend.verified && <VerifiedBadge size="xs" />}
                                            </span>
                                            {friend.nickname && !friend.nickname.includes("@") && (
                                                <span className="block truncate text-xs text-muted">
                                                    {friend.nickname}
                                                </span>
                                            )}
                                        </span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setFriendToRemove(friend)}
                                        className="rounded-full p-2 text-muted opacity-100 transition-colors hover:bg-rose-50 hover:text-rose-600 focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100 dark:hover:bg-rose-950/40"
                                        title="Remove friend"
                                        aria-label={`Remove ${displayName}`}
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}
            </section>

            <ConfirmDialog
                open={!!friendToRemove}
                title="Remove friend?"
                message={
                    friendToRemove
                        ? `Remove ${getDisplayName(friendToRemove)} from your friends list? They won't be notified.`
                        : ""
                }
                confirmLabel="Remove friend"
                loading={loading}
                onConfirm={() => {
                    if (friendToRemove) handleRemoveFriend(friendToRemove.userId);
                }}
                onCancel={() => {
                    if (!loading) setFriendToRemove(null);
                }}
            />
        </div>
    );
};

export default Friends;
