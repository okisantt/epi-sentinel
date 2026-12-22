import { deliver } from "@/server/deliveries";
import { route } from "@/server/http";
import { deliverySchema } from "@/server/schemas";

export const POST = route("write", deliverySchema, ({ db, user, body }) => deliver(db, user, body));
