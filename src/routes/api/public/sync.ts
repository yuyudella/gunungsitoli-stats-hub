import { createFileRoute } from "@tanstack/react-router";

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export const Route = createFileRoute("/api/public/sync")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env.SYNC_TRIGGER_SECRET;
        if (!secret) {
          return new Response("SYNC_TRIGGER_SECRET belum diset", { status: 500 });
        }
        const given = request.headers.get("x-sync-secret") ?? "";
        if (!timingSafeEqual(given, secret)) {
          return new Response("Unauthorized", { status: 401 });
        }
        const { runFullSync } = await import("@/lib/google/sync.server");
        const summary = await runFullSync();
        return Response.json(summary);
      },
    },
  },
});