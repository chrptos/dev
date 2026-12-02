import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GCP Todo",
  description: "Google Cloud (IAP / Cloud Run / Cloud SQL) 検証用の Todo アプリ",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
