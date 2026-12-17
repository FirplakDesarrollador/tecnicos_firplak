import type { Metadata, Viewport } from "next";
import { Montserrat } from "next/font/google";
import { RegistrarServiceWorker } from "./componentes/registrar-sw";
import "./globals.css";

const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Técnicos Firplak",
  description: "Aplicación para el equipo de instalación y servicio técnico de Firplak.",
  applicationName: "Técnicos Firplak",
  appleWebApp: {
    capable: true,
    title: "Técnicos",
    statusBarStyle: "default",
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
  themeColor: "#324354",
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-CO" className={`${montserrat.variable} h-full antialiased`}>
      <body className="flex min-h-dvh flex-col font-sans">
        {children}
        <RegistrarServiceWorker />
      </body>
    </html>
  );
}
