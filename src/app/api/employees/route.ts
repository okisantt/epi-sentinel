import { createEmployee } from "@/server/employees";
import { route } from "@/server/http";
import { employeeCreateSchema } from "@/server/schemas";

export const POST = route("write", employeeCreateSchema, ({ db, user, body }) => createEmployee(db, user, body));
