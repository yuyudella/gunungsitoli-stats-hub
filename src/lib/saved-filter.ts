import { useEffect, useRef, useState } from "react";

/** Simple JSON-serializable local-storage filter persistence. */
export function useSavedFilter<T extends Record<string, unknown>>(
  key: string,
  initial: T,
): [T, (patch: Partial<T>) => void, () => void] {
  const storageKey = `baga:filter:${key}`;
  const [state, setState] = useState<T>(initial);
  const loaded = useRef(false);

  // Load once on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          setState((prev) => ({ ...prev, ...parsed }));
        }
      }
    } catch {
      /* ignore */
    }
    loaded.current = true;
  }, [storageKey]);

  // Persist on change (after initial load)
  useEffect(() => {
    if (!loaded.current || typeof window === "undefined") return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      /* ignore */
    }
  }, [state, storageKey]);

  const patch = (p: Partial<T>) => setState((s) => ({ ...s, ...p }));
  const reset = () => {
    setState(initial);
    if (typeof window !== "undefined") localStorage.removeItem(storageKey);
  };
  return [state, patch, reset];
}