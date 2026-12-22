import type { Metadata } from "next";
import { getDb } from "@/server/db";
import { requireUser } from "@/server/session";
import { listUsers } from "@/server/users";
import { UsersView } from "./users-view";

export const metadata: Metadata = { title: "Acessos" };

export default async function UsersPage() {
  const user = await requireUser("admin");
  return <UsersView users={listUsers(getDb())} me={user.id} />;
}
