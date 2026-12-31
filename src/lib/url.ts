const HTTP_PROTOCOLS = new Set(["http:", "https:"]);
const PHONE_PATTERN = /^\+?[\d\s().-]{6,30}$/;

/** Returns a normalized http(s) URL or null for unsafe/relative values. */
export const getSafeHttpUrl = (value?: string | null): string | null => {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    return HTTP_PROTOCOLS.has(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
};

/** Returns a dial-safe phone number (digits and optional leading +) or null. */
export const getSafePhoneNumber = (value?: string | null): string | null => {
  const trimmed = value?.trim();
  if (!trimmed || !PHONE_PATTERN.test(trimmed)) return null;
  const digits = trimmed.replace(/[^\d+]/g, "");
  const normalized = digits.startsWith("+")
    ? `+${digits.slice(1).replace(/\+/g, "")}`
    : digits.replace(/\+/g, "");
  return normalized.length >= 6 ? normalized : null;
};
