import { updateEmployee } from "@/server/employees";
import { idOf, route } from "@/server/http";
import { employeeUpdateSchema } from "@/server/schemas";

export const PUT = route<ReturnType<typeof employeeUpdateSchema.parse>, { id: string }>("write", employeeUpdateSchema, ({ db, user, body, params }) =>
  updateEmployee(db, user, idOf(params), body),
);
