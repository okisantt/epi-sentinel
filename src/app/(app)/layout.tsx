import { Shell } from "@/components/shell";
import { requireUser } from "@/server/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { name, role } = await requireUser();
  return <Shell user={{ name, role }}>{children}</Shell>;
}
