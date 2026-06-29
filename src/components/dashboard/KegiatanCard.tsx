import { Link } from "@tanstack/react-router";
import { Calendar, MapPin, User, Users, ArrowRight } from "lucide-react";
import { statusTone, type Kegiatan } from "@/lib/dummy-data";
import { cn } from "@/lib/utils";

export function KegiatanCard({ k }: { k: Kegiatan }) {
  const pct = Math.min(100, Math.round((k.realisasi / k.target) * 100));
  return (
    <article className="group rounded-2xl border border-border bg-card p-5 shadow-soft transition hover:-translate-y-0.5 hover:shadow-soft-lg">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-base font-semibold text-foreground">{k.nama}</h3>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            <User className="h-3.5 w-3.5" /> {k.penanggungJawab}
          </p>
        </div>
        <span className={cn("shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold", statusTone(k.status))}>
          {k.status}
        </span>
      </div>
      <div className="mt-4">
        <div className="flex items-baseline justify-between text-xs text-muted-foreground">
          <span>Progress</span>
          <span className="font-semibold text-foreground">{pct}%</span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-[width] duration-700"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
          <span>Realisasi <span className="font-semibold text-foreground">{k.realisasi.toLocaleString("id-ID")}</span></span>
          <span>Target <span className="font-semibold text-foreground">{k.target.toLocaleString("id-ID")}</span></span>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
        <Meta icon={<Calendar className="h-3.5 w-3.5" />} label="Deadline" value={formatDate(k.deadline)} />
        <Meta icon={<MapPin className="h-3.5 w-3.5" />} label="Wilayah" value={`${k.jumlahWilayah}`} />
        <Meta icon={<Users className="h-3.5 w-3.5" />} label="Petugas" value={`${k.jumlahPetugas}`} />
      </div>
      <div className="mt-4 flex justify-end">
        <Link
          to="/detail-kegiatan/$id"
          params={{ id: k.id }}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/10"
        >
          Lihat Detail <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>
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