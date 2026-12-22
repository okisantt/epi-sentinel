import "@fontsource-variable/inter";
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "EPI Sentinel", template: "%s · EPI Sentinel" },
  description: "Gestão de EPIs com controle de CA, entregas, inspeções e trilha de auditoria verificável.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
