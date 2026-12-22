import { createUser } from "@/server/auth";
import { route } from "@/server/http";
import { userCreateSchema } from "@/server/schemas";

export const POST = route("admin", userCreateSchema, async ({ db, user, body }) => ({ id: await createUser(db, user, body) }));
