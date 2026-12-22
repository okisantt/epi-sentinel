import type { Metadata } from "next";
import { getDb } from "@/server/db";
import { listEmployees } from "@/server/employees";
import { can } from "@/server/http";
import { requireUser } from "@/server/session";
import { EmployeesView } from "./employees-view";

export const metadata: Metadata = { title: "Colaboradores" };

export default async function EmployeesPage() {
  const user = await requireUser();
  return <EmployeesView employees={listEmployees(getDb())} canWrite={can(user.role, "write")} />;
}
