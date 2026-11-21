import type { Metadata } from "next";
import { Toaster } from "react-hot-toast";
import { APP_NAME } from "@matka-ziemia/shared";
import "./globals.css";

export const metadata: Metadata = {
  title: APP_NAME,
  description: "Projekt Hacknation 2026",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pl">
      <body className="antialiased">
        <Toaster />
        {children}
      </body>
    </html>
  );
}
