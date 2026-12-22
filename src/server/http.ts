import "server-only";
import type { NextRequest } from "next/server";
import { ZodError, type ZodType } from "zod";
import { SESSION_COOKIE, userFromToken, type Role, type User } from "./auth";
import { getDb, type Db } from "./db";
import { DomainError } from "./errors";

export type Access = "public" | "read" | "write" | "admin";

const ALLOWED: Record<Exclude<Access, "public">, Role[]> = {
  read: ["admin", "tecnico", "auditor"],
  write: ["admin", "tecnico"],
  admin: ["admin"],
};

export const can = (role: Role, access: Access) => access === "public" || ALLOWED[access].includes(role);

type Context<Body, Params> = { db: Db; user: User; body: Body; params: Params; request: NextRequest };

/**
 * Embrulha todo endpoint: confere origem, sessão e perfil, valida o corpo e traduz erros.
 * A rota só escreve a regra, e nenhuma consegue esquecer a autenticação.
 */
export function route<Body = undefined, Params extends Record<string, string> = Record<string, string>>(
  access: Access,
  schema: ZodType<Body> | null,
  handle: (context: Context<Body, Params>) => unknown,
) {
  return async (request: NextRequest, segment: { params: Promise<Params> }) => {
    try {
      assertSameOrigin(request);
      const db = getDb();
      const user = userFromToken(db, request.cookies.get(SESSION_COOKIE)?.value);
      if (access !== "public") {
        if (!user) throw new DomainError("Sua sessão terminou. Entre de novo.", 401);
        if (!can(user.role, access)) throw new DomainError("Seu perfil não permite esta ação.", 403);
      }
      const body = schema ? schema.parse(await request.json().catch(() => null)) : (undefined as Body);
      const result = await handle({ db, user: user as User, body, params: await segment.params, request });
      return result instanceof Response ? result : Response.json(result ?? { ok: true });
    } catch (error) {
      return failure(error);
    }
  };
}

/** Bloqueia envio de formulário a partir de outro site (CSRF), além do cookie SameSite=Strict. */
function assertSameOrigin(request: NextRequest) {
  if (request.method === "GET" || request.method === "HEAD") return;
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) {
    throw new DomainError("Origem não permitida.", 403);
  }
}

function failure(error: unknown) {
  if (error instanceof DomainError) {
    return Response.json({ error: error.message, field: error.field }, { status: error.status });
  }
  if (error instanceof ZodError) {
    const [issue] = error.issues;
    return Response.json({ error: issue.message, field: issue.path.join(".") || undefined }, { status: 400 });
  }
  console.error(error);
  return Response.json({ error: "Algo falhou no servidor. Tente de novo." }, { status: 500 });
}

export function idOf(params: { id: string }) {
  const id = Number(params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw new DomainError("Registro não encontrado.", 404);
  return id;
}
