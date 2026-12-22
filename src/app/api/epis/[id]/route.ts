import { updateEpi } from "@/server/epis";
import { idOf, route } from "@/server/http";
import { epiUpdateSchema } from "@/server/schemas";

export const PUT = route<ReturnType<typeof epiUpdateSchema.parse>, { id: string }>("write", epiUpdateSchema, ({ db, user, body, params }) =>
  updateEpi(db, user, idOf(params), body),
);
