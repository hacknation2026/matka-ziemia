import type { Metadata, Viewport } from "next";
import { Baloo_2, Inter } from "next/font/google";
import { Toaster } from "react-hot-toast";
import { APP_NAME } from "@matka-ziemia/shared";
import { ServiceWorkerRegister } from "@/features/pwa";
import "./globals.css";

const inter = Inter({
  subsets: ["latin", "latin-ext"],
  variable: "--font-inter",
});

// Tylko do dużego nagłówka na ekranie logowania.
const baloo = Baloo_2({
  subsets: ["latin", "latin-ext"],
  weight: ["700", "800"],
  variable: "--font-baloo",
});

export const metadata: Metadata = {
  title: APP_NAME,
  description: "Projekt Hacknation 2026",
  applicationName: APP_NAME,
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "default" },
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#1f9d50",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pl" className={`${inter.variable} ${baloo.variable}`}>
      <body className="bg-white font-sans text-soil antialiased">
        <Toaster
          toastOptions={{
            // ciemna pigułka jak toast w aplikacji mobilnej
            style: {
              borderRadius: "999px",
              background: "#16201a",
              color: "#fff",
              fontSize: "13px",
              fontWeight: 600,
              padding: "9px 14px",
            },
            success: { iconTheme: { primary: "#1f9d50", secondary: "#fff" } },
          }}
        />
        <ServiceWorkerRegister />
        {children}
      </body>
    </html>
  );
}
