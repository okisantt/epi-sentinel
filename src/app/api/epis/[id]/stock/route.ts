import { adjustStock } from "@/server/epis";
import { idOf, route } from "@/server/http";
import { stockSchema } from "@/server/schemas";

export const POST = route<ReturnType<typeof stockSchema.parse>, { id: string }>("write", stockSchema, ({ db, user, body, params }) =>
  adjustStock(db, user, idOf(params), body.change, body.reason),
);
