import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { TabsList } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

/**
 * Single-line tab strip: never wraps, scrolls horizontally (wheel / trackpad /
 * touch) and shows arrow buttons when the content overflows.
 */
export function ScrollableTabsList({
  children,
  className,
  activeValue,
}: {
  children: ReactNode;
  className?: string;
  activeValue?: string;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const update = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 2);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [update, children]);

  // Keep the active tab visible.
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || !activeValue) return;
    const active = el.querySelector<HTMLElement>('[data-state="active"]');
    active?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }, [activeValue]);

  // Vertical wheel → horizontal scroll.
  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = scrollerRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      el.scrollLeft += e.deltaY;
    }
  };

  const nudge = (dir: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(120, el.clientWidth * 0.7), behavior: "smooth" });
  };

  return (
    <div className={cn("relative flex min-w-0 items-center gap-1", className)}>
      {canLeft && (
        <button
          type="button"
          aria-label="Geser tab ke kiri"
          onClick={() => nudge(-1)}
          className="shrink-0 rounded-md border border-border bg-background p-1 text-muted-foreground transition hover:bg-muted"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      )}
      <div
        ref={scrollerRef}
        onScroll={update}
        onWheel={onWheel}
        className="min-w-0 flex-1 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <TabsList className="w-max flex-nowrap">{children}</TabsList>
      </div>
      {canRight && (
        <button
          type="button"
          aria-label="Geser tab ke kanan"
          onClick={() => nudge(1)}
          className="shrink-0 rounded-md border border-border bg-background p-1 text-muted-foreground transition hover:bg-muted"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}