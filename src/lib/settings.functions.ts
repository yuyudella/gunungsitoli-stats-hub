import { createServerFn } from "@tanstack/react-start";

export interface SystemInfo {
  appName: string;
  version: string;
  status: "online" | "offline";
  database: "ok" | "error";
  databaseError?: string | null;
  lastSyncAt: string | null;
  lastSyncStatus: string | null;
  activeSpreadsheets: number;
  folderSource: "db" | "env" | "none";
}

export interface FolderConfig {
  folderId: string;
  source: "db" | "env" | "none";
  updatedAt: string | null;
  updatedBy: string | null;
}

export interface IntegrationStatus {
  drive: "ok" | "warn" | "fail";
  sheets: "ok" | "warn" | "fail";
  serviceAccount: "ok" | "warn" | "fail";
  sync: "ok" | "warn" | "fail";
  details: {
    drive?: string;
    sheets?: string;
    serviceAccount?: string;
    sync?: string;
  };
}

export interface FolderInfo {
  id: string;
  name: string | null;
  modifiedTime: string | null;
  owner: string | null;
  spreadsheetCount: number;
}

export interface TestConnectionResult {
  ok: boolean;
  message: string;
  steps: { label: string; ok: boolean; detail: string | null }[];
  folder?: FolderInfo | null;
}

export interface ConfigHistoryEntry {
  id: number;
  changedAt: string;
  changedBy: string | null;
  oldValue: string | null;
  newValue: string | null;
}

const FOLDER_KEY = "google_drive_folder_id";

export const getSettingsBundle = createServerFn({ method: "GET" }).handler(
  async (): Promise<{
    system: SystemInfo;
    folder: FolderConfig;
    integration: IntegrationStatus;
  }> => {
    const { requireStrictAdmin } = await import("./admin.server");
    requireStrictAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { getActiveFolderId, getFolderSource } = await import("./google/folder.server");
    const { probeAccessToken, readGoogleCreds } = await import("./google/jwt.server");
    const { probeSheets } = await import("./google/sheets.server");

    // System info
    let dbOk: SystemInfo["database"] = "ok";
    let dbErr: string | null = null;
    let activeCount = 0;
    let lastRunAt: string | null = null;
    let lastRunStatus: string | null = null;
    try {
      const [{ count }, { data: state }] = await Promise.all([
        supabaseAdmin.from("spreadsheets").select("id", { count: "exact", head: true }).neq("status", "archived"),
        supabaseAdmin
          .from("sync_state")
          .select("last_run_at,last_run_status")
          .eq("id", 1)
          .maybeSingle(),
      ]);
      activeCount = count ?? 0;
      lastRunAt = state?.last_run_at ?? null;
      lastRunStatus = state?.last_run_status ?? null;
    } catch (e) {
      dbOk = "error";
      dbErr = (e as Error).message;
    }

    const folderId = (await getActiveFolderId()) ?? "";
    const source = await getFolderSource();
    let cfgRow: { updated_at?: string; updated_by?: string | null } | null = null;
    try {
      const { data } = await supabaseAdmin
        .from("app_config")
        .select("updated_at,updated_by")
        .eq("key", FOLDER_KEY)
        .maybeSingle();
      cfgRow = data ?? null;
    } catch {}

    // Integration status (lightweight)
    let saOk = false;
    try {
      readGoogleCreds();
      saOk = true;
    } catch {}
    const [tok, sh] = await Promise.all([probeAccessToken(), probeSheets()]);
    const driveOk = tok.ok;
    const integration: IntegrationStatus = {
      serviceAccount: saOk ? "ok" : "fail",
      drive: driveOk ? "ok" : "fail",
      sheets: sh.ok ? "ok" : "fail",
      sync:
        lastRunStatus === "success"
          ? "ok"
          : lastRunStatus === "partial"
            ? "warn"
            : lastRunStatus
              ? "fail"
              : "warn",
      details: {
        serviceAccount: saOk ? "Service account terdeteksi." : "Credential service account tidak terbaca.",
        drive: tok.error ?? undefined,
        sheets: sh.error ?? undefined,
        sync: lastRunStatus ? `Status terakhir: ${lastRunStatus}` : "Belum pernah disinkronisasi.",
      },
    };

    return {
      system: {
        appName: "SIMOBPS",
        version: "3B.0",
        status: dbOk === "ok" && saOk ? "online" : "offline",
        database: dbOk,
        databaseError: dbErr,
        lastSyncAt: lastRunAt,
        lastSyncStatus: lastRunStatus,
        activeSpreadsheets: activeCount,
        folderSource: source,
      },
      folder: {
        folderId,
        source,
        updatedAt: cfgRow?.updated_at ?? null,
        updatedBy: cfgRow?.updated_by ?? null,
      },
      integration,
    };
  },
);

// ---- Test connection (optionally with a candidate folder id, without saving)
export const testFolderConnection = createServerFn({ method: "POST" })
  .inputValidator((d: { folderId?: string } | undefined) => d ?? {})
  .handler(async ({ data }): Promise<TestConnectionResult> => {
    const { requireStrictAdmin } = await import("./admin.server");
    requireStrictAdmin();
    const { getAccessToken } = await import("./google/jwt.server");
    const { getActiveFolderId } = await import("./google/folder.server");

    const steps: TestConnectionResult["steps"] = [];
    const candidate = (data.folderId ?? "").trim() || (await getActiveFolderId()) || "";

    if (!candidate) {
      return {
        ok: false,
        message: "Folder ID belum diisi.",
        steps: [{ label: "Folder ID tersedia", ok: false, detail: "Kosong." }],
        folder: null,
      };
    }

    // 1. Auth
    let token = "";
    try {
      token = await getAccessToken();
      steps.push({ label: "Autentikasi Service Account", ok: true, detail: "OAuth token diperoleh." });
    } catch (e) {
      const msg = (e as Error).message;
      steps.push({ label: "Autentikasi Service Account", ok: false, detail: msg });
      return { ok: false, message: `Service Account gagal autentikasi: ${msg}`, steps, folder: null };
    }

    // 2. Folder ditemukan
    let folderName: string | null = null;
    let modifiedTime: string | null = null;
    let owner: string | null = null;
    try {
      const res = await fetch(
        `https://www.googleapis.com/drive/v3/files/${candidate}?fields=id,name,mimeType,modifiedTime,owners(emailAddress,displayName)&supportsAllDrives=true`,
        { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15000) },
      );
      const text = await res.text();
      if (res.status === 404) {
        steps.push({ label: "Folder ditemukan", ok: false, detail: "Folder tidak ditemukan." });
        return { ok: false, message: "Folder tidak ditemukan.", steps, folder: null };
      }
      if (res.status === 403) {
        steps.push({
          label: "Service Account memiliki akses",
          ok: false,
          detail: "Service Account belum memiliki akses Viewer pada folder ini.",
        });
        return {
          ok: false,
          message: "Service Account belum memiliki akses Viewer pada folder ini.",
          steps,
          folder: null,
        };
      }
      if (!res.ok) {
        steps.push({ label: "Folder ditemukan", ok: false, detail: `${res.status}: ${text}` });
        return { ok: false, message: `Google API error (${res.status}).`, steps, folder: null };
      }
      const j = JSON.parse(text) as {
        name?: string;
        mimeType?: string;
        modifiedTime?: string;
        owners?: { emailAddress?: string; displayName?: string }[];
      };
      if (j.mimeType && j.mimeType !== "application/vnd.google-apps.folder") {
        steps.push({ label: "Folder ditemukan", ok: false, detail: `ID bukan folder (${j.mimeType}).` });
        return { ok: false, message: "ID yang dimasukkan bukan folder.", steps, folder: null };
      }
      folderName = j.name ?? null;
      modifiedTime = j.modifiedTime ?? null;
      owner = j.owners?.[0]?.displayName ?? j.owners?.[0]?.emailAddress ?? null;
      steps.push({ label: "Folder ditemukan", ok: true, detail: folderName ?? candidate });
      steps.push({ label: "Service Account memiliki akses", ok: true, detail: "Akses Viewer terverifikasi." });
    } catch (e) {
      const msg = (e as Error).message;
      steps.push({ label: "Folder ditemukan", ok: false, detail: msg });
      return { ok: false, message: msg, steps, folder: null };
    }

    // 3. Spreadsheet ditemukan
    let firstId = "";
    let count = 0;
    try {
      const q = `'${candidate}' in parents and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`;
      const params = new URLSearchParams({
        q,
        fields: "files(id,name)",
        pageSize: "100",
        supportsAllDrives: "true",
        includeItemsFromAllDrives: "true",
      });
      const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(15000),
      });
      const text = await res.text();
      if (!res.ok) {
        steps.push({ label: "Spreadsheet ditemukan", ok: false, detail: `${res.status}: ${text}` });
        return { ok: false, message: `Gagal listing folder (${res.status}).`, steps, folder: null };
      }
      const j = JSON.parse(text) as { files?: { id: string; name: string }[] };
      count = j.files?.length ?? 0;
      if (count === 0) {
        steps.push({ label: "Spreadsheet ditemukan", ok: false, detail: "0 spreadsheet." });
        return {
          ok: false,
          message: "Tidak ditemukan Spreadsheet pada folder.",
          steps,
          folder: {
            id: candidate,
            name: folderName,
            modifiedTime,
            owner,
            spreadsheetCount: 0,
          },
        };
      }
      firstId = j.files![0].id;
      steps.push({ label: "Spreadsheet ditemukan", ok: true, detail: `${count} spreadsheet.` });
    } catch (e) {
      const msg = (e as Error).message;
      steps.push({ label: "Spreadsheet ditemukan", ok: false, detail: msg });
      return { ok: false, message: msg, steps, folder: null };
    }

    // 4. Spreadsheet dapat dibaca
    try {
      const res = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${firstId}?fields=sheets.properties.title`,
        { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15000) },
      );
      const text = await res.text();
      if (!res.ok) {
        steps.push({ label: "Spreadsheet dapat dibaca", ok: false, detail: `${res.status}: ${text}` });
        return { ok: false, message: `Sheets API gagal (${res.status}).`, steps, folder: null };
      }
      steps.push({ label: "Spreadsheet dapat dibaca", ok: true, detail: "OK." });
    } catch (e) {
      const msg = (e as Error).message;
      steps.push({ label: "Spreadsheet dapat dibaca", ok: false, detail: msg });
      return { ok: false, message: msg, steps, folder: null };
    }

    return {
      ok: true,
      message: "Koneksi berhasil. Folder siap digunakan.",
      steps,
      folder: {
        id: candidate,
        name: folderName,
        modifiedTime,
        owner,
        spreadsheetCount: count,
      },
    };
  });

// ---- Save folder ID (validates first)
export const saveFolderId = createServerFn({ method: "POST" })
  .inputValidator((d: { folderId: string }) => {
    const v = (d?.folderId ?? "").trim();
    if (!v) throw new Error("Folder ID tidak boleh kosong.");
    if (!/^[A-Za-z0-9_-]{10,}$/.test(v)) throw new Error("Format Folder ID tidak valid.");
    return { folderId: v };
  })
  .handler(async ({ data }): Promise<{ ok: true; folderId: string }> => {
    const { requireStrictAdmin } = await import("./admin.server");
    const admin = requireStrictAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Validate live (without persisting)
    const result = await testFolderConnectionImpl(data.folderId);
    if (!result.ok) {
      throw new Error(result.message);
    }

    // Get old
    const { data: prev } = await supabaseAdmin
      .from("app_config")
      .select("value")
      .eq("key", FOLDER_KEY)
      .maybeSingle();
    const oldValue = prev?.value ?? process.env.GOOGLE_DRIVE_FOLDER_ID ?? null;

    // Upsert
    await supabaseAdmin.from("app_config").upsert(
      {
        key: FOLDER_KEY,
        value: data.folderId,
        updated_at: new Date().toISOString(),
        updated_by: admin.username,
      },
      { onConflict: "key" },
    );

    // History
    if (oldValue !== data.folderId) {
      await supabaseAdmin.from("config_history").insert({
        key: FOLDER_KEY,
        old_value: oldValue,
        new_value: data.folderId,
        changed_by: admin.username,
      });
    }

    return { ok: true, folderId: data.folderId };
  });

// Internal helper to avoid the public wrapper (no auth context cost)
async function testFolderConnectionImpl(folderId: string) {
  const { getAccessToken } = await import("./google/jwt.server");
  try {
    const token = await getAccessToken();
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${folderId}?fields=id,mimeType&supportsAllDrives=true`,
      { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15000) },
    );
    if (res.status === 404) return { ok: false, message: "Folder tidak ditemukan." };
    if (res.status === 403) return { ok: false, message: "Service Account belum memiliki akses Viewer pada folder ini." };
    if (!res.ok) return { ok: false, message: `Google API error (${res.status}).` };
    const j = (await res.json()) as { mimeType?: string };
    if (j.mimeType && j.mimeType !== "application/vnd.google-apps.folder") {
      return { ok: false, message: "ID yang dimasukkan bukan folder." };
    }
    return { ok: true, message: "OK" };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}

export const getConfigHistory = createServerFn({ method: "GET" }).handler(
  async (): Promise<ConfigHistoryEntry[]> => {
    const { requireStrictAdmin } = await import("./admin.server");
    requireStrictAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("config_history")
      .select("id,changed_at,changed_by,old_value,new_value")
      .eq("key", FOLDER_KEY)
      .order("changed_at", { ascending: false })
      .limit(20);
    return (data ?? []).map((r) => ({
      id: r.id,
      changedAt: r.changed_at,
      changedBy: r.changed_by,
      oldValue: r.old_value,
      newValue: r.new_value,
    }));
  },
);
