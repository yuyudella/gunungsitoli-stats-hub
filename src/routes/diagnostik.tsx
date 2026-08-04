import { createFileRoute } from "@tanstack/react-router";
import { Activity, CheckCircle2, Circle, Loader2, PlayCircle, RefreshCw, ServerCog, XCircle } from "lucide-react";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { AuthGate } from "@/components/common/AuthGate";
import { Pagination } from "@/components/common/Pagination";
import { Button } from "@/components/ui/button";
import {
  getDiagnostics,
  runSync,
  testGoogleConnection,
  type ConnectionTestResult,
  type DiagnosticsData,
} from "@/lib/sync.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/diagnostik")({
  head: () => ({
    meta: [
      { title: "Diagnostik Integrasi — BAGA" },
      { name: "description", content: "Status integrasi Google Drive & Sheets." },
    ],
  }),
  component: DiagnostikPage,
});

function DiagnostikPage() {
  return (
    <AuthGate>
      <DiagnostikInner />
    </AuthGate>
  );
}

function DiagnostikInner() {
  const qc = useQueryClient();
  const [autoBusy, setAutoBusy] = useState(false);

  const { data, isFetching, refetch, error } = useQuery({
    queryKey: ["diagnostics"],
    queryFn: () => getDiagnostics(),
    retry: false,
    refetchOnWindowFocus: false,
  });

  const mut = useMutation({
    mutationFn: () => runSync(),
    onMutate: () => setAutoBusy(true),
    onSettled: () => setAutoBusy(false),
    onSuccess: (s) => {
      toast.success(`Sinkronisasi ${s.status}: ${s.valid} valid, ${s.invalid} invalid, ${s.archived} diarsipkan`);
      qc.invalidateQueries({ queryKey: ["diagnostics"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Diagnostik Integrasi"
        description="Status koneksi Google Drive, Sheets, dan hasil sinkronisasi terakhir."
        icon={<ServerCog className="h-5 w-5" />}
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
              <RefreshCw className={cn("mr-2 h-4 w-4", isFetching && "animate-spin")} /> Refresh
            </Button>
            <Button onClick={() => mut.mutate()} disabled={autoBusy}>
              {autoBusy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
              Sinkronkan Sekarang
            </Button>
          </div>
        }
      />

      <div className="space-y-6">
        <ConnectionTester />
        {error ? (
          <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-5 text-sm text-destructive">
            Gagal memuat statistik cache: {(error as Error).message}
          </div>
        ) : data ? (
          <DiagBody data={data} />
        ) : (
          <div className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            {isFetching ? "Memuat statistik cache…" : "Statistik cache tidak tersedia."}
          </div>
        )}
      </div>
    </div>
  );
}

function DiagBody({ data }: { data: DiagnosticsData }) {
  const [page, setPage] = useState(1);
  const PER_PAGE = 10;

  if (data.authError) {
    return (
      <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-5 text-sm text-destructive">
        Gagal memuat statistik cache: {data.authError}. Silakan login ulang sebagai admin.
      </div>
    );
  }

  const totalPages = Math.max(1, Math.ceil(data.spreadsheets.length / PER_PAGE));
  const current = Math.min(page, totalPages);
  const paged = data.spreadsheets.slice((current - 1) * PER_PAGE, current * PER_PAGE);

  return (
    <div className="space-y-6">
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatusCard title="Service Account" ok={data.serviceAccount.ok}
          detail={data.serviceAccount.email ?? data.serviceAccount.error ?? "—"} />
        <StatusCard title="Access Token" ok={data.accessToken.ok}
          detail={data.accessToken.ok ? "Token aktif" : data.accessToken.error ?? "—"} />
        <StatusCard title="Google Drive API" ok={data.driveApi.ok}
          detail={data.driveApi.ok ? `Folder: ${data.folderId ?? "—"}` : data.driveApi.error ?? "—"} />
        <StatusCard title="Google Sheets API" ok={data.sheetsApi.ok}
          detail={data.sheetsApi.ok ? "Endpoint tersedia" : data.sheetsApi.error ?? "—"} />
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <CountCard label="Total Spreadsheet" value={data.counts.total} tone="primary" />
        <CountCard label="Valid" value={data.counts.valid} tone="success" />
        <CountCard label="Invalid" value={data.counts.invalid} tone="destructive" />
        <CountCard label="Diarsipkan" value={data.counts.archived} tone="muted" />
      </section>

      <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
        <h2 className="text-base font-semibold">Sinkronisasi Terakhir</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {data.lastRun.at ? new Date(data.lastRun.at).toLocaleString("id-ID") : "Belum pernah disinkron"}
          {data.lastRun.status && <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold">{data.lastRun.status}</span>}
        </p>
      </section>

      <section className="rounded-2xl border border-border bg-card shadow-soft overflow-hidden">
        <div className="border-b border-border p-5">
          <h2 className="text-base font-semibold">Daftar Spreadsheet</h2>
          <p className="text-xs text-muted-foreground">
            {data.spreadsheets.length} file ditemukan
            {totalPages > 1 && ` · Halaman ${current} dari ${totalPages}`}
          </p>
        </div>
        {data.spreadsheets.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted-foreground">
            Belum ada spreadsheet. Klik <strong className="text-foreground">Sinkronkan Sekarang</strong> untuk memulai.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left">Nama</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-right">Data</th>
                  <th className="px-4 py-3 text-left">Disinkron</th>
                  <th className="px-4 py-3 text-left">Pesan</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((s) => (
                  <tr key={s.id} className="border-t border-border transition-colors hover:bg-muted/40">
                    <td className="px-4 py-3 font-medium text-foreground">{s.name}</td>
                    <td className="px-4 py-3"><StatusPill status={s.status} /></td>
                    <td className="px-4 py-3 text-right tabular-nums">{s.jumlah_data}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {s.last_synced_at ? new Date(s.last_synced_at).toLocaleString("id-ID") : "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-destructive max-w-md truncate" title={s.last_error ?? ""}>
                      {s.last_error ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data.spreadsheets.length > 0 && totalPages > 1 && (
          <div className="border-t border-border px-5 pb-5">
            <Pagination page={current} totalPages={totalPages} onChange={setPage} />
          </div>
        )}
      </section>
    </div>
  );
}

function StatusCard({ title, ok, detail }: { title: string; ok: boolean; detail: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{title}</p>
        {ok ? <CheckCircle2 className="h-5 w-5 text-success" /> : <XCircle className="h-5 w-5 text-destructive" />}
      </div>
      <p className={cn("mt-3 text-sm font-semibold", ok ? "text-foreground" : "text-destructive")}>
        {ok ? "Terhubung" : "Bermasalah"}
      </p>
      <p className="mt-1 text-xs text-muted-foreground line-clamp-3 break-all">{detail}</p>
    </div>
  );
}

function CountCard({ label, value, tone }: { label: string; value: number; tone: "primary" | "success" | "destructive" | "muted" }) {
  const tones = {
    primary: "bg-primary/10 text-primary",
    success: "bg-success/15 text-success",
    destructive: "bg-destructive/15 text-destructive",
    muted: "bg-muted text-muted-foreground",
  };
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
        <span className={cn("grid h-9 w-9 place-items-center rounded-lg", tones[tone])}>
          <Activity className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-3 text-3xl font-bold tabular-nums">{value}</p>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    valid: "bg-success/15 text-success border-success/30",
    invalid: "bg-destructive/15 text-destructive border-destructive/30",
    archived: "bg-muted text-muted-foreground border-border",
    pending: "bg-accent/15 text-accent border-accent/30",
  };
  return (
    <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase", map[status] ?? map.pending)}>
      {status}
    </span>
  );
}

const STEP_PLAN: Array<{ key: string; label: string }> = [
  { key: "env.project", label: "Membaca GOOGLE_PROJECT_ID" },
  { key: "env.email", label: "Membaca GOOGLE_CLIENT_EMAIL" },
  { key: "env.key", label: "Membaca GOOGLE_PRIVATE_KEY" },
  { key: "jwt+token", label: "Membuat JWT & meminta Access Token Google" },
  { key: "drive.api", label: "Mengakses Google Drive API" },
  { key: "folder", label: "Membuka folder GOOGLE_DRIVE_FOLDER_ID" },
  { key: "folder.count", label: "Menghitung jumlah spreadsheet di folder" },
  { key: "sheet.open", label: "Membaca spreadsheet pertama (Sheets API)" },
  { key: "tab.INFORMASI_KEGIATAN", label: "Mengecek tab INFORMASI_KEGIATAN" },
  { key: "tab.PROGRESS_WILAYAH", label: "Mengecek tab PROGRESS_WILAYAH" },
  { key: "tab.PROGRESS_PETUGAS", label: "Mengecek tab PROGRESS_PETUGAS" },
];

function ConnectionTester() {
  const [result, setResult] = useState<ConnectionTestResult | null>(null);
  const mut = useMutation({
    mutationFn: () => testGoogleConnection(),
    onSuccess: (r) => {
      setResult(r);
      if (r.stoppedAt) toast.error("Pengujian berhenti pada langkah bermasalah.");
      else toast.success("Semua langkah berhasil.");
    },
    onError: (e: Error) => {
      setResult({ checkedAt: new Date().toISOString(), stoppedAt: "client", steps: [
        { key: "client", label: "Memanggil server", ok: false, detail: null, error: e.message, durationMs: 0 },
      ]});
      toast.error(e.message);
    },
  });

  const byKey = new Map((result?.steps ?? []).map((s) => [s.key, s]));

  return (
    <section className="rounded-2xl border border-border bg-card shadow-soft overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-5">
        <div className="min-w-0">
          <h2 className="text-base font-semibold">Test Google Connection</h2>
          <p className="text-xs text-muted-foreground">
            Pengecekan koneksi langkah-per-langkah ke Google API. Tidak menulis apa pun ke database.
            {result?.checkedAt && ` · Diperiksa: ${new Date(result.checkedAt).toLocaleString("id-ID")}`}
          </p>
        </div>
        <Button onClick={() => mut.mutate()} disabled={mut.isPending}>
          {mut.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PlayCircle className="mr-2 h-4 w-4" />}
          {result ? "Uji Ulang" : "Test Google Connection"}
        </Button>
      </div>

      <ol className="divide-y divide-border">
        {STEP_PLAN.map((p, idx) => {
          const s = byKey.get(p.key);
          const state: "ok" | "fail" | "pending" | "idle" = s
            ? s.ok ? "ok" : "fail"
            : mut.isPending ? "pending" : "idle";
          return (
            <li key={p.key} className="flex items-start gap-3 px-5 py-3">
              <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center">
                {state === "ok" && <CheckCircle2 className="h-5 w-5 text-success" />}
                {state === "fail" && <XCircle className="h-5 w-5 text-destructive" />}
                {state === "pending" && <Loader2 className="h-5 w-5 animate-spin text-primary" />}
                {state === "idle" && <Circle className="h-5 w-5 text-muted-foreground/40" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-sm font-medium">
                  <span className="text-muted-foreground tabular-nums">{String(idx + 1).padStart(2, "0")}.</span>
                  <span>{p.label}</span>
                  {s && <span className="text-[11px] text-muted-foreground">({s.durationMs} ms)</span>}
                </p>
                {s?.detail && <p className="mt-0.5 text-xs text-muted-foreground break-all">{s.detail}</p>}
                {s?.error && (
                  <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap rounded-md border border-destructive/30 bg-destructive/5 p-2 text-[11px] text-destructive">
{s.error}
                  </pre>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {result?.stoppedAt && (
        <div className="border-t border-border bg-destructive/5 px-5 py-3 text-xs text-destructive">
          Pengujian dihentikan pada langkah <strong>{result.stoppedAt}</strong>. Perbaiki konfigurasi lalu klik Uji Ulang.
        </div>
      )}
    </section>
  );
}