import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/detail-kegiatan/$id")({
  beforeLoad: ({ params }) => {
    throw redirect({ to: "/kegiatan/$id", params: { id: params.id } });
  },
});
