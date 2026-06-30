import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { listSpreadsheetsInFolder, type DriveFile } from "./drive.server";
import { batchGet } from "./sheets.server";
import { getActiveFolderId } from "./folder.server";
import {
  parseInformasiKegiatan,
  parseProgressWilayah,
  parseProgressPetugas,
} from "./parser.server";

const REQUIRED_SHEETS = ["INFORMASI_KEGIATAN", "PROGRESS_WILAYAH", "PROGRESS_PETUGAS"];
const CONCURRENCY = 8;

export interface RunSummary {
  runId: string;
  status: "success" | "partial" | "failed";
  totalSpreadsheets: number;
  valid: number;
  invalid: number;
  archived: number;
  durasi_ms: number;
  error?: string;
}

function newUUID(): string {
  // Worker has crypto.randomUUID
  return (crypto as { randomUUID: () => string }).randomUUID();
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  async function worker() {
    while (true) {
      const idx = i++;
      if (idx >= items.length) return;
      out[idx] = await fn(items[idx]);
    }
  }
  const workers = Array.from({ length: Math.min(limit, items.length) }, () => worker());
  await Promise.all(workers);
  return out;
}

async function syncOne(
  runId: string,
  file: DriveFile,
): Promise<{ status: "valid" | "invalid"; jumlah_sheet: number; jumlah_data: number; error?: string }> {
  const t0 = Date.now();
  try {
    const { ranges } = await batchGet(file.id, REQUIRED_SHEETS);
    const missing = REQUIRED_SHEETS.filter((s) => ranges[s] === null);
    if (missing.length > 0) {
      const msg = `Worksheet hilang: ${missing.join(", ")}`;
      await supabaseAdmin.from("spreadsheets").update({
        status: "invalid",
        last_error: msg,
        last_synced_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        name: file.name,
        modified_time: file.modifiedTime,
      }).eq("id", file.id);
      await supabaseAdmin.from("sync_logs").insert({
        run_id: runId,
        spreadsheet_id: file.id,
        spreadsheet_name: file.name,
        status: "invalid",
        durasi_ms: Date.now() - t0,
        pesan_error: msg,
        jumlah_sheet: REQUIRED_SHEETS.length - missing.length,
        jumlah_data: 0,
      });
      return { status: "invalid", jumlah_sheet: REQUIRED_SHEETS.length - missing.length, jumlah_data: 0, error: msg };
    }

    const kegiatan = parseInformasiKegiatan(ranges["INFORMASI_KEGIATAN"] ?? []);
    const wilayah = parseProgressWilayah(ranges["PROGRESS_WILAYAH"] ?? []);
    const petugas = parseProgressPetugas(ranges["PROGRESS_PETUGAS"] ?? []);

    // Upsert kegiatan (parent already exists as spreadsheets row)
    await supabaseAdmin.from("kegiatan").upsert({
      spreadsheet_id: file.id,
      ...kegiatan,
      updated_at: new Date().toISOString(),
    });

    // Snapshot: hapus & insert ulang detail
    await supabaseAdmin.from("progress_wilayah").delete().eq("spreadsheet_id", file.id);
    if (wilayah.length > 0) {
      await supabaseAdmin.from("progress_wilayah").insert(
        wilayah.map((w) => ({ ...w, spreadsheet_id: file.id })),
      );
    }
    await supabaseAdmin.from("progress_petugas").delete().eq("spreadsheet_id", file.id);
    if (petugas.length > 0) {
      await supabaseAdmin.from("progress_petugas").insert(
        petugas.map((p) => ({ ...p, spreadsheet_id: file.id })),
      );
    }

    await supabaseAdmin.from("spreadsheets").update({
      status: "valid",
      last_error: null,
      last_synced_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      name: file.name,
      modified_time: file.modifiedTime,
    }).eq("id", file.id);

    const jumlah_data = 1 + wilayah.length + petugas.length;
    await supabaseAdmin.from("sync_logs").insert({
      run_id: runId,
      spreadsheet_id: file.id,
      spreadsheet_name: file.name,
      status: "valid",
      durasi_ms: Date.now() - t0,
      jumlah_sheet: REQUIRED_SHEETS.length,
      jumlah_data,
    });

    return { status: "valid", jumlah_sheet: REQUIRED_SHEETS.length, jumlah_data };
  } catch (e) {
    const msg = (e as Error).message;
    await supabaseAdmin.from("spreadsheets").update({
      status: "invalid",
      last_error: msg,
      last_synced_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      name: file.name,
    }).eq("id", file.id);
    await supabaseAdmin.from("sync_logs").insert({
      run_id: runId,
      spreadsheet_id: file.id,
      spreadsheet_name: file.name,
      status: "failed",
      durasi_ms: Date.now() - t0,
      pesan_error: msg,
      jumlah_sheet: 0,
      jumlah_data: 0,
    });
    return { status: "invalid", jumlah_sheet: 0, jumlah_data: 0, error: msg };
  }
}

export async function runFullSync(): Promise<RunSummary> {
  const runId = newUUID();
  const t0 = Date.now();
  const folderId = await getActiveFolderId();
  if (!folderId) {
    return { runId, status: "failed", totalSpreadsheets: 0, valid: 0, invalid: 0, archived: 0, durasi_ms: 0, error: "Google Drive Folder ID belum dikonfigurasi" };
  }

  let files: DriveFile[];
  try {
    files = await listSpreadsheetsInFolder(folderId);
  } catch (e) {
    const msg = (e as Error).message;
    await supabaseAdmin.from("sync_logs").insert({
      run_id: runId, status: "failed", durasi_ms: Date.now() - t0, pesan_error: msg, jumlah_sheet: 0, jumlah_data: 0,
    });
    await supabaseAdmin.from("sync_state").upsert({
      id: 1, last_run_at: new Date().toISOString(), last_run_status: "failed", last_run_id: runId, updated_at: new Date().toISOString(),
    });
    return { runId, status: "failed", totalSpreadsheets: 0, valid: 0, invalid: 0, archived: 0, durasi_ms: Date.now() - t0, error: msg };
  }

  // Upsert parent rows so children FK is satisfied
  if (files.length > 0) {
    await supabaseAdmin.from("spreadsheets").upsert(
      files.map((f) => ({
        id: f.id,
        name: f.name,
        parents: f.parents ?? null,
        created_time: f.createdTime ?? null,
        modified_time: f.modifiedTime ?? null,
        status: "pending",
        updated_at: new Date().toISOString(),
      })),
      { onConflict: "id", ignoreDuplicates: false },
    );
  }

  // Archive: yang tadinya di DB tapi tidak lagi muncul di Drive
  const idsNow = new Set(files.map((f) => f.id));
  const { data: existing } = await supabaseAdmin
    .from("spreadsheets")
    .select("id,status");
  let archived = 0;
  if (existing) {
    const toArchive = existing.filter((e) => !idsNow.has(e.id) && e.status !== "archived").map((e) => e.id);
    if (toArchive.length > 0) {
      await supabaseAdmin.from("spreadsheets").update({
        status: "archived",
        updated_at: new Date().toISOString(),
      }).in("id", toArchive);
      archived = toArchive.length;
    }
  }

  const results = await mapLimit(files, CONCURRENCY, (f) => syncOne(runId, f));
  const valid = results.filter((r) => r.status === "valid").length;
  const invalid = results.filter((r) => r.status === "invalid").length;
  const status: RunSummary["status"] = invalid === 0 ? "success" : valid === 0 ? "failed" : "partial";

  await supabaseAdmin.from("sync_logs").insert({
    run_id: runId,
    status,
    durasi_ms: Date.now() - t0,
    jumlah_sheet: files.length * REQUIRED_SHEETS.length,
    jumlah_data: results.reduce((a, r) => a + r.jumlah_data, 0),
    spreadsheet_name: `RUN (${files.length} spreadsheet)`,
  });
  await supabaseAdmin.from("sync_state").upsert({
    id: 1,
    last_run_at: new Date().toISOString(),
    last_run_status: status,
    last_run_id: runId,
    updated_at: new Date().toISOString(),
  });

  return {
    runId, status, totalSpreadsheets: files.length, valid, invalid, archived,
    durasi_ms: Date.now() - t0,
  };
}