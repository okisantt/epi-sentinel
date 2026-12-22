import { giveBack } from "@/server/deliveries";
import { idOf, route } from "@/server/http";
import { returnSchema } from "@/server/schemas";

export const POST = route<ReturnType<typeof returnSchema.parse>, { id: string }>("write", returnSchema, ({ db, user, body, params }) =>
  giveBack(db, user, idOf(params), body),
);
