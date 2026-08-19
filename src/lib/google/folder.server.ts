import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const FOLDER_KEY = "google_drive_folder_id";

/** Jaringan ke database kadang gagal sesaat ("fetch failed"). Ulangi beberapa kali. */
async function withRetry<T>(label: string, fn: () => Promise<T>, attempts = 3): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (e) {
      lastErr = e;
      console.error(`[folder] ${label} attempt ${i + 1} failed:`, (e as Error).message);
      if (i < attempts - 1) await new Promise((r) => setTimeout(r, 300 * (i + 1)));
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

function envFolderId(): string {
  return (process.env.GOOGLE_DRIVE_FOLDER_ID ?? "").trim();
}

/** Baca nilai tersimpan (persisten). Melempar error bila DB gagal dibaca. */
async function readStoredFolderId(): Promise<string> {
  return withRetry("readStoredFolderId", async () => {
    const { data, error } = await supabaseAdmin
      .from("app_config")
      .select("value")
      .eq("key", FOLDER_KEY)
      .maybeSingle();
    if (error) throw new Error(`Gagal membaca konfigurasi folder: ${error.message}`);
    return (data?.value ?? "").trim();
  });
}

/**
 * Folder ID aktif: prioritas nilai tersimpan di DB (app_config),
 * env hanya dipakai bila belum pernah ada nilai tersimpan.
 */
export async function getActiveFolderId(): Promise<string | null> {
  try {
    const stored = await readStoredFolderId();
    if (stored) return stored;
  } catch (e) {
    console.error("[folder] readStoredFolderId failed:", (e as Error).message);
  }
  return envFolderId() || null;
}

export async function getFolderSource(): Promise<"db" | "env" | "none"> {
  try {
    if (await readStoredFolderId()) return "db";
  } catch (e) {
    console.error("[folder] getFolderSource failed:", (e as Error).message);
  }
  return envFolderId() ? "env" : "none";
}

/**
 * Simpan Folder ID aktif secara persisten. Melempar error bila gagal,
 * dan memverifikasi ulang hasil tulis agar tidak "sukses palsu".
 */
export async function setActiveFolderId(
  folderId: string,
  updatedBy: string | null,
): Promise<{ oldValue: string | null }> {
  let oldValue: string | null = null;
  try {
    oldValue = (await readStoredFolderId()) || envFolderId() || null;
  } catch {
    oldValue = envFolderId() || null;
  }

  await withRetry("setActiveFolderId", async () => {
    const { error } = await supabaseAdmin.from("app_config").upsert(
      {
        key: FOLDER_KEY,
        value: folderId,
        updated_at: new Date().toISOString(),
        updated_by: updatedBy,
      },
      { onConflict: "key" },
    );
    if (error) throw new Error(`Gagal menyimpan Folder ID: ${error.message}`);
  }).catch((e) => {
    throw new Error(`Gagal menyimpan Folder ID: ${(e as Error).message}`);
  });

  const verify = await readStoredFolderId();
  if (verify !== folderId) {
    throw new Error("Folder ID gagal tersimpan secara persisten (verifikasi ulang tidak cocok).");
  }

  return { oldValue };
}
