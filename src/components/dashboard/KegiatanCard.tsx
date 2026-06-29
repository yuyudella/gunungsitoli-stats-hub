import { Link } from "@tanstack/react-router";
import { Calendar, MapPin, User, Users, ArrowRight, CalendarClock } from "lucide-react";
import { cn } from "@/lib/utils";
import type { DashboardKegiatan } from "@/lib/dashboard.functions";

export function statusTone(status: string) {
  const s = status.toLowerCase();
  if (s === "selesai") return "bg-success/15 text-success border-success/30";
  if (s === "terlambat") return "bg-destructive/15 text-destructive border-destructive/30";
  if (s === "berjalan" || s === "sedang berjalan") return "bg-accent/15 text-accent border-accent/30";
  if (s === "monitoring") return "bg-primary/10 text-primary border-primary/30";
  if (s === "perencanaan" || s === "belum dimulai") return "bg-warning/20 text-warning-foreground border-warning/40";
  return "bg-muted text-muted-foreground border-border";
}

export function KegiatanCard({ k }: { k: DashboardKegiatan }) {
  const pct = k.persentase;
  const level = k.level_wilayah || "Wilayah";
  return (
    <article className="group rounded-2xl border border-border bg-card p-5 shadow-soft transition hover:-translate-y-0.5 hover:shadow-soft-lg">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-base font-semibold text-foreground">{k.nama}</h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><User className="h-3.5 w-3.5" /> {k.penanggung_jawab}</span>
            {k.tahun && <span className="inline-flex items-center gap-1.5"><CalendarClock className="h-3.5 w-3.5" /> {k.tahun}</span>}
          </p>
        </div>
        <span className={cn("shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold", statusTone(k.status))}>
          {k.status}
        </span>
      </div>
      <div className="mt-4">
        <div className="flex items-baseline justify-between text-xs text-muted-foreground">
          <span>Progress</span>
          <span className="font-semibold text-foreground">{k.has_target ? `${pct}%` : "Belum ada target"}</span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-[width] duration-700"
            style={{ width: `${k.has_target ? pct : 0}%` }}
          />
        </div>
        <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
          <span>Realisasi <span className="font-semibold text-foreground">{k.realisasi.toLocaleString("id-ID")}</span></span>
          <span>Target <span className="font-semibold text-foreground">{k.has_target ? k.target.toLocaleString("id-ID") : "—"}</span></span>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
        <Meta icon={<Calendar className="h-3.5 w-3.5" />} label="Deadline" value={k.deadline ? formatDate(k.deadline) : "—"} />
        <Meta icon={<MapPin className="h-3.5 w-3.5" />} label={level} value={`${k.jumlah_wilayah} ${level}`} />
        <Meta icon={<Users className="h-3.5 w-3.5" />} label="Petugas" value={`${k.jumlah_petugas}`} />
      </div>
      <div className="mt-4 flex justify-end">
        <Link
          to="/kegiatan/$id"
          params={{ id: k.id }}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/10"
        >
          Lihat Detail <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>
      {k.last_update && (
        <p className="mt-2 text-[10px] text-muted-foreground">
          Update terakhir: {new Date(k.last_update).toLocaleString("id-ID")}
        </p>
      )}
    </article>
  );
}

function Meta({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-lg bg-muted/50 px-2 py-1.5">
      <p className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-muted-foreground">
        {icon} {label}
      </p>
      <p className="mt-0.5 truncate text-xs font-semibold text-foreground">{value}</p>
    </div>
  );
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}