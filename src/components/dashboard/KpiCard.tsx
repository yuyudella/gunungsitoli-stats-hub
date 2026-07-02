import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { CounterAnimation } from "./CounterAnimation";
import { cn } from "@/lib/utils";

interface KpiCardProps {
  label: string;
  value: number | string;
  icon: LucideIcon;
  tone?: "primary" | "accent" | "success" | "warning" | "destructive" | "muted";
  hint?: string;
  onClick?: () => void;
  footer?: ReactNode;
}

const TONES: Record<NonNullable<KpiCardProps["tone"]>, string> = {
  primary: "bg-primary/10 text-primary",
  accent: "bg-accent/15 text-accent",
  success: "bg-success/15 text-success",
  warning: "bg-warning/20 text-warning-foreground",
  destructive: "bg-destructive/15 text-destructive",
  muted: "bg-muted text-muted-foreground",
};

export function KpiCard({ label, value, icon: Icon, tone = "primary", hint, onClick, footer }: KpiCardProps) {
  const isNumber = typeof value === "number";
  const clickable = typeof onClick === "function";
  return (
    <div
      role={clickable ? "button" : undefined}
      tabIndex={clickable ? 0 : undefined}
      onClick={onClick}
      onKeyDown={(e) => {
        if (!clickable) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick?.();
        }
      }}
      className={cn(
        "group relative overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-soft transition duration-200",
        "hover:-translate-y-0.5 hover:shadow-soft-lg hover:border-primary/40",
        clickable && "cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-foreground">
            {isNumber ? <CounterAnimation value={value} /> : value}
          </p>
          {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
        </div>
        <div className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-xl transition-transform duration-200 group-hover:scale-110", TONES[tone])}>
          <Icon className="h-5 w-5 transition-transform duration-200" />
        </div>
      </div>
      {footer && <div className="mt-3">{footer}</div>}
    </div>
  );
}