/**
 * Builds the client-side profile route for a nickname handle.
 * Returns null when the account has no nickname yet.
 */
export const getProfilePath = (nickname?: string | null): string | null => {
  const clean = (nickname ?? "").trim().replace(/^@+/, "");
  return clean ? `/${encodeURIComponent(clean)}` : null;
};

export const getPostPath = (postId: number): string => `/posts/${postId}`;
