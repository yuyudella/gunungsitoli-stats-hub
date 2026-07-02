import { useEffect, useState } from "react";

const KEY = "baga:bookmarks:kegiatan";

function read(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function write(ids: string[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(ids));
  window.dispatchEvent(new Event("baga:bookmarks-changed"));
}

export function useBookmarks() {
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    setIds(read());
    const handler = () => setIds(read());
    window.addEventListener("baga:bookmarks-changed", handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("baga:bookmarks-changed", handler);
      window.removeEventListener("storage", handler);
    };
  }, []);
  return {
    ids,
    has: (id: string) => ids.includes(id),
    toggle: (id: string) => {
      const next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
      write(next);
      setIds(next);
      return next.includes(id);
    },
  };
}