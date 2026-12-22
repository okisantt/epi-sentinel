import { notFound } from "@/server/errors";
import { route } from "@/server/http";
import { buildReport, REPORTS, type ReportName } from "@/server/reports";

export const GET = route<undefined, { name: string }>("read", null, ({ db, user, params }) => {
  if (!REPORTS.includes(params.name as ReportName)) throw notFound("Relatório");
  const { csv, filename } = buildReport(db, user, params.name as ReportName);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
});
