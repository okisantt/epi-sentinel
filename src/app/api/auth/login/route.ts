import { cookies } from "next/headers";
import { login, SESSION_COOKIE } from "@/server/auth";
import { route } from "@/server/http";
import { loginSchema } from "@/server/schemas";
import { sessionCookie } from "@/server/session";

export const POST = route("public", loginSchema, async ({ db, body, request }) => {
  // O último endereço da lista é o que o proxy viu. Os anteriores vêm do cliente e podem ser inventados.
  const address = request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  const session = await login(db, body.email, body.password, address);
  (await cookies()).set(SESSION_COOKIE, session.token, sessionCookie(session.expires));
  return { user: session.user };
});
