import { cookies } from "next/headers";
import { logout, SESSION_COOKIE } from "@/server/auth";
import { route } from "@/server/http";

export const POST = route("public", null, async ({ db }) => {
  const jar = await cookies();
  logout(db, jar.get(SESSION_COOKIE)?.value);
  jar.delete(SESSION_COOKIE);
});
