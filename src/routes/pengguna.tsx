import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import {
  CircleAlert,
  KeyRound,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserRoundX,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { AuthGate } from "@/components/common/AuthGate";
import { Pagination } from "@/components/common/Pagination";
import { EmptyState } from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { UserFormDialog, type UserFormSubmission } from "@/components/users/UserFormDialog";
import { ResetPasswordDialog } from "@/components/users/ResetPasswordDialog";
import { useAuth } from "@/lib/auth";
import type { ManagedUser } from "@/lib/users.types";
import type { ResetManagedUserPasswordInput } from "@/lib/users.types";
import {
  createManagedUser,
  deleteManagedUser,
  getManagedUsers,
  resetManagedUserPassword,
  setManagedUserActive,
  updateManagedUser,
} from "@/lib/users.functions";

interface UserSearch {
  q?: string;
  role?: string;
  status?: string;
  page?: number;
}

export const Route = createFileRoute("/pengguna")({
  validateSearch: (search: Record<string, unknown>): UserSearch => ({
    q: typeof search["q"] === "string" ? search["q"] : undefined,
    role: typeof search["role"] === "string" ? search["role"] : undefined,
    status: typeof search["status"] === "string" ? search["status"] : undefined,
    page: typeof search["page"] === "number" ? search["page"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Manajemen Pengguna — BAGA" },
      { name: "description", content: "Kelola akun, role, dan status pengguna BAGA." },
      { property: "og:title", content: "Manajemen Pengguna — BAGA" },
      { property: "og:description", content: "Kelola akun, role, dan status pengguna BAGA." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PenggunaPage,
});

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Operasi tidak dapat diselesaikan.";
}

function PenggunaPage() {
  return <AuthGate adminOnly><UserManager /></AuthGate>;
}

function UserManager() {
  const { user: currentUser } = useAuth();
  const searchParams = Route.useSearch();
  const navigate = useNavigate({ from: "/pengguna" });
  const queryClient = useQueryClient();
  const fetchUsers = useServerFn(getManagedUsers);
  const createFn = useServerFn(createManagedUser);
  const updateFn = useServerFn(updateManagedUser);
  const resetFn = useServerFn(resetManagedUserPassword);
  const statusFn = useServerFn(setManagedUserActive);
  const deleteFn = useServerFn(deleteManagedUser);
  const [formOpen, setFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [resetUser, setResetUser] = useState<ManagedUser | null>(null);
  const [confirmation, setConfirmation] = useState<{ type: "delete" | "toggle"; user: ManagedUser } | null>(null);

  const q = searchParams.q ?? "";
  const roleParam = searchParams.role ?? "all";
  const statusParam = searchParams.status ?? "all";
  const role = ["admin", "pengguna"].includes(roleParam) ? roleParam as "admin" | "pengguna" : "all";
  const status = ["active", "inactive"].includes(statusParam) ? statusParam as "active" | "inactive" : "all";
  const page = Math.max(1, Math.floor(searchParams.page ?? 1));

  const usersQuery = useQuery({
    queryKey: ["managed-users", q, role, status, page],
    queryFn: () => fetchUsers({ data: { search: q, role, status, page } }),
  });
  const createMutation = useMutation({ mutationFn: createFn });
  const updateMutation = useMutation({ mutationFn: updateFn });
  const resetMutation = useMutation({ mutationFn: resetFn });
  const statusMutation = useMutation({ mutationFn: statusFn });
  const deleteMutation = useMutation({ mutationFn: deleteFn });

  function updateSearch(next: Partial<UserSearch>) {
    void navigate({ search: (previous) => ({ ...previous, ...next }), replace: true });
  }

  async function refreshUsers() {
    await queryClient.invalidateQueries({ queryKey: ["managed-users"] });
  }

  async function submitForm(submission: UserFormSubmission) {
    try {
      if (submission.mode === "create") await createMutation.mutateAsync({ data: submission.data });
      else await updateMutation.mutateAsync({ data: submission.data });
      toast.success(submission.mode === "create" ? "Pengguna berhasil ditambahkan." : "Perubahan pengguna berhasil disimpan.");
      setFormOpen(false);
      setEditingUser(null);
      await refreshUsers();
    } catch (error) {
      toast.error(errorMessage(error));
      throw error;
    }
  }

  async function submitReset(data: ResetManagedUserPasswordInput) {
    try {
      await resetMutation.mutateAsync({ data });
      toast.success("Password pengguna berhasil diatur ulang.");
      setResetUser(null);
    } catch (error) {
      toast.error(errorMessage(error));
      throw error;
    }
  }

  async function confirmAction() {
    if (!confirmation) return;
    try {
      if (confirmation.type === "delete") {
        await deleteMutation.mutateAsync({ data: { id: confirmation.user.id } });
        toast.success("Pengguna berhasil dihapus.");
      } else {
        const nextActive = !confirmation.user.isActive;
        await statusMutation.mutateAsync({ data: { id: confirmation.user.id, isActive: nextActive } });
        toast.success(nextActive ? "Akun berhasil diaktifkan." : "Akun berhasil dinonaktifkan.");
      }
      setConfirmation(null);
      await refreshUsers();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  const data = usersQuery.data;
  const busyConfirmation = statusMutation.isPending || deleteMutation.isPending;

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Manajemen Pengguna"
        description="Kelola akun, hak akses, dan status pengguna BAGA."
        icon={<Users className="h-5 w-5" />}
        actions={<Button onClick={() => { setEditingUser(null); setFormOpen(true); }}><Plus className="mr-2 h-4 w-4" />Tambah Pengguna</Button>}
      />

      <section className="rounded-2xl border border-border bg-card shadow-soft">
        <div className="grid gap-3 border-b border-border p-4 md:grid-cols-[minmax(0,1fr)_180px_180px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input aria-label="Cari nama atau email" placeholder="Cari nama atau email..." value={q} onChange={(event) => updateSearch({ q: event.target.value, page: 1 })} className="pl-9" />
          </div>
          <Select value={role} onValueChange={(value) => updateSearch({ role: value, page: 1 })}>
            <SelectTrigger aria-label="Filter role"><SelectValue placeholder="Semua role" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua role</SelectItem>
              <SelectItem value="admin">Admin</SelectItem>
              <SelectItem value="pengguna">Pengguna</SelectItem>
            </SelectContent>
          </Select>
          <Select value={status} onValueChange={(value) => updateSearch({ status: value, page: 1 })}>
            <SelectTrigger aria-label="Filter status"><SelectValue placeholder="Semua status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua status</SelectItem>
              <SelectItem value="active">Aktif</SelectItem>
              <SelectItem value="inactive">Nonaktif</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {usersQuery.isPending ? (
          <div className="space-y-3 p-4" aria-label="Memuat pengguna">
            {Array.from({ length: 5 }, (_, index) => <div key={index} className="skeleton h-14 w-full" />)}
          </div>
        ) : usersQuery.isError ? (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <CircleAlert className="h-8 w-8 text-destructive" />
            <h2 className="mt-3 text-base font-semibold">Daftar pengguna tidak dapat dimuat</h2>
            <p className="mt-1 text-sm text-muted-foreground">{errorMessage(usersQuery.error)}</p>
            <Button variant="outline" className="mt-4" onClick={() => void usersQuery.refetch()}>Coba Lagi</Button>
          </div>
        ) : data && data.users.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] table-fixed text-left text-sm">
                <thead className="sticky top-0 z-10 bg-muted/95 text-xs text-muted-foreground backdrop-blur">
                  <tr className="border-b border-border">
                    <th className="h-11 w-[35%] px-4 font-semibold">Pengguna</th>
                    <th className="h-11 w-[15%] px-4 font-semibold">Role</th>
                    <th className="h-11 w-[15%] px-4 font-semibold">Status</th>
                    <th className="h-11 w-[20%] px-4 font-semibold">Dibuat</th>
                    <th className="h-11 w-[15%] px-4 text-right font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {data.users.map((user) => (
                    <tr key={user.id} className="h-14 border-b border-border last:border-0 hover:bg-muted/40">
                      <td className="px-4">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-xs font-bold text-primary">
                            {user.namaLengkap.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold">{user.namaLengkap}{user.id === currentUser?.id && <span className="ml-1.5 font-normal text-muted-foreground">(Anda)</span>}</p>
                            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4"><Badge variant={user.role === "admin" ? "default" : "secondary"}>{user.role === "admin" ? "Admin" : "Pengguna"}</Badge></td>
                      <td className="px-4"><Badge variant="outline" className={user.isActive ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-border bg-muted text-muted-foreground"}>{user.isActive ? "Aktif" : "Nonaktif"}</Badge></td>
                      <td className="px-4 text-muted-foreground">{new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(user.createdAt))}</td>
                      <td className="px-4 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`Aksi untuk ${user.namaLengkap}`}><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-52">
                            <DropdownMenuItem onSelect={() => { setEditingUser(user); setFormOpen(true); }}><Pencil />Edit Pengguna</DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => setResetUser(user)}><KeyRound />Reset Password</DropdownMenuItem>
                            <DropdownMenuItem disabled={user.id === currentUser?.id} onSelect={() => setConfirmation({ type: "toggle", user })}>
                              {user.isActive ? <UserRoundX /> : <UserCheck />}{user.isActive ? "Nonaktifkan Akun" : "Aktifkan Akun"}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-destructive focus:text-destructive" disabled={user.id === currentUser?.id} onSelect={() => setConfirmation({ type: "delete", user })}><Trash2 />Hapus Pengguna</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-col items-center justify-between gap-2 border-t border-border px-4 py-3 text-xs text-muted-foreground sm:flex-row">
              <span>{data.total} pengguna ditemukan · 10 per halaman</span>
              <span>Halaman {data.page} dari {data.pageCount}</span>
            </div>
            <Pagination page={data.page} totalPages={data.pageCount} onChange={(nextPage) => updateSearch({ page: nextPage })} />
          </>
        ) : (
          <div className="p-4"><EmptyState icon={Users} title="Pengguna tidak ditemukan" description="Ubah kata pencarian atau filter, atau tambahkan akun baru." /></div>
        )}
      </section>

      {currentUser && <UserFormDialog open={formOpen} onOpenChange={setFormOpen} user={editingUser} currentUserId={currentUser.id} busy={createMutation.isPending || updateMutation.isPending} onSubmit={submitForm} />}
      <ResetPasswordDialog user={resetUser} onOpenChange={(open) => { if (!open) setResetUser(null); }} busy={resetMutation.isPending} onSubmit={submitReset} />

      <AlertDialog open={Boolean(confirmation)} onOpenChange={(open) => { if (!open && !busyConfirmation) setConfirmation(null); }}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmation?.type === "delete" ? "Hapus pengguna?" : confirmation?.user.isActive ? "Nonaktifkan akun?" : "Aktifkan akun?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmation?.type === "delete"
                ? `Akun ${confirmation.user.namaLengkap} akan dihapus permanen. Data kegiatan, wilayah, dan riwayat monitoring tidak akan dihapus.`
                : confirmation?.user.isActive
                  ? `${confirmation.user.namaLengkap} tidak akan dapat masuk atau mengakses fitur internal sampai diaktifkan kembali.`
                  : `${confirmation?.user.namaLengkap} akan dapat masuk kembali sesuai hak aksesnya.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel disabled={busyConfirmation}>Batal</AlertDialogCancel>
            <AlertDialogAction className={confirmation?.type === "delete" ? "bg-destructive text-destructive-foreground hover:bg-destructive/90" : undefined} onClick={(event) => { event.preventDefault(); void confirmAction(); }} disabled={busyConfirmation}>
              {busyConfirmation ? "Memproses..." : confirmation?.type === "delete" ? "Hapus Permanen" : "Ya, Lanjutkan"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
