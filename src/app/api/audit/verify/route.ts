import { verifyAudit } from "@/server/audit";
import { route } from "@/server/http";

export const GET = route("read", null, ({ db }) => verifyAudit(db));
