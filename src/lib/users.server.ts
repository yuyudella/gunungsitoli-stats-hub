import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Role } from "./auth.types";
import { assertSafeDelete, assertSafeEdit } from "./user-policy";
import type {
  CreateManagedUserInput,
  ManagedUser,
  ManagedUserFilters,
  ManagedUserList,
  ResetManagedUserPasswordInput,
  UpdateManagedUserInput,
} from "./users.types";

const PAGE_SIZE = 10;

function readableAuthError(error: { message: string }, fallback: string): Error {
  if (/already registered|already exists|duplicate/i.test(error.message)) {
    return new Error("Email tersebut sudah terdaftar.");
  }
  if (/password/i.test(error.message) && /(least|short|weak)/i.test(error.message)) {
    return new Error("Password belum memenuhi ketentuan keamanan Supabase Auth.");
  }
  if (/email/i.test(error.message) && /invalid/i.test(error.message)) {
    return new Error("Alamat email tidak valid.");
  }
  return new Error(`${fallback} ${error.message}`);
}

export async function listManagedUsers(filters: ManagedUserFilters): Promise<ManagedUserList> {
  const [{ data: profiles, error: profileError }, { data: roles, error: roleError }] = await Promise.all([
    supabaseAdmin
      .from("profiles")
      .select("id,email,nama_lengkap,is_active,created_at")
      .order("created_at", { ascending: false })
      .limit(1000),
    supabaseAdmin.from("user_roles").select("user_id,role").limit(1000),
  ]);
  if (profileError || roleError) throw new Error("Daftar pengguna tidak dapat dimuat.");

  const roleByUser = new Map((roles ?? []).map((row) => [row.user_id, row.role]));
  const search = filters.search.trim().toLowerCase();
  const allUsers = (profiles ?? []).flatMap((profile) => {
    const role = roleByUser.get(profile.id);
    if (!role) return [];
    return [{
      id: profile.id,
      email: profile.email,
      namaLengkap: profile.nama_lengkap,
      role,
      isActive: profile.is_active,
      createdAt: profile.created_at,
    }];
  });
  const filtered = allUsers.filter((user) => {
    const matchesSearch = !search || user.namaLengkap.toLowerCase().includes(search) || user.email.toLowerCase().includes(search);
    const matchesRole = filters.role === "all" || user.role === filters.role;
    const matchesStatus = filters.status === "all" || (filters.status === "active" ? user.isActive : !user.isActive);
    return matchesSearch && matchesRole && matchesStatus;
  });

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, filters.page), pageCount);
  const start = (page - 1) * PAGE_SIZE;
  return { users: filtered.slice(start, start + PAGE_SIZE), total: filtered.length, page, pageCount };
}

export async function createManagedUser(input: CreateManagedUserInput): Promise<void> {
  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    user_metadata: { nama_lengkap: input.namaLengkap },
  });
  if (error || !data.user) throw readableAuthError(error ?? { message: "Akun tidak dibuat." }, "Gagal menambah pengguna.");

  const userId = data.user.id;
  try {
    const [{ error: profileError }, { error: roleError }] = await Promise.all([
      supabaseAdmin.from("profiles").update({
        nama_lengkap: input.namaLengkap,
        email: input.email,
        is_active: input.isActive,
        updated_at: new Date().toISOString(),
      }).eq("id", userId),
      supabaseAdmin.from("user_roles").upsert(
        { user_id: userId, role: input.role },
        { onConflict: "user_id" },
      ),
    ]);
    if (profileError || roleError) throw profileError ?? roleError;

    const { error: statusError } = await supabaseAdmin.auth.admin.updateUserById(userId, {
      ban_duration: input.isActive ? "none" : "876000h",
    });
    if (statusError) throw statusError;
  } catch (cause) {
    await supabaseAdmin.auth.admin.deleteUser(userId);
    const error = cause as { message?: string };
    throw new Error(error.message ?? "Gagal melengkapi profil pengguna.");
  }
}

async function readTarget(userId: string): Promise<ManagedUser> {
  const [{ data: profile, error: profileError }, { data: roleRow, error: roleError }] = await Promise.all([
    supabaseAdmin.from("profiles").select("id,email,nama_lengkap,is_active,created_at").eq("id", userId).maybeSingle(),
    supabaseAdmin.from("user_roles").select("role").eq("user_id", userId).maybeSingle(),
  ]);
  if (profileError || roleError || !profile || !roleRow) throw new Error("Pengguna tidak ditemukan.");
  return {
    id: profile.id,
    email: profile.email,
    namaLengkap: profile.nama_lengkap,
    role: roleRow.role,
    isActive: profile.is_active,
    createdAt: profile.created_at,
  };
}

async function getAdminCounts(): Promise<{ active: number; total: number }> {
  const { data: admins, error } = await supabaseAdmin.from("user_roles").select("user_id").eq("role", "admin");
  if (error) throw new Error("Jumlah Admin tidak dapat diverifikasi.");
  const ids = (admins ?? []).map((row) => row.user_id);
  if (ids.length === 0) return { active: 0, total: 0 };
  const { count, error: activeError } = await supabaseAdmin
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("is_active", true)
    .in("id", ids);
  if (activeError) throw new Error("Jumlah Admin aktif tidak dapat diverifikasi.");
  return { active: count ?? 0, total: ids.length };
}

async function getSafety(actorId: string, target: ManagedUser) {
  const counts = await getAdminCounts();
  return {
    actorId,
    targetId: target.id,
    targetRole: target.role,
    activeAdminCount: counts.active,
    totalAdminCount: counts.total,
  };
}

export async function updateManagedUser(actorId: string, input: UpdateManagedUserInput): Promise<void> {
  const target = await readTarget(input.id);
  assertSafeEdit({ ...(await getSafety(actorId, target)), nextRole: input.role, nextActive: input.isActive });

  const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(input.id, {
    email: input.email,
    email_confirm: true,
    user_metadata: { nama_lengkap: input.namaLengkap },
    ban_duration: input.isActive ? "none" : "876000h",
  });
  if (authError) throw readableAuthError(authError, "Gagal memperbarui akun autentikasi.");

  const [{ error: profileError }, { error: roleError }] = await Promise.all([
    supabaseAdmin.from("profiles").update({
      nama_lengkap: input.namaLengkap,
      email: input.email,
      is_active: input.isActive,
      updated_at: new Date().toISOString(),
    }).eq("id", input.id),
    supabaseAdmin.from("user_roles").upsert(
      { user_id: input.id, role: input.role },
      { onConflict: "user_id" },
    ),
  ]);
  if (profileError || roleError) throw new Error("Akun autentikasi berubah, tetapi profil gagal diperbarui. Silakan coba lagi.");
}

export async function setManagedUserActive(actorId: string, userId: string, isActive: boolean): Promise<void> {
  const target = await readTarget(userId);
  await updateManagedUser(actorId, {
    id: target.id,
    namaLengkap: target.namaLengkap,
    email: target.email,
    role: target.role,
    isActive,
  });
}

export async function resetManagedUserPassword(input: ResetManagedUserPasswordInput): Promise<void> {
  await readTarget(input.id);
  const { error } = await supabaseAdmin.auth.admin.updateUserById(input.id, { password: input.password });
  if (error) throw readableAuthError(error, "Gagal mengatur ulang password.");
}

export async function deleteManagedUser(actorId: string, userId: string): Promise<void> {
  const target = await readTarget(userId);
  assertSafeDelete(await getSafety(actorId, target));
  const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
  if (error) throw readableAuthError(error, "Gagal menghapus pengguna.");
}
