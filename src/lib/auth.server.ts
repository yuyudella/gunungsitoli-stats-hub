import type { Role, SessionUser } from "./auth.types";
import { getRequestSession } from "./session.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const DEMO_ACCOUNTS: Record<string, { email: string; password: string; name: string; role: Role }> = {
  admin: {
    email: "admin@baga.local",
    password: "admin123",
    name: "Administrator BAGA",
    role: "admin",
  },
  pengguna: {
    email: "pengguna@baga.local",
    password: "pengguna123",
    name: "Pegawai BPS",
    role: "pengguna",
  },
};

function toSessionUser(
  profile: { id: string; email: string; nama_lengkap: string },
  role: Role,
): SessionUser {
  return {
    id: profile.id,
    username: profile.email.split("@")[0] ?? profile.email,
    email: profile.email,
    nama_lengkap: profile.nama_lengkap,
    role,
  };
}

async function readSessionById(userId: string): Promise<SessionUser | null> {
  const [{ data: profile, error: profileError }, { data: roleRow, error: roleError }] = await Promise.all([
    supabaseAdmin.from("profiles").select("id,email,nama_lengkap,is_active").eq("id", userId).maybeSingle(),
    supabaseAdmin.from("user_roles").select("role").eq("user_id", userId).maybeSingle(),
  ]);

  if (profileError || roleError) {
    throw new Error("Gagal memverifikasi akun. Silakan coba lagi.");
  }
  if (!profile?.is_active || !roleRow) return null;
  return toSessionUser(profile, roleRow.role);
}

export async function resolveRequestSession(): Promise<SessionUser | null> {
  const session = getRequestSession();
  return session ? readSessionById(session.id) : null;
}

async function findAuthUserByEmail(email: string): Promise<string | null> {
  const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw error;
  return data.users.find((user) => user.email?.toLowerCase() === email)?.id ?? null;
}

async function bootstrapDemoAccount(identifier: string, password: string): Promise<void> {
  const demo = DEMO_ACCOUNTS[identifier];
  if (!demo || demo.password !== password) return;

  const existingId = await findAuthUserByEmail(demo.email);
  if (existingId) return;

  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email: demo.email,
    password: demo.password,
    email_confirm: true,
    user_metadata: { nama_lengkap: demo.name },
  });
  if (error || !data.user) throw error ?? new Error("Akun demo tidak dapat dibuat.");

  const { error: roleError } = await supabaseAdmin.from("user_roles").upsert(
    { user_id: data.user.id, role: demo.role },
    { onConflict: "user_id" },
  );
  if (roleError) {
    await supabaseAdmin.auth.admin.deleteUser(data.user.id);
    throw roleError;
  }
}

export async function authenticateUser(identifierInput: string, password: string): Promise<SessionUser> {
  const identifier = identifierInput.trim().toLowerCase();
  const demo = DEMO_ACCOUNTS[identifier];
  const email = identifier.includes("@") ? identifier : demo?.email;

  if (!email) throw new Error("Gunakan email akun atau username demo yang valid.");

  let { data, error } = await supabaseAdmin.auth.signInWithPassword({ email, password });
  if (error && demo?.password === password) {
    await bootstrapDemoAccount(identifier, password);
    ({ data, error } = await supabaseAdmin.auth.signInWithPassword({ email, password }));
  }
  if (error || !data.user) {
    throw new Error("Username/email atau password salah, atau akun sedang nonaktif.");
  }

  const session = await readSessionById(data.user.id);
  if (!session) throw new Error("Akun ini nonaktif atau belum memiliki hak akses.");
  return session;
}
