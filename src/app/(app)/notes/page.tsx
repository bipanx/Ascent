import type { Metadata } from "next";
import { NotesClient } from "@/components/notes/notes-client";

export const metadata: Metadata = { title: "Notes" };

export default function NotesPage() {
  return <NotesClient />;
}
