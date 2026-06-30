import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const FOLDER_KEY = "google_drive_folder_id";

/**
 * Folder ID aktif: nilai DB (app_config) bila ada, jika tidak fallback ke env.
 * Tidak mengubah pipeline; hanya menggeser sumber konfigurasi.
 */
export async function getActiveFolderId(): Promise<string | null> {
  try {
    const { data } = await supabaseAdmin
      .from("app_config")
      .select("value")
      .eq("key", FOLDER_KEY)
      .maybeSingle();
    const v = (data?.value ?? "").trim();
    if (v) return v;
  } catch {
    // fall through to env
  }
  const envv = (process.env.GOOGLE_DRIVE_FOLDER_ID ?? "").trim();
  return envv || null;
}

export async function getFolderSource(): Promise<"db" | "env" | "none"> {
  try {
    const { data } = await supabaseAdmin
      .from("app_config")
      .select("value")
      .eq("key", FOLDER_KEY)
      .maybeSingle();
    if ((data?.value ?? "").trim()) return "db";
  } catch {}
  return (process.env.GOOGLE_DRIVE_FOLDER_ID ?? "").trim() ? "env" : "none";
}
