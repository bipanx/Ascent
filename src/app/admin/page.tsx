import type { Metadata } from "next";
import { AdminClient } from "@/components/admin/admin-client";

export const metadata: Metadata = { title: "Admin · Ascent" };

export default function AdminPage() {
  return <AdminClient />;
}
