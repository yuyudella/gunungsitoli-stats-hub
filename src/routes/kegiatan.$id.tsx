import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  ArrowLeft, ClipboardList, Inbox, MapPin, Users, Target, TrendingUp,
  CalendarClock, Activity, RefreshCw, AlertCircle,
  History, Trophy, MinusCircle, CalendarDays, Timer,
  Printer, Link2, Download, Sparkles, X, ArrowUpRight, CircleDot,
  UserRound, ShieldAlert, CheckCircle2, Clock, Info,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { statusTone } from "@/components/dashboard/KegiatanCard";
import { ProgressChart, type ProgressDatum, type ChartOrientation } from "@/components/dashboard/ProgressChart";
import { StatusKegiatanChart } from "@/components/dashboard/Charts";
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

function KegiatanDetailPage() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["kegiatan-detail", id],
    queryFn: () => getKegiatanDetail({ data: { id } }),
  });

  const [tab, setTab] = useState<string>("overview");
  const [petugasFilter, setPetugasFilter] = useState<string>("");
  const [wilayahStatusFilter, setWilayahStatusFilter] = useState<string>("");
  const [petugasOrientation, setPetugasOrientation] = useState<ChartOrientation>("horizontal");

  const doRefresh = () => {
    qc.invalidateQueries({ queryKey: ["kegiatan-detail", id] });
    toast.success("Data diperbarui.");
  };
  const doCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Tautan halaman disalin.");
    } catch {
      toast.error("Gagal menyalin tautan.");
    }
  };
  const doPrint = () => {
    toast.info("Membuka dialog cetak…");
    setTimeout(() => window.print(), 100);
  };
  const doExport = () => {
    const rows = data?.wilayah ?? [];
    const header = ["Wilayah", "Target", "Realisasi", "Progress %", "Status", "Last Update"];
    const body = rows.map((w) => {
      const t = Number(w.target ?? 0);
      const r = Number(w.realisasi ?? 0);
      const pct = t > 0 ? Math.round((r / t) * 100) : 0;
      const st = t > 0 && r >= t ? "Selesai" : r > 0 ? "Berjalan" : "Belum Dimulai";
      return [w.nama_wilayah ?? "", t, r, pct, st, w.last_update ?? ""];
    });
    const csv = [header, ...body].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `detail-kegiatan-${id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Detail kegiatan diekspor (CSV).");
  };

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
  const selisih = k.has_target ? k.realisasi - k.target : 0;

  // Sisa waktu (hari) berdasarkan deadline
  const sisaWaktuLabel = (() => {
    if (!k.deadline) return "—";
    const ms = new Date(k.deadline).getTime() - Date.now();
    const days = Math.ceil(ms / (24 * 3600 * 1000));
    if (days > 1) return `${days} hari lagi`;
    if (days === 1) return "Besok";
    if (days === 0) return "Hari ini";
    return `Lewat ${Math.abs(days)} hari`;
  })();

  const syncTerakhir = (() => {
    const last = history[0];
    if (!last) return "—";
    const d = new Date(last.waktu);
    return d.toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  })();

  // Health score
  const daysLeft = k.deadline ? Math.ceil((new Date(k.deadline).getTime() - Date.now()) / 86400000) : null;
  const health = computeHealth({ status: k.status, persentase: k.persentase, daysLeft, hasTarget: k.has_target });

  // Insight bullets
  const perluPerhatianPetugas = petugasAgg.filter((p) => p.pct < 50 && p.realisasi > 0).length;
  const belumMulaiPetugas = petugasAgg.filter((p) => p.realisasi === 0).length;
  const wilayahBelumSelesai = wilayahWithStatus.filter((w) => w._status !== "Selesai").length;
  const wilayahTerlambat = wilayahWithStatus.filter((w) => w._status === "Terlambat").length;
  const insights: string[] = [];
  if (k.has_target) insights.push(`Progress kegiatan mencapai ${k.persentase}%.`);
  if (wilayahBelumSelesai > 0) insights.push(`${wilayahBelumSelesai} ${level.toLowerCase()} belum selesai.`);
  if (perluPerhatianPetugas > 0) insights.push(`${perluPerhatianPetugas} petugas memiliki progress rendah (<50%).`);
  if (belumMulaiPetugas > 0) insights.push(`${belumMulaiPetugas} petugas belum memulai pekerjaan.`);
  if (daysLeft !== null && daysLeft > 0) insights.push(`Deadline tersisa ${daysLeft} hari.`);
  if (daysLeft !== null && daysLeft <= 0) insights.push(`Deadline telah terlewat ${Math.abs(daysLeft)} hari.`);
  if (wilayahTerlambat > 0) insights.push(`${wilayahTerlambat} ${level.toLowerCase()} berstatus terlambat — perlu perhatian.`);
  if (insights.length === 0) insights.push("Tidak ditemukan kendala berarti.");

  // Wilayah groups
  const wSelesai = wilayahWithStatus.filter((w) => w._status === "Selesai");
  const wBerjalan = wilayahWithStatus.filter((w) => w._status === "Berjalan");
  const wBelum = wilayahWithStatus.filter((w) => w._status === "Belum Dimulai");
  const wPerhatian = wilayahWithStatus.filter((w) => w._status === "Terlambat" || (w._status === "Berjalan" && w._pct < 40));

  // Petugas groups
  const pTop = [...petugasAgg].filter((p) => p.pct >= 70 && p.realisasi > 0).sort((a, b) => b.pct - a.pct).slice(0, 5);
  const pPerhatian = petugasAgg.filter((p) => p.pct > 0 && p.pct < 50);
  const pBelum = petugasAgg.filter((p) => p.realisasi === 0);

  const filteredPetugas = petugasFilter
    ? petugasAgg.filter((p) => p.nama.toLowerCase().includes(petugasFilter.toLowerCase()))
    : petugasAgg;
  const filteredWilayah = wilayahStatusFilter
    ? wilayahWithStatus.filter((w) => w._status === wilayahStatusFilter)
    : wilayahWithStatus;

  const goPetugasTab = (nama: string) => {
    setPetugasFilter(nama);
    setTab("petugas");
    toast.info(`Menampilkan petugas: ${nama}`);
  };
  const goWilayahTab = (status: string) => {
    setWilayahStatusFilter(status);
    setTab("wilayah");
    toast.info(`Memfilter ${level.toLowerCase()}: ${status}`);
  };

  return (
    <div className="animate-fade-up space-y-6">
      <PageHeader
        title={k.nama}
        description={`${k.tahun ?? "—"} • PJ ${k.penanggung_jawab}`}
        icon={<ClipboardList className="h-5 w-5" />}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={doExport} title="Export CSV">
              <Download className="mr-1.5 h-4 w-4" /> Export
            </Button>
            <Button variant="outline" size="sm" onClick={doPrint} title="Cetak halaman">
              <Printer className="mr-1.5 h-4 w-4" /> Print
            </Button>
            <Button variant="outline" size="sm" onClick={doRefresh} title="Refresh data">
              <RefreshCw className="mr-1.5 h-4 w-4" /> Refresh
            </Button>
            <Button variant="outline" size="sm" onClick={doCopyLink} title="Salin link">
              <Link2 className="mr-1.5 h-4 w-4" /> Salin Link
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/kegiatan"><ArrowLeft className="mr-1.5 h-4 w-4" /> Kembali</Link>
            </Button>
          </div>
        }
      />

      {/* Executive Summary */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
          <span className={cn("rounded-full border px-2.5 py-1 text-[11px] font-semibold", statusTone(k.status))}>{k.status}</span>
          {k.tahun && <span className="rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[11px] font-medium text-muted-foreground">Tahun {k.tahun}</span>}
          <span className="rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[11px] font-medium text-muted-foreground">Level: {level}</span>
          </div>
          <span
            className={cn(
              "inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold shadow-sm",
              health.className,
            )}
            title="Activity Health Score dihitung otomatis dari status, progress, dan sisa waktu."
          >
            <Sparkles className="h-3.5 w-3.5" />
            Health Score: {health.label}
          </span>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
          <Kpi icon={Activity} label="Progress" value={k.has_target ? `${k.persentase}%` : "—"} />
          <Kpi icon={Target} label="Target" value={k.has_target ? k.target.toLocaleString("id-ID") : "—"} />
          <Kpi icon={TrendingUp} label="Realisasi" value={k.realisasi.toLocaleString("id-ID")} />
          <Kpi icon={MinusCircle} label="Sisa Target" value={k.has_target ? sisaTarget.toLocaleString("id-ID") : "—"} />
          <Kpi icon={Timer} label="Sisa Waktu" value={sisaWaktuLabel} />
          <Kpi icon={CalendarDays} label="Tanggal Mulai" value={k.tanggal_mulai ? new Date(k.tanggal_mulai).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) : "—"} />
          <Kpi icon={CalendarClock} label="Deadline" value={k.deadline ? new Date(k.deadline).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) : "—"} />
          <Kpi icon={MapPin} label={`Jumlah ${level}`} value={k.jumlah_wilayah.toLocaleString("id-ID")} />
          <Kpi icon={Users} label="Jumlah Petugas" value={k.jumlah_petugas.toLocaleString("id-ID")} />
          <Kpi icon={History} label="Sinkronisasi Terakhir" value={syncTerakhir} />
        </div>
      </section>

      {/* Insight + Ringkasan */}
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-2xl border border-border bg-card p-5 shadow-soft lg:col-span-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold">Insight Monitoring</h3>
          </div>
          <ul className="mt-3 space-y-1.5 text-sm">
            {insights.map((s, i) => (
              <li key={i} className="flex items-start gap-2 text-foreground/90">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                <span>{s}</span>
              </li>
            ))}
          </ul>

          {/* Smart Progress */}
          <div className="mt-5 rounded-xl border border-border bg-muted/20 p-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Smart Progress</p>
                <p className="mt-1 text-3xl font-bold tabular-nums">{k.has_target ? `${k.persentase}%` : "—"}</p>
              </div>
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div><p className="text-muted-foreground">Target</p><p className="font-semibold tabular-nums">{k.has_target ? k.target.toLocaleString("id-ID") : "—"}</p></div>
                <div><p className="text-muted-foreground">Realisasi</p><p className="font-semibold tabular-nums">{k.realisasi.toLocaleString("id-ID")}</p></div>
                <div>
                  <p className="text-muted-foreground">Selisih</p>
                  <p className={cn("font-semibold tabular-nums", selisih >= 0 ? "text-success" : "text-destructive")}>
                    {k.has_target ? (selisih >= 0 ? `+${selisih.toLocaleString("id-ID")}` : selisih.toLocaleString("id-ID")) : "—"}
                  </p>
                </div>
              </div>
            </div>
            <div className="mt-3 h-3 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-[width] duration-500"
                style={{ width: `${k.has_target ? k.persentase : 0}%` }}
              />
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold">Ringkasan Monitoring</h3>
          </div>
          <ul className="mt-3 space-y-2 text-sm">
            <SummaryRow icon={CheckCircle2} tone="text-success" label={`${level} Selesai`} value={wSelesai.length} />
            <SummaryRow icon={Activity} tone="text-primary" label={`${level} Berjalan`} value={wBerjalan.length} />
            <SummaryRow icon={CircleDot} tone="text-muted-foreground" label={`${level} Belum Dimulai`} value={wBelum.length} />
            <SummaryRow icon={UserRound} tone="text-primary" label="Petugas Aktif" value={petugasAgg.filter((p) => p.realisasi > 0).length} />
            <SummaryRow icon={ShieldAlert} tone="text-destructive" label="Petugas Perlu Perhatian" value={perluPerhatianPetugas} />
            <SummaryRow icon={TrendingUp} tone="text-primary" label="Progress Rata-rata" value={`${k.persentase}%`} />
          </ul>
        </section>
      </div>

      <Tabs value={tab} onValueChange={setTab} className="w-full">
        <TabsList className="h-10">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="wilayah">{level} ({wilayah.length})</TabsTrigger>
          <TabsTrigger value="petugas">Petugas ({petugasAgg.length})</TabsTrigger>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
          <TabsTrigger value="riwayat">Riwayat Sinkronisasi</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <section className="rounded-2xl border border-border bg-card p-5 shadow-soft lg:col-span-2">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-foreground">Progress per {level}</h3>
                <span className="text-[11px] text-muted-foreground">Klik batang / segmen untuk drill-down</span>
              </div>
              <div className="h-80">
                <ProgressChart
                  data={wilayahData}
                  title=""
                  maxItems={15}
                  onSelect={(d) => {
                    setWilayahStatusFilter("");
                    setTab("wilayah");
                    toast.info(`Menuju detail ${level.toLowerCase()}: ${d.nama}`);
                  }}
                />
              </div>
            </section>
            <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-foreground">Distribusi Status {level}</h3>
                <span className="text-[11px] text-muted-foreground">Klik untuk filter</span>
              </div>
              <div className="mt-3 h-64">
                {statusDist.allSame ? (
                  <div className="flex h-full items-center justify-center text-center text-sm text-muted-foreground">
                    {statusDist.allSame === "Selesai"
                      ? `Seluruh ${level.toLowerCase()} telah selesai.`
                      : `Seluruh ${level.toLowerCase()} berstatus ${statusDist.allSame}.`}
                  </div>
                ) : statusDist.values.some((v) => v > 0) ? (
                  <StatusKegiatanChart
                    labels={statusDist.labels}
                    values={statusDist.values}
                    onSelect={(label) => goWilayahTab(label)}
                  />
                ) : (
                  <EmptyStateMini text="Belum ada data untuk divisualisasikan." />
                )}
              </div>
            </section>
          </div>

          <PetugasRanking
            data={petugasData}
            orientation={petugasOrientation}
            onOrientationChange={setPetugasOrientation}
            onSelect={(d) => goPetugasTab(d.nama)}
          />

          {/* Wilayah Analytics grouped */}
          <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">Wilayah Analytics</h3>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <WilayahGroup title="Selesai" tone="text-success" items={wSelesai} onOpen={() => goWilayahTab("Selesai")} />
              <WilayahGroup title="Berjalan" tone="text-primary" items={wBerjalan} onOpen={() => goWilayahTab("Berjalan")} />
              <WilayahGroup title="Belum Dimulai" tone="text-muted-foreground" items={wBelum} onOpen={() => goWilayahTab("Belum Dimulai")} />
              <WilayahGroup title="Perlu Perhatian" tone="text-destructive" items={wPerhatian} onOpen={() => goWilayahTab("Terlambat")} />
            </div>
          </section>

          {/* Petugas Analytics grouped */}
          <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">Petugas Analytics</h3>
            </div>
            <div className="mt-3 grid gap-3 lg:grid-cols-3">
              <PetugasGroup title="Top Performer" tone="text-success" icon={Trophy} items={pTop} onPick={goPetugasTab} />
              <PetugasGroup title="Perlu Perhatian" tone="text-destructive" icon={ShieldAlert} items={pPerhatian} onPick={goPetugasTab} />
              <PetugasGroup title="Belum Dimulai" tone="text-muted-foreground" icon={CircleDot} items={pBelum} onPick={goPetugasTab} />
            </div>
          </section>
        </TabsContent>

        <TabsContent value="wilayah">
          {wilayahStatusFilter && (
            <div className="mb-3 flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs">
              <span className="font-medium">Filter status:</span>
              <span className={cn("rounded-full border px-2 py-0.5 font-semibold", statusTone(wilayahStatusFilter))}>{wilayahStatusFilter}</span>
              <button type="button" onClick={() => setWilayahStatusFilter("")} className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted">
                <X className="h-3 w-3" /> Reset
              </button>
            </div>
          )}
          <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-soft">
            {filteredWilayah.length === 0 ? (
              <EmptyState icon={MapPin} title={`Belum ada data ${level}`} description="Data akan muncul setelah sinkronisasi berhasil." />
            ) : (
              <table className="w-full min-w-[900px] text-sm">
                <thead className="sticky top-0 z-10 bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground backdrop-blur">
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
                  {filteredWilayah.map((w, i) => {
                    const ptgs = petugas
                      .filter((p) => (p.wilayah_tugas ?? "").toLowerCase().includes((w.nama_wilayah ?? "").toLowerCase()) && w.nama_wilayah)
                      .map((p) => p.nama_petugas).filter(Boolean).slice(0, 3).join(", ");
                    return (
                      <tr key={i} className="border-t border-border hover:bg-muted/30">
                        <td className="px-3 py-2.5 font-medium">
                          {w.nama_wilayah ? (
                            <Link
                              to="/wilayah"
                              search={{ q: w.nama_wilayah }}
                              className="inline-flex items-center gap-1 text-foreground hover:text-primary hover:underline"
                            >
                              {w.nama_wilayah} <ArrowUpRight className="h-3 w-3 opacity-60" />
                            </Link>
                          ) : "—"}
                        </td>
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
          {petugasFilter && (
            <div className="mb-3 flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs">
              <span className="font-medium">Filter petugas:</span>
              <span className="rounded-full border border-primary/40 bg-background px-2 py-0.5 font-semibold text-primary">{petugasFilter}</span>
              <button type="button" onClick={() => setPetugasFilter("")} className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted">
                <X className="h-3 w-3" /> Reset
              </button>
            </div>
          )}
          <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-soft">
            {filteredPetugas.length === 0 ? (
              <EmptyState icon={Users} title="Belum ada data petugas" description="Data akan muncul setelah sinkronisasi berhasil." />
            ) : (
              <table className="w-full min-w-[900px] text-sm">
                <thead className="sticky top-0 z-10 bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground backdrop-blur">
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
                  {filteredPetugas.map((p) => (
                    <tr key={p.nama} className="border-t border-border hover:bg-muted/30">
                      <td className="px-3 py-2.5 font-medium">
                        <button
                          type="button"
                          onClick={() => goPetugasTab(p.nama)}
                          className="inline-flex items-center gap-1 text-left text-foreground hover:text-primary hover:underline"
                          title="Filter tabel untuk petugas ini"
                        >
                          {p.nama} <ArrowUpRight className="h-3 w-3 opacity-60" />
                        </button>
                      </td>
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

        <TabsContent value="timeline">
          <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">Timeline Kegiatan</h3>
            </div>
            <ol className="relative mt-4 space-y-4 border-l-2 border-border pl-5">
              <TimelineItem
                dotClass="bg-primary"
                title="Tanggal Mulai"
                subtitle={k.tanggal_mulai ? new Date(k.tanggal_mulai).toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" }) : "Belum tercatat"}
              />
              <TimelineItem
                dotClass="bg-accent"
                title="Sinkronisasi Terakhir"
                subtitle={syncTerakhir}
              />
              <TimelineItem
                dotClass={cn(k.status === "Terlambat" ? "bg-destructive" : "bg-muted-foreground")}
                title="Status Saat Ini"
                subtitle={`${k.status} — ${k.has_target ? k.persentase + "%" : "tanpa target"}`}
              />
              <TimelineItem
                dotClass="bg-success"
                title="Target Selesai"
                subtitle={k.deadline ? new Date(k.deadline).toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" }) : "Belum tercatat"}
              />
            </ol>
            <p className="mt-4 text-[11px] text-muted-foreground">Struktur timeline disiapkan untuk pengembangan histori aktivitas lebih lengkap.</p>
          </section>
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

const RANK_LIMITS = [5, 10, 20, 0] as const;
function PetugasRanking({
  data,
  orientation,
  onOrientationChange,
  onSelect,
}: {
  data: ProgressDatum[];
  orientation: ChartOrientation;
  onOrientationChange: (o: ChartOrientation) => void;
  onSelect?: (d: ProgressDatum) => void;
}) {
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
          <span className="text-[11px] text-muted-foreground">• klik batang untuk drill-down</span>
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
        <ProgressChart
          data={slice}
          maxItems={slice.length || 1}
          orientation={orientation}
          onOrientationChange={onOrientationChange}
          showKindSwitch={false}
          onSelect={onSelect}
        />
      </div>
    </section>
  );
}

function computeHealth({
  status,
  persentase,
  daysLeft,
  hasTarget,
}: {
  status: string;
  persentase: number;
  daysLeft: number | null;
  hasTarget: boolean;
}) {
  if (status === "Terlambat") {
    return { label: "🔴 Kritis", className: "border-destructive/40 bg-destructive/10 text-destructive" };
  }
  if (hasTarget && persentase >= 85 && (daysLeft === null || daysLeft >= 0)) {
    return { label: "🟢 Sangat Baik", className: "border-success/40 bg-success/10 text-success" };
  }
  if (hasTarget && persentase < 40 && daysLeft !== null && daysLeft <= 14) {
    return { label: "🟠 Risiko Tinggi", className: "border-primary/40 bg-primary/10 text-primary" };
  }
  if (daysLeft !== null && daysLeft <= 7 && persentase < 90) {
    return { label: "🟡 Perlu Perhatian", className: "border-amber-400/50 bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300" };
  }
  return { label: "🟢 Sangat Baik", className: "border-success/40 bg-success/10 text-success" };
}

function SummaryRow({ icon: Icon, tone, label, value }: { icon: LucideIcon; tone: string; label: string; value: number | string }) {
  return (
    <li className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-muted/20 px-3 py-2">
      <span className="flex items-center gap-2 text-xs text-muted-foreground">
        <Icon className={cn("h-3.5 w-3.5", tone)} /> {label}
      </span>
      <span className="text-sm font-semibold tabular-nums">{value}</span>
    </li>
  );
}

function WilayahGroup({
  title,
  tone,
  items,
  onOpen,
}: {
  title: string;
  tone: string;
  items: Array<{ nama_wilayah: string | null; _pct: number }>;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex flex-col items-start gap-2 rounded-xl border border-border bg-muted/20 p-3 text-left transition duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
    >
      <div className="flex w-full items-center justify-between">
        <span className={cn("text-xs font-semibold uppercase tracking-wide", tone)}>{title}</span>
        <span className="text-lg font-bold tabular-nums">{items.length}</span>
      </div>
      <ul className="w-full space-y-1 text-xs text-muted-foreground">
        {items.slice(0, 3).map((w, i) => (
          <li key={i} className="flex items-center justify-between gap-2 truncate">
            <span className="truncate">{w.nama_wilayah ?? "—"}</span>
            <span className="tabular-nums">{w._pct}%</span>
          </li>
        ))}
        {items.length === 0 && <li className="italic opacity-60">Tidak ada</li>}
        {items.length > 3 && <li className="text-primary group-hover:underline">+ {items.length - 3} lainnya</li>}
      </ul>
    </button>
  );
}

function PetugasGroup({
  title,
  tone,
  icon: Icon,
  items,
  onPick,
}: {
  title: string;
  tone: string;
  icon: LucideIcon;
  items: PetugasAgg[];
  onPick: (nama: string) => void;
}) {
  return (
    <div className="rounded-xl border border-border bg-muted/20 p-3">
      <div className="flex items-center justify-between">
        <span className={cn("inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide", tone)}>
          <Icon className="h-3.5 w-3.5" /> {title}
        </span>
        <span className="text-lg font-bold tabular-nums">{items.length}</span>
      </div>
      <ul className="mt-2 space-y-1 text-xs">
        {items.slice(0, 5).map((p) => (
          <li key={p.nama}>
            <button
              type="button"
              onClick={() => onPick(p.nama)}
              className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-left hover:bg-background"
            >
              <span className="truncate">{p.nama}</span>
              <span className="tabular-nums font-semibold">{p.pct}%</span>
            </button>
          </li>
        ))}
        {items.length === 0 && <li className="italic text-muted-foreground opacity-60">Tidak ada</li>}
        {items.length > 5 && <li className="pl-2 text-[11px] text-muted-foreground">+ {items.length - 5} lainnya</li>}
      </ul>
    </div>
  );
}

function TimelineItem({ dotClass, title, subtitle }: { dotClass: string; title: string; subtitle: string }) {
  return (
    <li className="relative">
      <span className={cn("absolute -left-[27px] top-1 h-3 w-3 rounded-full ring-4 ring-background", dotClass)} />
      <p className="text-sm font-semibold text-foreground">{title}</p>
      <p className="text-xs text-muted-foreground">{subtitle}</p>
    </li>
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