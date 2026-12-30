const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface AuthorIdentity {
    username?: string | null;
    nickname?: string | null;
}

export const isEmailLike = (value?: string | null): boolean =>
    Boolean(value && EMAIL_RE.test(value.trim()));

export const stripAt = (value?: string | null): string =>
    (value ?? "").trim().replace(/^@+/, "");

/**
 * Resolves the visible name for an account. Prefers a real display name,
 * falls back to the nickname handle, and never exposes an email address.
 */
export const getDisplayName = (author?: AuthorIdentity | null): string => {
    if (!author) return "khsocial user";
    const username = author.username?.trim() ?? "";
    const nickname = stripAt(author.nickname);

    if (username && !isEmailLike(username)) return username;
    if (nickname) return nickname;
    return "khsocial user";
};

export const getHandle = (author?: AuthorIdentity | null): string | null => {
    const nickname = stripAt(author?.nickname);
    if (!nickname) return null;
    const username = author?.username?.trim() ?? "";
    if (username && !isEmailLike(username) && nickname.toLowerCase() === username.replace(/^@/, "").toLowerCase()) {
        return null;
    }
    return `@${nickname}`;
};

const parseDate = (value?: string | null): Date | null => {
    if (!value) return null;
    const trimmed = value.trim();
    if (!trimmed) return null;
    const date = new Date(trimmed);
    if (Number.isNaN(date.getTime())) return null;
    return date;
};

export const formatDate = (value?: string | null): string => {
    const date = parseDate(value);
    if (!date) return "Dec 30";
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

/**
 * Shows a compact relative timestamp ("2h") when the API supplies a valid
 * timestamp; otherwise falls back to a short absolute date ("Dec 30").
 */
export const formatPostTime = (value?: string | null): string => {
    if (!value || !value.trim()) return formatDate(value);
    const date = parseDate(value);
    if (!date) return formatDate(value);

    const diffMs = Date.now() - date.getTime();
    if (diffMs < 0) return "now";
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return "now";
    if (diffMin < 60) return `${diffMin}m`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `${diffHours}h`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays}d`;
    return formatDate(value);
};
