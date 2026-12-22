import { createEpi } from "@/server/epis";
import { route } from "@/server/http";
import { epiCreateSchema } from "@/server/schemas";

export const POST = route("write", epiCreateSchema, ({ db, user, body }) => createEpi(db, user, body));
