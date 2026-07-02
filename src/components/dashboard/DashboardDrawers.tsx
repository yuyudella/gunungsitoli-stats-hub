import { useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { statusTone } from "@/components/dashboard/KegiatanCard";
import {
  AlertTriangle,
  Activity,
  MapPin,
  Users,
  CheckCircle2,
  Clock,
  RefreshCw,
  ChevronRight,
  Search,
} from "lucide-react";
import type { DashboardData, DashboardKegiatan } from "@/lib/dashboard.functions";
import type { WilayahAggregate } from "@/lib/wilayah.functions";
import { cn } from "@/lib/utils";

function fmtDate(d: string | null) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}

function DrawerShell({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 p-0 sm:max-w-[520px]"
      >
        <SheetHeader className="border-b border-border px-5 py-4">
          <SheetTitle className="text-base font-semibold">{title}</SheetTitle>
          {description && (
            <SheetDescription className="text-xs">{description}</SheetDescription>
          )}
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
      </SheetContent>
    </Sheet>
  );
}

/* ============ 1. KEGIATAN AKTIF ============ */
export function KegiatanAktifDrawer({
  open,
  onOpenChange,
  data,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  data?: DashboardData;
}) {
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const items = (data?.kegiatan ?? []).filter(
      (k) => k.status === "Berjalan" || k.status === "Terlambat",
    );
    items.sort((a, b) => {
      const rank = (s: string) => (s === "Terlambat" ? 0 : s === "Berjalan" ? 1 : 2);
      const d = rank(a.status) - rank(b.status);
      if (d !== 0) return d;
      return b.persentase - a.persentase;
    });
    const needle = q.trim().toLowerCase();
    return needle ? items.filter((k) => k.nama.toLowerCase().includes(needle)) : items;
  }, [data, q]);

  return (
    <DrawerShell
      open={open}
      onOpenChange={onOpenChange}
      title="Kegiatan Aktif"
      description={`${list.length} kegiatan berjalan / terlambat`}
    >
      <SearchBox value={q} onChange={setQ} placeholder="Cari kegiatan…" />
      <ul className="mt-3 space-y-2">
        {list.length === 0 && <EmptyLine text="Tidak ada kegiatan aktif." />}
        {list.map((k) => (
          <li key={k.id}>
            <Link
              to="/kegiatan/$id"
              params={{ id: k.id }}
              onClick={() => onOpenChange(false)}
              className="group block rounded-lg border border-border bg-card p-3 transition hover:border-primary/40 hover:shadow-soft"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="line-clamp-2 flex-1 text-sm font-semibold text-foreground group-hover:text-primary">
                  {k.nama}
                </p>
                <span className={cn("shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold", statusTone(k.status))}>
                  {k.status}
                </span>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      "h-full rounded-full",
                      k.status === "Terlambat" ? "bg-destructive" : "bg-primary",
                    )}
                    style={{ width: `${k.persentase}%` }}
                  />
                </div>
                <span className="w-10 text-right text-[11px] font-semibold tabular-nums">{k.persentase}%</span>
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" /> {fmtDate(k.deadline)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3" /> {k.level_wilayah || "—"}
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </DrawerShell>
  );
}

/* ============ 2. PROGRESS WILAYAH ============ */
export type WilayahLevel = "Kecamatan" | "Desa" | "SLS";

export function useWilayahByLevel(wilayah: WilayahAggregate[] | undefined, level: WilayahLevel) {
  return useMemo(() => {
    const all = wilayah ?? [];
    return all.filter((w) => w.level === level);
  }, [wilayah, level]);
}

export function ProgressWilayahDrawer({
  open,
  onOpenChange,
  wilayah,
  level,
  onLevelChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  wilayah?: WilayahAggregate[];
  level: WilayahLevel;
  onLevelChange: (l: WilayahLevel) => void;
}) {
  const navigate = useNavigate();
  const filtered = useWilayahByLevel(wilayah, level);
  const [q, setQ] = useState("");
  const rata = filtered.length
    ? Math.round(filtered.reduce((a, b) => a + b.progres, 0) / filtered.length)
    : 0;
  const sorted = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const base = needle ? filtered.filter((w) => w.nama.toLowerCase().includes(needle)) : filtered;
    return [...base].sort((a, b) => b.progres - a.progres);
  }, [filtered, q]);

  const openWilayah = (nama: string) => {
    onOpenChange(false);
    navigate({ to: "/wilayah", search: { level, q: nama } as never });
  };

  return (
    <DrawerShell
      open={open}
      onOpenChange={onOpenChange}
      title="Progress Wilayah"
      description={`Rata-rata progres level ${level}: ${rata}%`}
    >
      <div className="mb-3">
        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Level Wilayah</label>
        <Select value={level} onValueChange={(v) => onLevelChange(v as WilayahLevel)}>
          <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="Kecamatan">Kecamatan</SelectItem>
            <SelectItem value="Desa">Desa</SelectItem>
            <SelectItem value="SLS">SLS</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <SearchBox value={q} onChange={setQ} placeholder={`Cari ${level.toLowerCase()}…`} />

      <ul className="mt-3 space-y-1.5">
        {sorted.length === 0 && <EmptyLine text="Belum ada data wilayah." />}
        {sorted.map((w) => (
          <WilayahRow key={`${w.level}-${w.nama}`} w={w} onClick={() => openWilayah(w.nama)} />
        ))}
      </ul>
    </DrawerShell>
  );
}

function WilayahRow({ w, onClick, lowlight }: { w: WilayahAggregate; onClick: () => void; lowlight?: boolean }) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="flex w-full items-center gap-3 rounded-lg border border-border bg-card px-3 py-2 text-left transition hover:border-primary/40 hover:shadow-soft"
      >
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">{w.nama}</p>
          <p className="text-[11px] text-muted-foreground">{w.level} · {w.jumlah_kegiatan} kegiatan</p>
        </div>
        <div className="w-24">
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className={cn(
                "h-full rounded-full",
                lowlight ? "bg-destructive" : w.progres >= 80 ? "bg-success" : w.progres >= 40 ? "bg-primary" : "bg-destructive",
              )}
              style={{ width: `${w.progres}%` }}
            />
          </div>
          <p className="mt-0.5 text-right text-[11px] font-semibold tabular-nums">{w.progres}%</p>
        </div>
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
      </button>
    </li>
  );
}

/* ============ 3. PETUGAS AKTIF ============ */
export function PetugasAktifDrawer({
  open,
  onOpenChange,
  data,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  data?: DashboardData;
}) {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  const list = data?.kegiatan ?? [];

  const petugas = useMemo(() => {
    type P = { nama: string; totalPct: number; count: number };
    const map = new Map<string, P>();
    for (const k of list) {
      for (const n of k.petugas_names) {
        const cur = map.get(n) ?? { nama: n, totalPct: 0, count: 0 };
        cur.totalPct += k.persentase;
        cur.count += 1;
        map.set(n, cur);
      }
    }
    const arr = Array.from(map.values()).map((p) => ({
      nama: p.nama,
      jumlahKegiatan: p.count,
      progress: p.count > 0 ? Math.round(p.totalPct / p.count) : 0,
    }));
    const needle = q.trim().toLowerCase();
    const base = needle ? arr.filter((p) => p.nama.toLowerCase().includes(needle)) : arr;
    return base.sort((a, b) => b.progress - a.progress);
  }, [list, q]);

  const petugasKegiatan = useMemo(() => {
    if (!selected) return [];
    return list
      .filter((k) => k.petugas_names.includes(selected))
      .sort((a, b) => b.persentase - a.persentase);
  }, [list, selected]);

  const close = () => {
    setSelected(null);
    setQ("");
    onOpenChange(false);
  };

  return (
    <DrawerShell
      open={open}
      onOpenChange={(v) => {
        if (!v) setSelected(null);
        onOpenChange(v);
      }}
      title={selected ? selected : "Petugas Aktif"}
      description={
        selected
          ? `${petugasKegiatan.length} kegiatan aktif`
          : `${petugas.length} petugas terdaftar`
      }
    >
      {selected ? (
        <>
          <button
            type="button"
            onClick={() => setSelected(null)}
            className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            ← Kembali ke daftar petugas
          </button>
          <ul className="space-y-2">
            {petugasKegiatan.length === 0 && <EmptyLine text="Tidak ada kegiatan aktif." />}
            {petugasKegiatan.map((k) => (
              <li key={k.id}>
                <Link
                  to="/kegiatan/$id"
                  params={{ id: k.id }}
                  onClick={close}
                  className="group block rounded-lg border border-border bg-card p-3 transition hover:border-primary/40 hover:shadow-soft"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="line-clamp-2 flex-1 text-sm font-semibold text-foreground group-hover:text-primary">{k.nama}</p>
                    <span className={cn("shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold", statusTone(k.status))}>{k.status}</span>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${k.persentase}%` }} />
                    </div>
                    <span className="w-10 text-right text-[11px] font-semibold tabular-nums">{k.persentase}%</span>
                  </div>
                  <div className="mt-2 flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Clock className="h-3 w-3" /> {fmtDate(k.deadline)}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <SearchBox value={q} onChange={setQ} placeholder="Cari petugas…" />
          <ul className="mt-3 space-y-1.5">
            {petugas.length === 0 && <EmptyLine text="Belum ada data petugas." />}
            {petugas.map((p) => (
              <li key={p.nama}>
                <button
                  type="button"
                  onClick={() => setSelected(p.nama)}
                  className="flex w-full items-center gap-3 rounded-lg border border-border bg-card px-3 py-2 text-left transition hover:border-primary/40 hover:shadow-soft"
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary/10 text-[11px] font-bold text-primary">
                    {p.nama.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">{p.nama}</p>
                    <p className="text-[11px] text-muted-foreground">{p.jumlahKegiatan} kegiatan aktif</p>
                  </div>
                  <div className="w-20">
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn(
                          "h-full rounded-full",
                          p.progress >= 80 ? "bg-success" : p.progress >= 40 ? "bg-primary" : "bg-destructive",
                        )}
                        style={{ width: `${p.progress}%` }}
                      />
                    </div>
                    <p className="mt-0.5 text-right text-[11px] font-semibold tabular-nums">{p.progress}%</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </DrawerShell>
  );
}

/* ============ 4. PROGRESS KESELURUHAN ============ */
export function ProgressKeseluruhanDrawer({
  open,
  onOpenChange,
  data,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  data?: DashboardData;
}) {
  const [q, setQ] = useState("");
  const items = useMemo(() => {
    const list = data?.kegiatan ?? [];
    const needle = q.trim().toLowerCase();
    const base = needle ? list.filter((k) => k.nama.toLowerCase().includes(needle)) : list;
    return [...base].sort((a, b) => b.persentase - a.persentase);
  }, [data, q]);

  return (
    <DrawerShell
      open={open}
      onOpenChange={onOpenChange}
      title="Progress Keseluruhan"
      description={`${items.length} kegiatan diurutkan progres tertinggi`}
    >
      <SearchBox value={q} onChange={setQ} placeholder="Cari kegiatan…" />
      <ul className="mt-3 space-y-2">
        {items.length === 0 && <EmptyLine text="Belum ada kegiatan." />}
        {items.map((k) => (
          <li key={k.id}>
            <Link
              to="/kegiatan/$id"
              params={{ id: k.id }}
              onClick={() => onOpenChange(false)}
              className="group block rounded-lg border border-border bg-card p-3 transition hover:border-primary/40 hover:shadow-soft"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="line-clamp-2 flex-1 text-sm font-semibold text-foreground group-hover:text-primary">{k.nama}</p>
                <span className={cn("shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold", statusTone(k.status))}>{k.status}</span>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      "h-full rounded-full",
                      k.persentase >= 80 ? "bg-success" : k.persentase >= 40 ? "bg-primary" : "bg-destructive",
                    )}
                    style={{ width: `${k.persentase}%` }}
                  />
                </div>
                <span className="w-10 text-right text-[11px] font-semibold tabular-nums">{k.persentase}%</span>
              </div>
              <div className="mt-2 flex items-center gap-1 text-[11px] text-muted-foreground">
                <Clock className="h-3 w-3" /> {fmtDate(k.deadline)}
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </DrawerShell>
  );
}

/* ============ 4. PERLU PERHATIAN ============ */
export function PerluPerhatianDrawer({
  open,
  onOpenChange,
  data,
  wilayah,
  syncFailed,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  data?: DashboardData;
  wilayah?: WilayahAggregate[];
  syncFailed?: number;
}) {
  const navigate = useNavigate();
  const list = data?.kegiatan ?? [];
  const terlambat = list.filter((k) => k.status === "Terlambat");
  const wilayahLow = (wilayah ?? []).filter((w) => w.progres < 40).slice(0, 6);
  // Petugas rendah — sederhana: turunkan dari kegiatan
  const petugasLow = useMemo(() => {
    const map = new Map<string, { total: number; count: number }>();
    for (const k of list) {
      for (const n of k.petugas_names) {
        const cur = map.get(n) ?? { total: 0, count: 0 };
        cur.total += k.persentase;
        cur.count += 1;
        map.set(n, cur);
      }
    }
    return Array.from(map.entries())
      .map(([nama, v]) => ({ nama, progress: v.count ? Math.round(v.total / v.count) : 0 }))
      .filter((p) => p.progress < 40)
      .sort((a, b) => a.progress - b.progress)
      .slice(0, 5);
  }, [list]);

  const close = () => onOpenChange(false);
  const go = (fn: () => void) => { close(); fn(); };

  return (
    <DrawerShell
      open={open}
      onOpenChange={onOpenChange}
      title="Perlu Perhatian"
      description="Item yang membutuhkan tindak lanjut segera"
    >
      <SectionTitle>Kegiatan Terlambat ({terlambat.length})</SectionTitle>
      {terlambat.length === 0 ? (
        <EmptyLine text="Tidak ada kegiatan terlambat." />
      ) : (
        <ul className="space-y-1.5">
          {terlambat.slice(0, 6).map((k) => (
            <li key={k.id}>
              <button
                type="button"
                onClick={() => go(() => navigate({ to: "/kegiatan/$id", params: { id: k.id } }))}
                className="flex w-full items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-left transition hover:bg-destructive/10"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">{k.nama}</p>
                  <p className="text-[11px] text-muted-foreground">Deadline {fmtDate(k.deadline)} · {k.persentase}%</p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      <SectionTitle>Petugas Progres Rendah ({petugasLow.length})</SectionTitle>
      <PetugasList list={petugasLow} tone="destructive" onClose={close} />

      <SectionTitle>Wilayah Progres Rendah ({wilayahLow.length})</SectionTitle>
      {wilayahLow.length === 0 ? (
        <EmptyLine text="Semua wilayah sudah baik." />
      ) : (
        <ul className="space-y-1.5">
          {wilayahLow.map((w) => (
            <WilayahRow
              key={`atn-${w.level}-${w.nama}`}
              w={w}
              lowlight
              onClick={() => go(() => navigate({ to: "/wilayah", search: { q: w.nama } as never }))}
            />
          ))}
        </ul>
      )}

      <SectionTitle>Sinkronisasi Gagal ({syncFailed ?? 0})</SectionTitle>
      {!syncFailed ? (
        <EmptyLine text="Semua sinkronisasi berhasil." />
      ) : (
        <button
          type="button"
          onClick={() => go(() => navigate({ to: "/sinkronisasi" }))}
          className="flex w-full items-center gap-2 rounded-lg border border-warning/30 bg-warning/5 px-3 py-2 text-left transition hover:bg-warning/10"
        >
          <RefreshCw className="h-4 w-4 text-warning-foreground" />
          <span className="text-sm">Lihat log sinkronisasi</span>
        </button>
      )}
    </DrawerShell>
  );
}

/* ============ helpers ============ */
function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-2 mt-5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
      {children}
    </h3>
  );
}
function EmptyLine({ text }: { text: string }) {
  return <p className="rounded-lg border border-dashed border-border bg-muted/30 px-3 py-4 text-center text-xs text-muted-foreground">{text}</p>;
}
function StatMini({ label, value, tone }: { label: string; value: number | string; tone: "primary" | "success" | "warning" | "muted" }) {
  const tones: Record<string, string> = {
    primary: "text-primary",
    success: "text-success",
    warning: "text-warning-foreground",
    muted: "text-foreground",
  };
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-lg font-bold tabular-nums", tones[tone])}>{value}</p>
    </div>
  );
}
function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-9 w-full rounded-md border border-border bg-background pl-8 pr-3 text-sm outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/30"
      />
    </div>
  );
}

// Untuk memuaskan tipe unused (bila diperlukan di masa depan)
export const _iconExports = { Activity, MapPin, Users, CheckCircle2, Clock, AlertTriangle };
export type { DashboardKegiatan };