import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "HeFRA Pulse ERP", template: "%s · HeFRA Pulse ERP" },
  description: "HeFRA Pulse ERP – the Health Facilities Regulatory Agency enterprise system for facility registration, inspection and licensing.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
