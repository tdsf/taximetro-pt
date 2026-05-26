import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Taxímetro PT — calcula o preço da tua viagem de táxi",
  description:
    "Estimativa do preço de uma viagem de táxi em Portugal com base no tarifário oficial e no trânsito atual.",
  manifest: "/manifest.json",
  applicationName: "Taxímetro PT",
  appleWebApp: { capable: true, title: "Taxímetro PT", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#facc15",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-PT">
      <body>{children}</body>
    </html>
  );
}
