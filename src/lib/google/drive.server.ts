import { getAccessToken } from "./jwt.server";

export interface DriveFile {
  id: string;
  name: string;
  createdTime?: string;
  modifiedTime?: string;
  parents?: string[];
}

const FIELDS = "nextPageToken,files(id,name,createdTime,modifiedTime,parents)";

export async function listSpreadsheetsInFolder(folderId: string): Promise<DriveFile[]> {
  const token = await getAccessToken();
  const q = `'${folderId}' in parents and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`;
  const out: DriveFile[] = [];
  let pageToken: string | undefined;

  for (let i = 0; i < 50; i++) {
    const params = new URLSearchParams({
      q,
      fields: FIELDS,
      pageSize: "100",
      orderBy: "modifiedTime desc",
      supportsAllDrives: "true",
      includeItemsFromAllDrives: "true",
    });
    if (pageToken) params.set("pageToken", pageToken);
    const url = `https://www.googleapis.com/drive/v3/files?${params}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Drive API gagal (${res.status}): ${text}`);
    }
    const json = (await res.json()) as { files?: DriveFile[]; nextPageToken?: string };
    if (json.files) out.push(...json.files);
    if (!json.nextPageToken) break;
    pageToken = json.nextPageToken;
  }
  return out;
}

export async function probeDrive(folderId: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const token = await getAccessToken();
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${folderId}?fields=id,name,mimeType&supportsAllDrives=true`,
      { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15000) },
    );
    if (!res.ok) return { ok: false, error: `${res.status} ${await res.text()}` };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}