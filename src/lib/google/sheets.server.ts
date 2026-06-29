import { getAccessToken } from "./jwt.server";

export type SheetGrid = string[][];

export interface BatchGetResult {
  ranges: Record<string, SheetGrid | null>;
}

export async function batchGet(spreadsheetId: string, sheetNames: string[]): Promise<BatchGetResult> {
  const token = await getAccessToken();
  const params = new URLSearchParams({ majorDimension: "ROWS", valueRenderOption: "FORMATTED_VALUE" });
  for (const n of sheetNames) params.append("ranges", n);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchGet?${params}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Sheets API gagal (${res.status}): ${text}`);
  }
  const json = (await res.json()) as { valueRanges?: Array<{ range: string; values?: SheetGrid }> };
  const out: Record<string, SheetGrid | null> = {};
  for (const name of sheetNames) out[name] = null;
  if (json.valueRanges) {
    for (let i = 0; i < json.valueRanges.length; i++) {
      const r = json.valueRanges[i];
      const name = sheetNames[i];
      out[name] = r.values ?? [];
    }
  }
  return { ranges: out };
}

export async function probeSheets(): Promise<{ ok: boolean; error?: string }> {
  try {
    await getAccessToken();
    // Lightweight: ping discovery doc endpoint
    const res = await fetch("https://sheets.googleapis.com/$discovery/rest?version=v4", {
      signal: AbortSignal.timeout(10000),
    });
    return res.ok ? { ok: true } : { ok: false, error: `${res.status}` };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function getSheetTitles(spreadsheetId: string): Promise<string[]> {
  const token = await getAccessToken();
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties.title`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Sheets API gagal (${res.status}): ${text}`);
  }
  const json = (await res.json()) as { sheets?: Array<{ properties?: { title?: string } }> };
  return (json.sheets ?? []).map((s) => s.properties?.title ?? "").filter(Boolean);
}