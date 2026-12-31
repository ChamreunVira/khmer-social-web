import { useEffect, type RefObject } from "react";

/**
 * Focuses the given search input on Cmd/Ctrl+K, but only when that input is
 * actually visible (the app renders responsive search inputs for different
 * breakpoints, so hidden duplicates must not steal focus).
 */
export function useSearchShortcut(inputRef: RefObject<HTMLInputElement | null>): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "k") return;

      const input = inputRef.current;
      if (!input || input.getClientRects().length === 0) return;

      e.preventDefault();
      input.focus();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [inputRef]);
}
