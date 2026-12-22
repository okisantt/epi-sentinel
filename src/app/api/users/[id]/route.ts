import { idOf, route } from "@/server/http";
import { userUpdateSchema } from "@/server/schemas";
import { updateUser } from "@/server/users";

export const PUT = route<ReturnType<typeof userUpdateSchema.parse>, { id: string }>("admin", userUpdateSchema, ({ db, user, body, params }) =>
  updateUser(db, user, idOf(params), body),
);
