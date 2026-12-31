const isAppleDevice =
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);

export const SEARCH_SHORTCUT_LABEL = isAppleDevice ? "⌘K" : "Ctrl K";
