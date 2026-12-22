import { idOf, route } from "@/server/http";
import { resolveItem } from "@/server/inspections";
import { resolveSchema } from "@/server/schemas";

export const POST = route<ReturnType<typeof resolveSchema.parse>, { id: string }>("write", resolveSchema, ({ db, user, body, params }) =>
  resolveItem(db, user, idOf(params), body.correction),
);
