import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { hasUsers } from "@/server/auth";
import { getDb } from "@/server/db";
import { DEMO_LOGIN, demoAvailable } from "@/server/demo";
import { currentUser } from "@/server/session";
import { LoginCard } from "./login-card";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage() {
  if (await currentUser()) redirect("/dashboard");
  const db = getDb();
  return <LoginCard firstUse={!hasUsers(db)} demo={demoAvailable(db) ? DEMO_LOGIN : null} />;
}
