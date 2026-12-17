import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/admin/blogs/new")({
  loader: () => { throw redirect({ to: "/admin/blogs/$id", params: { id: "create" } }); },
  component: () => null,
});
