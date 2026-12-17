import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { RegistrarServiceWorker } from "./componentes/registrar-sw";
import "./globals.css";

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
});

export const metadata: Metadata = {
  title: "Técnicos Firplak",
  description: "Aplicación para el equipo de instalación y servicio técnico de Firplak.",
  applicationName: "Técnicos Firplak",
  appleWebApp: {
    capable: true,
    title: "Técnicos",
    statusBarStyle: "black-translucent",
  },
  icons: {
    apple: "/icons/apple-touch-icon.png",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0E5A6B" },
    { media: "(prefers-color-scheme: dark)", color: "#0B3F4B" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-CO" className={`${archivo.variable} h-full antialiased`}>
      <body className="flex min-h-dvh flex-col font-sans">
        {children}
        <RegistrarServiceWorker />
      </body>
    </html>
  );
}
