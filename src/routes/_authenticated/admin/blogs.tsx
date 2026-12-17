import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/admin/blogs")({
  head: () => ({
    meta: [
      { title: "Blogs | Admin | Master Barber NYC" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: () => <Outlet />,
});
