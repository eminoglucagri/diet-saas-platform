import { createFileRoute } from "@tanstack/react-router";
import { Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/blog/yeni")({
  component: () => <Navigate to={"/admin/blog/$id" as string} params={{ id: "yeni" }} />,
});
