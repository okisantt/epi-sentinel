import { demoEnabled, seedDemo } from "@/server/demo";
import { notFound } from "@/server/errors";
import { route } from "@/server/http";

export const POST = route("public", null, async ({ db }) => {
  if (!demoEnabled()) throw notFound("Recurso");
  await seedDemo(db);
});
