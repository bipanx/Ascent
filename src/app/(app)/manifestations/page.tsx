import type { Metadata } from "next";
import { ManifestationsClient } from "@/components/manifestations/manifestations-client";

export const metadata: Metadata = { title: "Manifestations" };

export default function ManifestationsPage() {
  return <ManifestationsClient />;
}
