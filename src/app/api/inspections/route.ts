import { route } from "@/server/http";
import { createInspection } from "@/server/inspections";
import { inspectionSchema } from "@/server/schemas";

export const POST = route("write", inspectionSchema, ({ db, user, body }) => ({ id: createInspection(db, user, body) }));
