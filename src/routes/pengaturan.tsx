import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Settings as SettingsIcon,
  Database,
  HardDrive,
  FileSpreadsheet,
  KeyRound,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Loader2,
  History,
  FolderOpen,
  Save,
  Plug,
  ShieldAlert,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  getSettingsBundle,
  testFolderConnection,
  saveFolderId,
  getConfigHistory,
  type TestConnectionResult,
} from "@/lib/settings.functions";
import { runSync } from "@/lib/sync.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/pengaturan")({
  head: () => ({
    meta: [
      { title: "Pengaturan — SIMOBPS" },
      { name: "description", content: "Pengaturan sistem dan integrasi Google." },
    ],
  }),
  component: PengaturanPage,
});

function PengaturanPage() {
  const { user, loading } = useAuth();
  if (loading) {
    return <div className="text-sm text-muted-foreground">Memuat…</div>;
  }
  if (!user || user.role !== "admin") {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center rounded-2xl border border-border bg-card p-8 text-center shadow-soft">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-destructive/10 text-destructive">
          <ShieldAlert className="h-6 w-6" />
        </span>
        <h2 className="mt-4 text-lg font-semibold">Akses Ditolak</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Anda tidak memiliki izin untuk mengakses halaman ini.
        </p>
      </div>
    );
  }
  return <PengaturanInner />;
}

function PengaturanInner() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["settings-bundle"],
    queryFn: () => getSettingsBundle(),
  });
  const history = useQuery({
    queryKey: ["config-history"],
    queryFn: () => getConfigHistory(),
  });

  const [folderId, setFolderId] = useState("");
  const [testResult, setTestResult] = useState<TestConnectionResult | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [postSaveOpen, setPostSaveOpen] = useState(false);
  const [syncSummary, setSyncSummary] = useState<{
    status: string;
    valid: number;
    invalid: number;
    archived: number;
    totalSpreadsheets: number;
    durasi_ms: number;
  } | null>(null);

  useEffect(() => {
    if (data?.folder.folderId !== undefined) {
      setFolderId(data.folder.folderId);
    }
  }, [data?.folder.folderId]);

  const testMut = useMutation({
    mutationFn: (fid: string) => testFolderConnection({ data: { folderId: fid } }),
    onSuccess: (r) => {
      setTestResult(r);
      if (r.ok) toast.success("Koneksi berhasil.");
      else toast.error(r.message);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const saveMut = useMutation({
    mutationFn: (fid: string) => saveFolderId({ data: { folderId: fid } }),
    onSuccess: () => {
      toast.success("Folder ID berhasil disimpan.");
      qc.invalidateQueries({ queryKey: ["settings-bundle"] });
      qc.invalidateQueries({ queryKey: ["config-history"] });
      setConfirmOpen(false);
      setPostSaveOpen(true);
    },
    onError: (e: Error) => {
      toast.error(e.message);
      setConfirmOpen(false);
    },
  });

  const syncMut = useMutation({
    mutationFn: () => runSync(),
    onSuccess: (s) => {
      setSyncSummary(s);
      toast.success(`Sinkronisasi ${s.status}.`);
      qc.invalidateQueries({ queryKey: ["settings-bundle"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["diagnostics"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const changed = (data?.folder.folderId ?? "") !== folderId.trim();

  return (
    <div className="animate-fade-up space-y-6">
      <PageHeader
        title="Pengaturan Sistem"
        description="Kelola integrasi Google Drive untuk SIMOBPS."
        icon={<SettingsIcon className="h-5 w-5" />}
      />

      {/* SECTION 1 — Informasi Sistem */}
      <section>
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground">Informasi Sistem</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <InfoCard
            icon={<SettingsIcon className="h-4 w-4" />}
            label="Nama Sistem"
            value={data?.system.appName ?? "—"}
          />
          <InfoCard label="Versi" value={data?.system.version ?? "—"} icon={<KeyRound className="h-4 w-4" />} />
          <InfoCard
            label="Status Sistem"
            value={
              <Badge variant="outline" className={cn(
                data?.system.status === "online"
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "border-destructive/40 bg-destructive/10 text-destructive",
              )}>
                {data?.system.status ?? "—"}
              </Badge>
            }
            icon={<Plug className="h-4 w-4" />}
          />
          <InfoCard
            label="Database"
            value={
              <Badge variant="outline" className={cn(
                data?.system.database === "ok"
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "border-destructive/40 bg-destructive/10 text-destructive",
              )}>
                {data?.system.database === "ok" ? "Terhubung" : "Error"}
              </Badge>
            }
            icon={<Database className="h-4 w-4" />}
          />
          <InfoCard
            label="Sinkronisasi Terakhir"
            value={data?.system.lastSyncAt ? new Date(data.system.lastSyncAt).toLocaleString("id-ID") : "Belum pernah"}
            icon={<RefreshCw className="h-4 w-4" />}
          />
          <InfoCard
            label="Spreadsheet Aktif"
            value={isLoading ? "…" : String(data?.system.activeSpreadsheets ?? 0)}
            icon={<FileSpreadsheet className="h-4 w-4" />}
          />
        </div>
      </section>

      {/* SECTION 2 — Status Integrasi */}
      <section>
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground">Status Integrasi</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatusCard label="Google Drive" status={data?.integration.drive} detail={data?.integration.details.drive} />
          <StatusCard label="Google Sheets" status={data?.integration.sheets} detail={data?.integration.details.sheets} />
          <StatusCard
            label="Service Account"
            status={data?.integration.serviceAccount}
            detail={data?.integration.details.serviceAccount}
          />
          <StatusCard label="Sinkronisasi" status={data?.integration.sync} detail={data?.integration.details.sync} />
        </div>
      </section>

      {/* SECTION 3 — Integrasi Google */}
      <section className="rounded-2xl border border-border bg-card p-6 shadow-soft">
        <div className="mb-1 flex items-center gap-2">
          <HardDrive className="h-4 w-4 text-primary" />
          <h2 className="text-base font-semibold">Integrasi Google</h2>
        </div>
        <p className="mb-4 text-xs text-muted-foreground">
          Hanya Folder ID yang dapat diubah dari website. Credential lain (Service Account, Private Key, Project ID) tetap
          disimpan secara aman pada environment server.
        </p>

        <div className="grid gap-2">
          <Label htmlFor="folder-id">Google Drive Folder ID</Label>
          <Input
            id="folder-id"
            value={folderId}
            onChange={(e) => setFolderId(e.target.value)}
            placeholder="Contoh: 1AbCdEfGhIjKlMnOpQrStUvWxYz"
            spellCheck={false}
            autoComplete="off"
            className="font-mono"
          />
          <p className="text-[11px] text-muted-foreground">
            Sumber aktif:{" "}
            <span className="font-medium">
              {data?.folder.source === "db"
                ? "tersimpan di database"
                : data?.folder.source === "env"
                  ? "fallback environment"
                  : "belum ada"}
            </span>
            {data?.folder.updatedAt
              ? ` • Diperbarui ${new Date(data.folder.updatedAt).toLocaleString("id-ID")} oleh ${data.folder.updatedBy ?? "—"}`
              : ""}
          </p>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            onClick={() => setConfirmOpen(true)}
            disabled={!changed || saveMut.isPending || !folderId.trim()}
          >
            {saveMut.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Simpan
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setTestResult(null);
              testMut.mutate(folderId.trim());
            }}
            disabled={testMut.isPending || !folderId.trim()}
          >
            {testMut.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plug className="mr-2 h-4 w-4" />}
            Test Koneksi
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setSyncSummary(null);
              syncMut.mutate();
            }}
            disabled={syncMut.isPending}
          >
            {syncMut.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
            Sinkronkan Sekarang
          </Button>
        </div>

        {/* Test result */}
        {testResult && (
          <div
            className={cn(
              "mt-5 rounded-xl border p-4 text-sm",
              testResult.ok
                ? "border-emerald-500/30 bg-emerald-500/5"
                : "border-destructive/30 bg-destructive/5",
            )}
          >
            <p className="flex items-center gap-2 font-semibold">
              {testResult.ok ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <XCircle className="h-4 w-4 text-destructive" />
              )}
              {testResult.ok ? "Koneksi berhasil. Folder siap digunakan." : testResult.message}
            </p>
            <ul className="mt-3 space-y-1.5">
              {testResult.steps.map((s, i) => (
                <li key={i} className="flex items-start gap-2 text-xs">
                  {s.ok ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  ) : (
                    <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive" />
                  )}
                  <span>
                    <span className="font-medium">{s.label}</span>
                    {s.detail && <span className="text-muted-foreground"> — {s.detail}</span>}
                  </span>
                </li>
              ))}
            </ul>

            {testResult.folder && (
              <div className="mt-4 grid gap-2 rounded-lg border border-border/50 bg-background/60 p-3 text-xs sm:grid-cols-2">
                <FolderRow icon={<FolderOpen className="h-3.5 w-3.5" />} label="Nama Folder" value={testResult.folder.name ?? "—"} />
                <FolderRow icon={<FileSpreadsheet className="h-3.5 w-3.5" />} label="Jumlah Spreadsheet" value={String(testResult.folder.spreadsheetCount)} />
                <FolderRow icon={<RefreshCw className="h-3.5 w-3.5" />} label="Modifikasi Terakhir" value={testResult.folder.modifiedTime ? new Date(testResult.folder.modifiedTime).toLocaleString("id-ID") : "—"} />
                <FolderRow icon={<KeyRound className="h-3.5 w-3.5" />} label="Owner" value={testResult.folder.owner ?? "—"} />
              </div>
            )}
          </div>
        )}

        {/* Sync summary */}
        {syncSummary && (
          <div className="mt-4 rounded-xl border border-border bg-muted/30 p-4 text-sm">
            <p className="font-semibold">Hasil Sinkronisasi</p>
            <div className="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              <KV k="Status" v={syncSummary.status} />
              <KV k="Jumlah Spreadsheet" v={String(syncSummary.totalSpreadsheets)} />
              <KV k="Valid / Invalid" v={`${syncSummary.valid} / ${syncSummary.invalid}`} />
              <KV k="Durasi" v={`${(syncSummary.durasi_ms / 1000).toFixed(1)} dtk`} />
            </div>
          </div>
        )}
      </section>

      {/* SECTION 4 — Riwayat */}
      <section className="rounded-2xl border border-border bg-card p-6 shadow-soft">
        <div className="mb-3 flex items-center gap-2">
          <History className="h-4 w-4 text-primary" />
          <h2 className="text-base font-semibold">Riwayat Konfigurasi</h2>
          <span className="text-xs text-muted-foreground">(20 terakhir)</span>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Waktu</TableHead>
                <TableHead>Admin</TableHead>
                <TableHead>Folder ID Lama</TableHead>
                <TableHead>Folder ID Baru</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {history.isLoading ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-6 text-center text-xs text-muted-foreground">
                    Memuat riwayat…
                  </TableCell>
                </TableRow>
              ) : (history.data?.length ?? 0) === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-6 text-center text-xs text-muted-foreground">
                    Belum ada perubahan.
                  </TableCell>
                </TableRow>
              ) : (
                history.data!.map((h) => (
                  <TableRow key={h.id}>
                    <TableCell className="whitespace-nowrap text-xs">{new Date(h.changedAt).toLocaleString("id-ID")}</TableCell>
                    <TableCell className="text-xs">{h.changedBy ?? "—"}</TableCell>
                    <TableCell className="max-w-[220px] truncate font-mono text-xs text-muted-foreground">{h.oldValue ?? "—"}</TableCell>
                    <TableCell className="max-w-[220px] truncate font-mono text-xs">{h.newValue ?? "—"}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </section>

      {/* Dialog konfirmasi simpan */}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Simpan Folder ID baru?</AlertDialogTitle>
            <AlertDialogDescription>
              Folder ID akan divalidasi terlebih dahulu sebelum disimpan. Pastikan Service Account
              memiliki akses Viewer ke folder ini.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saveMut.isPending}>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                saveMut.mutate(folderId.trim());
              }}
              disabled={saveMut.isPending}
            >
              {saveMut.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Simpan
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog post-save: jalankan sync? */}
      <AlertDialog open={postSaveOpen} onOpenChange={setPostSaveOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Folder berhasil diperbarui</AlertDialogTitle>
            <AlertDialogDescription>Jalankan sinkronisasi sekarang?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Nanti Saja</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                setPostSaveOpen(false);
                setSyncSummary(null);
                syncMut.mutate();
              }}
            >
              Ya, Sinkronkan
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function InfoCard({ label, value, icon }: { label: string; value: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-soft">
      <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-muted-foreground">
        {icon}
        <span>{label}</span>
      </div>
      <div className="mt-2 text-sm font-semibold">{value}</div>
    </div>
  );
}

function StatusCard({
  label,
  status,
  detail,
}: {
  label: string;
  status?: "ok" | "warn" | "fail";
  detail?: string;
}) {
  const tone =
    status === "ok"
      ? "border-emerald-500/30 bg-emerald-500/5"
      : status === "warn"
        ? "border-amber-500/30 bg-amber-500/5"
        : status === "fail"
          ? "border-destructive/30 bg-destructive/5"
          : "border-border bg-muted/20";
  const dot =
    status === "ok" ? "bg-emerald-500" : status === "warn" ? "bg-amber-500" : status === "fail" ? "bg-destructive" : "bg-muted-foreground";
  const text =
    status === "ok" ? "Sehat" : status === "warn" ? "Perhatian" : status === "fail" ? "Gagal" : "—";
  return (
    <div className={cn("rounded-2xl border p-4 shadow-soft", tone)}>
      <div className="flex items-center gap-2">
        <span className={cn("h-2.5 w-2.5 rounded-full", dot)} />
        <p className="text-sm font-semibold">{label}</p>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{text}</p>
      {detail && <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground/80">{detail}</p>}
    </div>
  );
}

function FolderRow({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-muted-foreground">{icon}</span>
      <span className="text-muted-foreground">{label}:</span>
      <span className="truncate font-medium">{value}</span>
    </div>
  );
}

function KV({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-lg border border-border/60 bg-background/40 p-2">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{k}</p>
      <p className="mt-0.5 truncate font-semibold">{v}</p>
    </div>
  );
}
