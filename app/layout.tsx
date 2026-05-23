import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Context.cv | Plano de candidatura contextual",
  description:
    "Analise curriculo, LinkedIn, GitHub, portfolio e vaga-alvo para gerar um plano de candidatura contextual.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
