import { createFileRoute } from "@tanstack/react-router";
import { Activity, CheckCircle2, Loader2, RefreshCw, ServerCog, XCircle } from "lucide-react";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { AuthGate } from "@/components/common/AuthGate";
import { Button } from "@/components/ui/button";
import { CardSkeleton } from "@/components/common/Skeletons";
import { getDiagnostics, runSync, type DiagnosticsData } from "@/lib/sync.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/diagnostik")({
  head: () => ({
    meta: [
      { title: "Diagnostik Integrasi — SIMOBPS" },
      { name: "description", content: "Status integrasi Google Drive & Sheets." },
    ],
  }),
  component: DiagnostikPage,
});

function DiagnostikPage() {
  return (
    <AuthGate adminOnly>
      <DiagnostikInner />
    </AuthGate>
  );
}

function DiagnostikInner() {
  const qc = useQueryClient();
  const fetchDiag = useServerFn(getDiagnostics);
  const triggerSync = useServerFn(runSync);
  const [autoBusy, setAutoBusy] = useState(false);

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["diagnostics"],
    queryFn: () => fetchDiag(),
  });

  const mut = useMutation({
    mutationFn: () => triggerSync(),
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

      {isLoading || !data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <CardSkeleton /><CardSkeleton /><CardSkeleton /><CardSkeleton />
        </div>
      ) : (
        <DiagBody data={data} />
      )}
    </div>
  );
}

function DiagBody({ data }: { data: DiagnosticsData }) {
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
          <p className="text-xs text-muted-foreground">{data.spreadsheets.length} file ditemukan</p>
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
                {data.spreadsheets.map((s) => (
                  <tr key={s.id} className="border-t border-border">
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