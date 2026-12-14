import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { PWAInstaller } from "@/components/PWAInstaller";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "PassoLargo - Assessoria de Corrida",
  description: "Plataforma e PWA para prescrição de planilhas e acompanhamento de corrida",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "PassoLargo",
    startupImage: "/splash/pacerun-splash-9x16.png",
  },
  icons: {
    icon: "/icons/elf-192.png",
    apple: "/icons/elf-192.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#064E3B",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#F6FAF8] text-[#142620] font-sans selection:bg-[#059669] selection:text-white">
        <div className="flex-1 flex flex-col">
          {children}
        </div>
        <PWAInstaller />
      </body>
    </html>
  );
}
