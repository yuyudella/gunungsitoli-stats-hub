import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  ArrowLeft, ClipboardList, Inbox, MapPin, Users, Target, TrendingUp,
  CalendarClock, Activity, RefreshCw, AlertCircle, CheckCircle2, AlertTriangle,
  Sparkles, History, Trophy, Flame, MinusCircle,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { statusTone } from "@/components/dashboard/KegiatanCard";
import { ProgressChart, type ProgressDatum } from "@/components/dashboard/ProgressChart";
import { StatusKegiatanChart } from "@/components/dashboard/Charts";
import { EmptyState } from "@/components/common/EmptyState";
import { getKegiatanDetail } from "@/lib/dashboard.functions";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

export const Route = createFileRoute("/kegiatan/$id")({
  head: ({ params }) => ({
    meta: [
      { title: `Detail Kegiatan — SIMOBPS` },
      { name: "description", content: `Detail kegiatan ${params.id} BPS Kota Gunungsitoli.` },
    ],
  }),
  component: KegiatanDetailPage,
});

function KegiatanDetailPage() {
  const { id } = Route.useParams();
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["kegiatan-detail", id],
    queryFn: () => getKegiatanDetail({ data: { id } }),
  });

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
    const status =
      t > 0 && r >= t ? "Selesai" : r > 0 ? "Berjalan" : "Belum Dimulai";
    return { ...w, _pct: pct, _status: status, _target: t, _realisasi: r };
  });
  const petugasAgg = aggregatePetugas(petugas);
  const statusDist = countStatus(wilayahWithStatus.map((w) => w._status), k.deadline);

  const wilayahData: ProgressDatum[] = wilayahWithStatus.map((w) => ({
    nama: w.nama_wilayah ?? "—",
    target: w._target,
    realisasi: w._realisasi,
    pct: w._pct,
    status: w._status,
  }));
  const petugasData: ProgressDatum[] = petugasAgg.map((p) => ({
    nama: p.nama,
    target: p.target,
    realisasi: p.realisasi,
    pct: p.pct,
    status: p.status,
  }));

  const sisaTarget = Math.max(0, k.target - k.realisasi);
  const deadlineDays = k.deadline
    ? Math.ceil((new Date(k.deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null;
  const insights = buildInsights({
    persentase: k.persentase,
    status: k.status,
    wilayah: wilayahWithStatus,
    petugas: petugasAgg,
    deadlineDays,
  });

  const sortedWilayah = [...wilayahData].sort((a, b) => b.pct - a.pct);
  const wilayahTerbaik = sortedWilayah.slice(0, 10);
  const wilayahPerhatian = [...wilayahData].sort((a, b) => a.pct - b.pct).slice(0, 10);

  return (
    <div className="animate-fade-up space-y-6">
      <PageHeader
        title={k.nama}
        description={`${k.tahun ?? "—"} • PJ ${k.penanggung_jawab}`}
        icon={<ClipboardList className="h-5 w-5" />}
        actions={
          <Button asChild variant="outline">
            <Link to="/kegiatan"><ArrowLeft className="mr-2 h-4 w-4" /> Kembali</Link>
          </Button>
        }
      />

      <section className="rounded-2xl border border-border bg-card p-4 shadow-soft">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn("rounded-full border px-2.5 py-1 text-[11px] font-semibold", statusTone(k.status))}>{k.status}</span>
          {k.tahun && <span className="rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[11px] font-medium text-muted-foreground">Tahun {k.tahun}</span>}
          <span className="rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[11px] font-medium text-muted-foreground">Level: {level}</span>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          <Kpi icon={Activity} label="Progress" value={k.has_target ? `${k.persentase}%` : "—"} />
          <Kpi icon={Target} label="Target" value={k.has_target ? k.target.toLocaleString("id-ID") : "—"} />
          <Kpi icon={TrendingUp} label="Realisasi" value={k.realisasi.toLocaleString("id-ID")} />
          <Kpi icon={MinusCircle} label="Sisa Target" value={k.has_target ? sisaTarget.toLocaleString("id-ID") : "—"} />
          <Kpi icon={MapPin} label={`Jumlah ${level}`} value={k.jumlah_wilayah.toLocaleString("id-ID")} />
          <Kpi icon={Users} label="Jumlah Petugas" value={k.jumlah_petugas.toLocaleString("id-ID")} />
          <Kpi icon={CalendarClock} label="Deadline" value={k.deadline ? new Date(k.deadline).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) : "—"} />
          <Kpi icon={History} label="Last Update" value={k.last_update ? new Date(k.last_update).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) : "—"} />
        </div>
      </section>

      <InsightPanel items={insights} />

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="h-10">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="wilayah">{level} ({wilayah.length})</TabsTrigger>
          <TabsTrigger value="petugas">Petugas ({petugasAgg.length})</TabsTrigger>
          <TabsTrigger value="riwayat">Riwayat Sinkronisasi</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <section className="rounded-2xl border border-border bg-card p-5 shadow-soft lg:col-span-2">
              <h3 className="text-sm font-semibold text-foreground">Progress Keseluruhan</h3>
              <div className="mt-3 flex items-end gap-3">
                <span className="text-4xl font-bold text-foreground tabular-nums">{k.has_target ? `${k.persentase}%` : "—"}</span>
                <span className="pb-1 text-xs text-muted-foreground">
                  {k.realisasi.toLocaleString("id-ID")} / {k.has_target ? k.target.toLocaleString("id-ID") : "—"}
                </span>
              </div>
              <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-[width]" style={{ width: `${k.has_target ? k.persentase : 0}%` }} />
              </div>
              <div className="mt-6 h-80">
                <ProgressChart data={wilayahData} title={`Progress per ${level}`} maxItems={15} />
              </div>
            </section>
            <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
              <h3 className="text-sm font-semibold text-foreground">Distribusi Status {level}</h3>
              <div className="mt-3 h-64">
                {statusDist.allSame ? (
                  <div className="flex h-full items-center justify-center text-center text-sm text-muted-foreground">
                    {statusDist.allSame === "Selesai"
                      ? `Seluruh ${level.toLowerCase()} telah selesai.`
                      : `Seluruh ${level.toLowerCase()} berstatus ${statusDist.allSame}.`}
                  </div>
                ) : statusDist.values.some((v) => v > 0) ? (
                  <StatusKegiatanChart labels={statusDist.labels} values={statusDist.values} />
                ) : (
                  <EmptyStateMini text="Belum ada data untuk divisualisasikan." />
                )}
              </div>
            </section>
          </div>

          <PetugasRanking data={petugasData} />

          <div className="grid gap-4 lg:grid-cols-2">
            <RankingPanel
              title={`${level} Terbaik`}
              icon={<Trophy className="h-4 w-4 text-success" />}
              items={wilayahTerbaik}
              tone="success"
            />
            <RankingPanel
              title={`${level} Perlu Perhatian`}
              icon={<AlertTriangle className="h-4 w-4 text-destructive" />}
              items={wilayahPerhatian}
              tone="destructive"
            />
          </div>
        </TabsContent>

        <TabsContent value="wilayah">
          <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-soft">
            {wilayahWithStatus.length === 0 ? (
              <EmptyState icon={MapPin} title={`Belum ada data ${level}`} description="Data akan muncul setelah sinkronisasi berhasil." />
            ) : (
              <table className="w-full min-w-[900px] text-sm">
                <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-3 py-3 text-left">{level}</th>
                    <th className="px-3 py-3 text-right">Target</th>
                    <th className="px-3 py-3 text-right">Realisasi</th>
                    <th className="px-3 py-3 text-left">Progress</th>
                    <th className="px-3 py-3 text-left">Status</th>
                    <th className="px-3 py-3 text-left">Petugas</th>
                    <th className="px-3 py-3 text-left">Last Update</th>
                  </tr>
                </thead>
                <tbody>
                  {wilayahWithStatus.map((w, i) => {
                    const ptgs = petugas
                      .filter((p) => (p.wilayah_tugas ?? "").toLowerCase().includes((w.nama_wilayah ?? "").toLowerCase()) && w.nama_wilayah)
                      .map((p) => p.nama_petugas).filter(Boolean).slice(0, 3).join(", ");
                    return (
                      <tr key={i} className="border-t border-border hover:bg-muted/30">
                        <td className="px-3 py-2.5 font-medium">{w.nama_wilayah ?? "—"}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{w._target.toLocaleString("id-ID")}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{w._realisasi.toLocaleString("id-ID")}</td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
                              <div className="h-full rounded-full bg-gradient-to-r from-primary to-accent" style={{ width: `${w._pct}%` }} />
                            </div>
                            <span className="w-10 text-xs font-semibold tabular-nums">{w._pct}%</span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-semibold", statusTone(w._status))}>{w._status}</span>
                        </td>
                        <td className="max-w-[200px] truncate px-3 py-2.5 text-xs text-muted-foreground">{ptgs || "—"}</td>
                        <td className="px-3 py-2.5 text-xs text-muted-foreground">{w.last_update ? new Date(w.last_update).toLocaleString("id-ID") : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </TabsContent>

        <TabsContent value="petugas">
          <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-soft">
            {petugasAgg.length === 0 ? (
              <EmptyState icon={Users} title="Belum ada data petugas" description="Data akan muncul setelah sinkronisasi berhasil." />
            ) : (
              <table className="w-full min-w-[900px] text-sm">
                <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-3 py-3 text-left">Nama Petugas</th>
                    <th className="px-3 py-3 text-right">Jumlah Wilayah</th>
                    <th className="px-3 py-3 text-right">Target</th>
                    <th className="px-3 py-3 text-right">Realisasi</th>
                    <th className="px-3 py-3 text-left">Progress</th>
                    <th className="px-3 py-3 text-left">Status</th>
                    <th className="px-3 py-3 text-left">Wilayah Tugas</th>
                    <th className="px-3 py-3 text-left">Last Update</th>
                  </tr>
                </thead>
                <tbody>
                  {petugasAgg.map((p) => (
                    <tr key={p.nama} className="border-t border-border hover:bg-muted/30">
                      <td className="px-3 py-2.5 font-medium">{p.nama}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{p.wilayahCount}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{p.target.toLocaleString("id-ID")}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{p.realisasi.toLocaleString("id-ID")}</td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
                            <div className="h-full rounded-full bg-gradient-to-r from-primary to-accent" style={{ width: `${p.pct}%` }} />
                          </div>
                          <span className="w-10 text-xs font-semibold tabular-nums">{p.pct}%</span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-semibold", statusTone(p.status))}>{p.status}</span>
                      </td>
                      <td className="max-w-[260px] truncate px-3 py-2.5 text-xs text-muted-foreground">{p.wilayah.join(", ") || "—"}</td>
                      <td className="px-3 py-2.5 text-xs text-muted-foreground">{p.lastUpdate ? new Date(p.lastUpdate).toLocaleString("id-ID") : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </TabsContent>

        <TabsContent value="riwayat">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
            {history.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada riwayat sinkronisasi untuk kegiatan ini.</p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {history.map((h, i) => {
                  const ok = h.status === "success";
                  return (
                    <li key={i} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 py-3">
                      <span className={cn("mt-1 h-2.5 w-2.5 shrink-0 rounded-full", ok ? "bg-success" : "bg-destructive")} />
                      <div className="min-w-0">
                        <p className="font-medium text-foreground">{new Date(h.waktu).toLocaleString("id-ID")}</p>
                        <p className="text-xs text-muted-foreground">
                          {ok ? "Sinkronisasi berhasil" : "Sinkronisasi gagal"}
                          {h.durasi_ms != null && ` • ${(h.durasi_ms / 1000).toFixed(2)} detik`}
                        </p>
                        {h.pesan_error && (
                          <p className="mt-1 break-words rounded-md bg-destructive/10 px-2 py-1 text-xs text-destructive">{h.pesan_error}</p>
                        )}
                      </div>
                      <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold", ok ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive")}>
                        {ok ? "Berhasil" : "Gagal"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Kpi({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-muted/30 p-3">
      <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-muted-foreground">
        <Icon className="h-3 w-3" /> {label}
      </p>
      <p className="mt-1.5 truncate text-base font-bold text-foreground">{value}</p>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="animate-fade-up space-y-6">
      <Skeleton className="h-12 w-72" />
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-10 w-96" />
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-72 lg:col-span-2" />
        <Skeleton className="h-72" />
      </div>
    </div>
  );
}

function countStatus(items: string[], deadline: string | null) {
  // Tambahkan kategori "Terlambat" untuk wilayah berstatus non-Selesai jika deadline lewat
  const past = deadline ? new Date(deadline).getTime() < Date.now() : false;
  const normalized = items.map((s) => (past && s !== "Selesai" ? "Terlambat" : s));
  const order = ["Selesai", "Berjalan", "Belum Dimulai", "Terlambat"];
  const map = new Map<string, number>();
  for (const s of normalized) map.set(s, (map.get(s) ?? 0) + 1);
  const present = order.filter((s) => (map.get(s) ?? 0) > 0);
  const allSame = present.length === 1 ? present[0] : null;
  return {
    labels: present,
    values: present.map((s) => map.get(s) ?? 0),
    allSame,
  };
}

function EmptyStateMini({ text }: { text: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground">
      <Inbox className="h-7 w-7 opacity-40" />
      <p>{text}</p>
    </div>
  );
}

function InsightPanel({ items }: { items: Array<{ icon: "ok" | "warn" | "info" | "fire" | "deadline"; text: string }> }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-semibold">Insight Monitoring</h3>
      </div>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {items.map((it, i) => {
          const Icon = it.icon === "ok" ? CheckCircle2
            : it.icon === "warn" ? AlertTriangle
            : it.icon === "fire" ? Flame
            : it.icon === "deadline" ? CalendarClock
            : Sparkles;
          const tone = it.icon === "ok" ? "text-success"
            : it.icon === "warn" ? "text-destructive"
            : it.icon === "fire" ? "text-primary"
            : it.icon === "deadline" ? "text-accent"
            : "text-muted-foreground";
          return (
            <li key={i} className="flex items-start gap-2 rounded-lg bg-muted/40 px-3 py-2 text-sm">
              <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", tone)} />
              <span className="text-foreground">{it.text}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function buildInsights(args: {
  persentase: number;
  status: string;
  wilayah: Array<{ _pct: number; _status: string; nama_wilayah: string | null }>;
  petugas: PetugasAgg[];
  deadlineDays: number | null;
}): Array<{ icon: "ok" | "warn" | "info" | "fire" | "deadline"; text: string }> {
  const out: Array<{ icon: "ok" | "warn" | "info" | "fire" | "deadline"; text: string }> = [];
  out.push({ icon: "ok", text: `${args.persentase}% progress kegiatan telah tercapai.` });
  const low = args.wilayah.filter((w) => w._pct < 80).length;
  if (low > 0) out.push({ icon: "warn", text: `${low} wilayah memiliki progress di bawah 80%.` });
  const avgPetugas = args.petugas.length > 0
    ? args.petugas.reduce((a, b) => a + b.pct, 0) / args.petugas.length
    : 0;
  const belowAvg = args.petugas.filter((p) => p.pct < avgPetugas).length;
  if (belowAvg > 0) out.push({ icon: "warn", text: `${belowAvg} petugas masih berada di bawah rata-rata.` });
  if (args.deadlineDays != null) {
    if (args.deadlineDays < 0) {
      out.push({ icon: "warn", text: `Deadline telah lewat ${Math.abs(args.deadlineDays)} hari.` });
    } else if (args.deadlineDays <= 30) {
      out.push({ icon: "deadline", text: `Deadline tersisa ${args.deadlineDays} hari.` });
    }
  }
  const selesai = args.wilayah.filter((w) => w._status === "Selesai").length;
  if (selesai > 0) {
    out.push({ icon: "fire", text: `${selesai} wilayah telah menyelesaikan target.` });
  }
  if (out.length === 1 && args.persentase >= 100) {
    return [{ icon: "ok", text: "Seluruh indikator kegiatan berada dalam kondisi baik." }];
  }
  return out;
}

const RANK_LIMITS = [5, 10, 20, 0] as const;
function PetugasRanking({ data }: { data: ProgressDatum[] }) {
  const [limit, setLimit] = useState<number>(5);
  const sorted = useMemo(
    () => [...data].sort((a, b) => (b.pct - a.pct) || (b.realisasi - a.realisasi)),
    [data],
  );
  const slice = limit === 0 ? sorted : sorted.slice(0, limit);
  if (data.length === 0) return null;
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold">Ranking Petugas</h3>
        </div>
        <div className="inline-flex rounded-lg border border-border bg-card p-0.5 text-xs">
          {RANK_LIMITS.map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLimit(l)}
              className={cn(
                "rounded-md px-2.5 py-1 font-medium transition",
                limit === l ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
              )}
            >
              {l === 0 ? "Semua" : `Top ${l}`}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-3 h-[420px]">
        <ProgressChart data={slice} maxItems={slice.length || 1} />
      </div>
    </section>
  );
}

function RankingPanel({
  title, icon, items, tone,
}: {
  title: string; icon: React.ReactNode; items: ProgressDatum[]; tone: "success" | "destructive";
}) {
  if (items.length === 0) {
    return (
      <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
        <div className="flex items-center gap-2">{icon}<h3 className="text-sm font-semibold">{title}</h3></div>
        <p className="mt-3 text-sm text-muted-foreground">Belum ada data.</p>
      </section>
    );
  }
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="flex items-center gap-2">{icon}<h3 className="text-sm font-semibold">{title}</h3></div>
      <ul className="mt-3 space-y-2">
        {items.map((w, i) => (
          <li key={`${w.nama}-${i}`} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-lg bg-muted/40 px-3 py-2 text-sm">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-card text-xs font-bold text-muted-foreground">{i + 1}</span>
            <span className="min-w-0 truncate font-medium">{w.nama}</span>
            <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums",
              tone === "success" ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive")}>
              {w.pct}%
            </span>
          </li>
        ))}
      </ul>
    </section>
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
    const status = p.target > 0 && p.realisasi >= p.target ? "Selesai" : p.realisasi > 0 ? "Berjalan" : "Belum mulai";
    return { ...p, pct, status };
  });
  out.sort((a, b) => b.pct - a.pct);
  return out;
}