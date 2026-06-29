
# Fase 2 — Integrasi Google Drive + Google Sheets (Service Account)

Tujuan: pipeline `Drive Folder → Drive API → Sheets API → Parser → DB (cache) → Dashboard` berjalan stabil. UI Fase 1 tidak diubah kecuali untuk menampilkan data sinkron.

## 1. Lovable Cloud + Secrets

- Aktifkan Lovable Cloud (PostgreSQL + server runtime).
- Tambahkan 5 secret via `add_secret`:
  - `GOOGLE_PROJECT_ID`
  - `GOOGLE_CLIENT_EMAIL`
  - `GOOGLE_PRIVATE_KEY` (PEM, newline `\n` di-escape)
  - `GOOGLE_DRIVE_FOLDER_ID`
  - `SYNC_TRIGGER_SECRET` (auto-generate)

## 2. Skema database (migration)

Tabel cache + grant + RLS (read publik via `anon`, write hanya `service_role`):

```text
spreadsheets        — id (drive file id PK), name, parents, created_time,
                      modified_time, status (valid|invalid|archived),
                      last_error, last_synced_at
kegiatan            — spreadsheet_id FK, nama, tahun, tanggal_mulai,
                      deadline, penanggung_jawab, status, target,
                      last_update, keterangan
progress_wilayah    — spreadsheet_id FK, nama_wilayah, target, realisasi,
                      persentase, status, last_update, keterangan
progress_petugas    — spreadsheet_id FK, nama_petugas, wilayah_tugas,
                      target, realisasi, persentase, status,
                      tanggal_update, no_hp, keterangan
sync_logs           — id, spreadsheet_id NULL (NULL = run-level),
                      run_id, status, durasi_ms, waktu, pesan_error,
                      jumlah_sheet, jumlah_data
sync_state          — singleton row: last_run_at, last_run_status,
                      auto_interval_minutes
```

Snapshot strategy: per spreadsheet, hapus baris detail lama lalu insert baru dalam satu transaksi → idempotent.

## 3. Modul Google (server-only, `src/lib/google/*.server.ts`)

- `jwt.server.ts` — buat JWT RS256 dari Service Account, tukar ke access token via `https://oauth2.googleapis.com/token`, cache di memori sampai `exp - 60s`. Pakai `crypto.subtle` (Worker-compatible), bukan `node:crypto` native.
- `drive.server.ts` — `listSpreadsheetsInFolder(folderId)` dengan paginasi `q='<folder>' in parents and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`, fields `id,name,createdTime,modifiedTime,parents`.
- `sheets.server.ts` — `batchGet(spreadsheetId, ['INFORMASI_KEGIATAN','PROGRESS_WILAYAH','PROGRESS_PETUGAS'])`.
- `parser.server.ts` — alias header (case/spaces-insensitive) untuk Nama Kegiatan / Target / Realisasi / Tanggal Update dst. Tidak throw saat kolom hilang — kembalikan `null` field.
- `sync.server.ts` — orkestrator: list → `Promise.all` map (concurrency cap 8) → validasi 3 sheet → parse → upsert → log per spreadsheet. Error per spreadsheet tidak menghentikan run.

## 4. Server functions (`src/lib/sync.functions.ts`)

- `runSync()` — admin only (`requireSupabaseAuth` + role admin), menjalankan orkestrator, kembalikan ringkasan run.
- `getDiagnostics()` — admin only, status SA / token / Drive / Sheets, jumlah spreadsheet valid/invalid, daftar status per file, sync terakhir.
- `getDashboardData()` — publik, KPI + daftar kegiatan dari DB.
- `getKegiatanDetail(id)` — publik, gabungan kegiatan + wilayah + petugas + riwayat sync.

## 5. Server route publik (`src/routes/api/public/sync.ts`)

`POST` dengan header `x-sync-secret` dicek timing-safe vs `SYNC_TRIGGER_SECRET` → panggil orkestrator. Untuk auto-sync, panggil endpoint ini dari client interval (kalau halaman dibuka admin) + dokumentasikan cron eksternal.

## 6. Halaman `/diagnostik` (admin)

Card status: Service Account, Access Token, Drive API, Sheets API, Folder ID, jumlah spreadsheet (total/valid/invalid), sync terakhir. Tabel spreadsheet (nama, status, jumlah data, error). Tombol "Sinkronkan Sekarang" + "Refresh".

## 7. Dashboard & Kegiatan — tukar dummy → DB

- `KPI`: total, berjalan, selesai, terlambat, jumlah petugas (distinct), jumlah wilayah (distinct), sync terakhir.
- Daftar kegiatan: card horizontal yang sudah ada, data dari `getDashboardData`. Empty state jika belum ada sync.
- `/detail-kegiatan/:id`: info kegiatan + tabel petugas + progress wilayah + chart + riwayat sync.
- Global search & filter (tahun/status/PJ/petugas/wilayah/kegiatan) + sort (terbaru/deadline/nama/progress) di halaman `/kegiatan`.

## 8. Komponen UI baru (mengikuti style Fase 1)

- `DiagnosticCard`, `SpreadsheetStatusRow`, `SyncLogTable` — reuse token warna (`bg-card`, `border-border`, `text-success/destructive`).
- Tombol sinkron di Navbar (admin) memanggil `runSync` + toast hasil.

## 9. Performa & error handling

- Concurrency cap (mis. 8) untuk batchGet.
- `AbortController` dengan timeout 20s per request HTTP.
- Semua error per spreadsheet ter-catch dan masuk `sync_logs` + status `INVALID`/`last_error`.
- Dashboard query pakai index pada `kegiatan(status)`, `progress_petugas(spreadsheet_id)`.

## 10. Verifikasi

1. `tsgo` clean.
2. `/diagnostik` render tanpa crash bahkan tanpa data.
3. Panggil `runSync` via UI → row muncul di tabel cache → dashboard tampil.
4. Test webhook: `curl -H "x-sync-secret: ..." POST /api/public/sync` → 200.

## Catatan teknis untuk user
- Service Account harus di-share (Viewer) ke folder Drive `GOOGLE_DRIVE_FOLDER_ID`.
- Enable Drive API + Sheets API di Google Cloud Console.
- `GOOGLE_PRIVATE_KEY` ditempel apa adanya (form akan menyimpan multiline); kode akan menormalkan `\n`.

Setelah plan disetujui saya akan: enable Cloud → minta 4 secret manual + generate `SYNC_TRIGGER_SECRET` → migration → implementasi modul Google → server fns → halaman diagnostik → tukar dashboard ke data DB.
