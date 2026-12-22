import type { Metadata } from "next";
import { today } from "@/server/clock";
import { getDb } from "@/server/db";
import { can } from "@/server/http";
import { listInspections } from "@/server/inspections";
import { requireUser } from "@/server/session";
import { InspectionsView } from "./inspections-view";

export const metadata: Metadata = { title: "Inspeções" };

export default async function InspectionsPage() {
  const user = await requireUser();
  return <InspectionsView inspections={listInspections(getDb())} today={today()} canWrite={can(user.role, "write")} />;
}
