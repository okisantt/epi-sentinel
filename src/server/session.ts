import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { SESSION_COOKIE, userFromToken } from "./auth";
import { getDb } from "./db";
import { can, type Access } from "./http";

export const currentUser = cache(async () => userFromToken(getDb(), (await cookies()).get(SESSION_COOKIE)?.value));

/** Usado por toda página interna: sem sessão, vai para o login. */
export async function requireUser(access: Access = "read") {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (!can(user.role, access)) redirect("/dashboard");
  return user;
}

export const sessionCookie = (expires: Date) => ({
  httpOnly: true,
  sameSite: "strict" as const,
  secure: process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "0",
  path: "/",
  expires,
});
