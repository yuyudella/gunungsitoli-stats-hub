import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  ArrowLeft, ClipboardList, Inbox, MapPin, Users, CalendarClock,
  Activity, RefreshCw, AlertCircle, History, Clock, ChevronDown,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { statusTone } from "@/components/dashboard/KegiatanCard";
import { EmptyState } from "@/components/common/EmptyState";
import { getKegiatanDetail } from "@/lib/dashboard.functions";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

export const Route = createFileRoute("/kegiatan/$id")({
  head: ({ params }) => ({
    meta: [
      { title: `Detail Kegiatan — BAGA` },
      { name: "description", content: `Detail kegiatan ${params.id} BPS Kota Gunungsitoli.` },
    ],
  }),
  component: KegiatanDetailPage,
});

function fmtDate(d: string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}
function fmtDateTime(d: string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function KegiatanDetailPage() {
  const { id } = Route.useParams();
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["kegiatan-detail", id],
    queryFn: () => getKegiatanDetail({ data: { id } }),
  });

  const [tab, setTab] = useState<string>("wilayah");
  const [selectedWilayah, setSelectedWilayah] = useState<string | null>(null);
  const [selectedPetugas, setSelectedPetugas] = useState<string | null>(null);

  if (isLoading) return <DetailSkeleton />;
  if (isError) {
    return (
      <div className="animate-fade-up">
        <PageHeader title="Detail Kegiatan" icon={<ClipboardList className="h-5 w-5" />} />
        <div className="flex items-start gap-3 rounded-2xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4" />
          <div>
            <p className="font-semibold">Gagal memuat detail kegiatan.</p>
            <p className="mt-1 text-xs">{(error as Error)?.message ?? "Terjadi kesalahan tidak diketahui."}</p>
          </div>
        </div>
      </div>
    );
  }

  const k = data?.kegiatan ?? null;
  const wilayah = data?.wilayah ?? [];
  const petugas = data?.petugas ?? [];
  const history = data?.syncHistory ?? [];

  if (!k) {
    return (
      <div className="animate-fade-up">
        <PageHeader title="Detail Kegiatan" icon={<ClipboardList className="h-5 w-5" />} actions={
          <Button asChild variant="outline"><Link to="/kegiatan"><ArrowLeft className="mr-2 h-4 w-4" /> Kembali</Link></Button>
        }/>
        <EmptyState
          icon={Inbox}
          title="Kegiatan tidak ditemukan"
          description="Spreadsheet mungkin telah diarsipkan atau belum disinkron."
          action={<Link to="/sinkronisasi" className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"><RefreshCw className="h-4 w-4" /> Sinkronkan Sekarang</Link>}
        />
      </div>
    );
  }

  const level = k.level_wilayah || "Wilayah";
  const wilayahWithStatus = wilayah.map((w) => {
    const t = Number(w.target ?? 0);
    const r = Number(w.realisasi ?? 0);
    const pct = t > 0 ? Math.min(100, Math.round((r / t) * 100)) : 0;
    const past = k.deadline ? new Date(k.deadline).getTime() < Date.now() : false;
    let status = t > 0 && r >= t ? "Selesai" : r > 0 ? "Berjalan" : "Belum Dimulai";
    if (past && status !== "Selesai") status = "Terlambat";
    return { nama: w.nama_wilayah ?? "—", target: t, realisasi: r, pct, status, last_update: w.last_update };
  }).sort((a, b) => b.pct - a.pct);

  const petugasAgg = aggregatePetugas(petugas);

  const syncTerakhir = history[0] ? fmtDateTime(history[0].waktu) : "—";

  const selectedW = selectedWilayah ? wilayahWithStatus.find((w) => w.nama === selectedWilayah) : null;
  const petugasOnSelectedWilayah = selectedWilayah
    ? petugas.filter((p) => (p.wilayah_tugas ?? "").toLowerCase().includes(selectedWilayah.toLowerCase()))
        .map((p) => p.nama_petugas).filter(Boolean)
    : [];

  const selectedP = selectedPetugas ? petugasAgg.find((p) => p.nama === selectedPetugas) : null;

  return (
    <div className="animate-fade-up space-y-8">
      <PageHeader
        title={k.nama}
        description={`Tahun ${k.tahun ?? "—"} • PJ ${k.penanggung_jawab}`}
        icon={<ClipboardList className="h-5 w-5" />}
        actions={
          <div className="flex items-center gap-2">
            <span className={cn("rounded-full border px-3 py-1 text-xs font-semibold", statusTone(k.status))}>{k.status}</span>
            <Button asChild variant="outline" size="sm">
              <Link to="/kegiatan"><ArrowLeft className="mr-1.5 h-4 w-4" /> Kembali</Link>
            </Button>
          </div>
        }
      />

      {/* Ringkasan 6 kartu */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <SummaryCard icon={Activity} label="Progress" value={k.has_target ? `${k.persentase}%` : "—"} />
        <SummaryCard icon={ClipboardList} label="Realisasi" value={k.has_target ? `${k.realisasi.toLocaleString("id-ID")} / ${k.target.toLocaleString("id-ID")}` : k.realisasi.toLocaleString("id-ID")} />
        <SummaryCard icon={MapPin} label={`Jumlah ${level}`} value={k.jumlah_wilayah.toLocaleString("id-ID")} />
        <SummaryCard icon={Users} label="Jumlah Petugas" value={k.jumlah_petugas.toLocaleString("id-ID")} />
        <SummaryCard icon={CalendarClock} label="Deadline" value={fmtDate(k.deadline)} />
        <SummaryCard icon={History} label="Sinkronisasi Terakhir" value={syncTerakhir} />
      </section>

      {/* Progress Utama */}
      <section className="rounded-2xl border border-border bg-card p-6 shadow-soft">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Progress Kegiatan</h2>
          <span className="text-4xl font-bold tabular-nums text-foreground">{k.has_target ? `${k.persentase}%` : "—"}</span>
        </div>
        <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-[width] duration-500"
            style={{ width: `${k.has_target ? k.persentase : 0}%` }}
          />
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          {k.has_target
            ? <>{k.realisasi.toLocaleString("id-ID")} dari {k.target.toLocaleString("id-ID")} target telah direalisasikan.</>
            : "Belum ada target yang tercatat untuk kegiatan ini."}
        </p>
      </section>

      {/* Monitoring Tabs */}
      <Tabs value={tab} onValueChange={(v) => { setTab(v); setSelectedWilayah(null); setSelectedPetugas(null); }} className="w-full">
        <TabsList className="h-10">
          <TabsTrigger value="wilayah">{level} ({wilayah.length})</TabsTrigger>
          <TabsTrigger value="petugas">Petugas ({petugasAgg.length})</TabsTrigger>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
          <TabsTrigger value="riwayat">Riwayat Sinkronisasi</TabsTrigger>
        </TabsList>

        {/* Tab Wilayah */}
        <TabsContent value="wilayah" className="mt-6 space-y-4">
          {wilayahWithStatus.length === 0 ? (
            <EmptyState icon={MapPin} title={`Belum ada data ${level}`} description="Data akan muncul setelah sinkronisasi berhasil." />
          ) : (
            <section className="rounded-2xl border border-border bg-card p-6 shadow-soft">
              <h3 className="text-sm font-semibold text-foreground">Progress per {level}</h3>
              <p className="mt-1 text-xs text-muted-foreground">Klik salah satu {level.toLowerCase()} untuk melihat detail.</p>
              <ul className="mt-5 space-y-2">
                {wilayahWithStatus.map((w) => {
                  const active = selectedWilayah === w.nama;
                  return (
                    <li key={w.nama}>
                      <button
                        type="button"
                        onClick={() => setSelectedWilayah(active ? null : w.nama)}
                        className={cn(
                          "group w-full rounded-xl border px-4 py-3 text-left transition duration-200 hover:border-primary/40 hover:bg-muted/40",
                          active ? "border-primary/50 bg-primary/5" : "border-border bg-background",
                        )}
                      >
                        <div className="flex items-center gap-4">
                          <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{w.nama}</span>
                          <div className="hidden h-2 w-56 shrink-0 overflow-hidden rounded-full bg-muted sm:block">
                            <div className="h-full rounded-full bg-gradient-to-r from-primary to-accent" style={{ width: `${w.pct}%` }} />
                          </div>
                          <span className="w-12 shrink-0 text-right text-sm font-semibold tabular-nums">{w.pct}%</span>
                          <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", active && "rotate-180")} />
                        </div>
                      </button>
                      {active && selectedW && (
                        <div className="mt-2 rounded-xl border border-border bg-muted/20 p-4 text-sm">
                          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            <DetailField label="Nama" value={selectedW.nama} />
                            <DetailField label="Progress" value={`${selectedW.pct}%`} />
                            <DetailField label="Realisasi" value={selectedW.realisasi.toLocaleString("id-ID")} />
                            <DetailField label="Target" value={selectedW.target.toLocaleString("id-ID")} />
                          </div>
                          <div className="mt-4">
                            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Petugas yang bertugas</p>
                            {petugasOnSelectedWilayah.length === 0 ? (
                              <p className="mt-2 text-sm italic text-muted-foreground">Tidak ada petugas yang tercatat.</p>
                            ) : (
                              <ul className="mt-2 flex flex-wrap gap-2">
                                {petugasOnSelectedWilayah.map((n, i) => (
                                  <li key={i} className="rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-foreground">{n}</li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </TabsContent>

        {/* Tab Petugas */}
        <TabsContent value="petugas" className="mt-6 space-y-4">
          {petugasAgg.length === 0 ? (
            <EmptyState icon={Users} title="Belum ada data petugas" description="Data akan muncul setelah sinkronisasi berhasil." />
          ) : (
            <section className="rounded-2xl border border-border bg-card shadow-soft">
              <div className="overflow-x-auto">
                <table className="w-full table-fixed text-sm">
                  <colgroup>
                    <col style={{ width: "40%" }} />
                    <col style={{ width: "28%" }} />
                    <col style={{ width: "16%" }} />
                    <col style={{ width: "16%" }} />
                  </colgroup>
                  <thead>
                    <tr className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                      <th className="h-11 px-4 text-left font-medium">Nama Petugas</th>
                      <th className="h-11 px-4 text-left font-medium">Progress</th>
                      <th className="h-11 px-4 text-right font-medium">Jumlah Wilayah</th>
                      <th className="h-11 px-4 text-left font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {petugasAgg.map((p) => {
                      const active = selectedPetugas === p.nama;
                      return (
                        <tr
                          key={p.nama}
                          onClick={() => setSelectedPetugas(active ? null : p.nama)}
                          className={cn("h-14 cursor-pointer border-b border-border align-middle transition-colors hover:bg-muted/50", active && "bg-primary/5")}
                        >
                          <td className="truncate px-4 font-medium text-foreground">{p.nama}</td>
                          <td className="px-4">
                            <div className="flex items-center gap-3">
                              <div className="h-2 w-40 overflow-hidden rounded-full bg-muted">
                                <div className="h-full rounded-full bg-gradient-to-r from-primary to-accent" style={{ width: `${p.pct}%` }} />
                              </div>
                              <span className="w-10 text-xs font-semibold tabular-nums">{p.pct}%</span>
                            </div>
                          </td>
                          <td className="px-4 text-right tabular-nums">{p.wilayahCount}</td>
                          <td className="px-4">
                            <span className={cn("inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold", statusTone(p.status))}>{p.status}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {selectedP && (
                <div className="border-t border-border bg-muted/20 p-5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h4 className="text-sm font-semibold text-foreground">Wilayah dikerjakan oleh {selectedP.nama}</h4>
                    <span className="text-xs text-muted-foreground">{selectedP.wilayahCount} wilayah</span>
                  </div>
                  {selectedP.wilayah.length === 0 ? (
                    <p className="mt-3 text-sm italic text-muted-foreground">Tidak ada wilayah yang tercatat.</p>
                  ) : (
                    <ul className="mt-3 space-y-2">
                      {selectedP.wilayah.map((wn) => {
                        const w = wilayahWithStatus.find((x) => x.nama.toLowerCase() === wn.toLowerCase() || wn.toLowerCase().includes(x.nama.toLowerCase()));
                        const pct = w?.pct ?? 0;
                        return (
                          <li key={wn} className="flex items-center gap-3 rounded-lg border border-border bg-background px-3 py-2 text-sm">
                            <span className="min-w-0 flex-1 truncate">{wn}</span>
                            <div className="h-1.5 w-40 shrink-0 overflow-hidden rounded-full bg-muted">
                              <div className="h-full rounded-full bg-gradient-to-r from-primary to-accent" style={{ width: `${pct}%` }} />
                            </div>
                            <span className="w-10 shrink-0 text-right text-xs font-semibold tabular-nums">{pct}%</span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
            </section>
          )}
        </TabsContent>

        {/* Tab Timeline */}
        <TabsContent value="timeline" className="mt-6">
          <section className="rounded-2xl border border-border bg-card p-6 shadow-soft">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">Timeline Kegiatan</h3>
            </div>
            <ol className="relative mt-6 space-y-6 border-l-2 border-border pl-6">
              <TimelineItem dotClass="bg-primary" title="Kegiatan dibuat" subtitle={fmtDate(k.tanggal_mulai) === "—" ? "Belum tercatat" : fmtDate(k.tanggal_mulai)} />
              {history.length > 0 && (
                <TimelineItem dotClass="bg-accent" title="Sinkronisasi terakhir" subtitle={syncTerakhir} />
              )}
              <TimelineItem
                dotClass={cn(k.status === "Terlambat" ? "bg-destructive" : k.status === "Selesai" ? "bg-success" : "bg-muted-foreground")}
                title={`Status saat ini: ${k.status}`}
                subtitle={k.has_target ? `Progress ${k.persentase}%` : "Tanpa target tercatat"}
              />
              <TimelineItem dotClass="bg-success" title="Target selesai" subtitle={fmtDate(k.deadline) === "—" ? "Belum tercatat" : fmtDate(k.deadline)} />
            </ol>
          </section>
        </TabsContent>

        {/* Tab Riwayat Sinkronisasi */}
        <TabsContent value="riwayat" className="mt-6">
          <section className="rounded-2xl border border-border bg-card shadow-soft">
            {history.length === 0 ? (
              <div className="p-6"><p className="text-sm text-muted-foreground">Belum ada riwayat sinkronisasi untuk kegiatan ini.</p></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full table-fixed text-sm">
                  <colgroup>
                    <col style={{ width: "35%" }} />
                    <col style={{ width: "20%" }} />
                    <col style={{ width: "20%" }} />
                    <col style={{ width: "25%" }} />
                  </colgroup>
                  <thead>
                    <tr className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                      <th className="h-11 px-4 text-left font-medium">Tanggal</th>
                      <th className="h-11 px-4 text-left font-medium">Durasi</th>
                      <th className="h-11 px-4 text-left font-medium">Status</th>
                      <th className="h-11 px-4 text-left font-medium">Keterangan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((h, i) => {
                      const ok = h.status === "success";
                      return (
                        <tr key={i} className="h-14 border-b border-border align-middle">
                          <td className="px-4 text-foreground">{fmtDateTime(h.waktu)}</td>
                          <td className="px-4 tabular-nums text-muted-foreground">{h.durasi_ms != null ? `${(h.durasi_ms / 1000).toFixed(2)}s` : "—"}</td>
                          <td className="px-4">
                            <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold", ok ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive")}>
                              {ok ? "Berhasil" : "Gagal"}
                            </span>
                          </td>
                          <td className="truncate px-4 text-xs text-muted-foreground">{h.pesan_error ?? (ok ? "Sinkronisasi berhasil" : "—")}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function SummaryCard({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-soft transition duration-200 hover:border-primary/30 hover:shadow-md">
      <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
        <Icon className="h-3.5 w-3.5" /> {label}
      </p>
      <p className="mt-2 truncate text-xl font-bold text-foreground">{value}</p>
    </div>
  );
}

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-semibold text-foreground">{value}</p>
    </div>
  );
}

function TimelineItem({ dotClass, title, subtitle }: { dotClass: string; title: string; subtitle: string }) {
  return (
    <li className="relative">
      <span className={cn("absolute -left-[31px] top-1 h-3.5 w-3.5 rounded-full ring-4 ring-card", dotClass)} />
      <p className="text-sm font-semibold text-foreground">{title}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
    </li>
  );
}

function DetailSkeleton() {
  return (
    <div className="animate-fade-up space-y-8">
      <Skeleton className="h-14 w-96" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
      </div>
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-10 w-96" />
      <Skeleton className="h-96 w-full" />
    </div>
  );
}

interface PetugasAgg {
  nama: string;
  wilayahCount: number;
  target: number;
  realisasi: number;
  pct: number;
  status: string;
  wilayah: string[];
  lastUpdate: string | null;
}

function aggregatePetugas(
  rows: Array<{
    nama_petugas: string | null; wilayah_tugas: string | null; target: number | null;
    realisasi: number | null; status: string | null; tanggal_update: string | null;
  }>,
): PetugasAgg[] {
  const map = new Map<string, PetugasAgg>();
  for (const r of rows) {
    const nm = (r.nama_petugas ?? "").trim();
    if (!nm) continue;
    const cur = map.get(nm) ?? {
      nama: nm, wilayahCount: 0, target: 0, realisasi: 0, pct: 0,
      status: "", wilayah: [], lastUpdate: null,
    };
    cur.target += Number(r.target ?? 0);
    cur.realisasi += Number(r.realisasi ?? 0);
    const wt = (r.wilayah_tugas ?? "").trim();
    if (wt && !cur.wilayah.includes(wt)) {
      cur.wilayah.push(wt);
      cur.wilayahCount++;
    }
    if (r.tanggal_update) {
      const t = new Date(r.tanggal_update).getTime();
      if (!cur.lastUpdate || t > new Date(cur.lastUpdate).getTime()) cur.lastUpdate = r.tanggal_update;
    }
    map.set(nm, cur);
  }
  const out = Array.from(map.values()).map((p) => {
    const pct = p.target > 0 ? Math.min(100, Math.round((p.realisasi / p.target) * 100)) : 0;
    const status = p.target > 0 && p.realisasi >= p.target ? "Selesai" : p.realisasi > 0 ? "Berjalan" : "Belum Dimulai";
    return { ...p, pct, status };
  });
  out.sort((a, b) => b.pct - a.pct);
  return out;
}
