import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/tmpcfg")({
  server: {
    handlers: {
      GET: async () => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const read = await supabaseAdmin.from("app_config").select("*");
        const write = await supabaseAdmin
          .from("app_config")
          .upsert({ key: "__tmp_probe", value: "x", updated_at: new Date().toISOString() }, { onConflict: "key" })
          .select();
        return Response.json({ read, write });
      },
    },
  },
});
