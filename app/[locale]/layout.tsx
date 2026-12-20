import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { alternativasIdioma } from "@/lib/seo";
import { geistMono, geistSans, newsreader } from "@/lib/fuentes";
import { mensajesPorLocale } from "@/lib/mensajes";
import RaizProveedores from "@/components/RaizProveedores";
import InactivityGuard from "@/components/InactivityGuard";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import Sidebar from "@/components/Sidebar";
import { SidebarProvider } from "@/components/SidebarProvider";
import AnaliticaTracker from "@/components/AnaliticaTracker";
import "./landing.css";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;

  return {
    metadataBase: new URL("https://opogenai.com"),
    icons: {
      icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
      shortcut: "/favicon.ico",
    },
    title: "OpoGen AI | Convierte tus apuntes en exámenes",
    description:
      "Sube tus apuntes y genera exámenes tipo test personalizados con inteligencia artificial. Ideal para oposiciones, bachillerato, universidad y secundaria.",
    alternates: {
      canonical: `https://opogenai.com/${locale}`,
      languages: alternativasIdioma("/"),
    },
  };
}

export const ensureStatic = "navigation";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "light dark",
};

export default async function LandingRootLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (
    !routing.locales.includes(
      locale as (typeof routing.locales)[number],
    )
  ) {
    notFound();
  }

  const messages = mensajesPorLocale[locale as keyof typeof mensajesPorLocale];

  return (
    <html
      lang={locale}
      data-tema="claro"
      className={`${geistSans.variable} ${geistMono.variable} ${newsreader.variable} h-full antialiased bg-transparent`}
      suppressHydrationWarning
    >
      <body className="relative min-h-full bg-[var(--fondo)] text-[var(--txt)]">
        <RaizProveedores
          locale={locale}
          messages={messages}
          temaInicial="claro"
          sincronizarTema={false}
          estatico
        >
          <SidebarProvider>
            <AnaliticaTracker />
            <InactivityGuard />
            <SiteHeader showBrand conSidebar temaInicial="claro" />
            <Sidebar />
            <div className="flex min-h-[calc(100vh-72px)] flex-col lg:pl-64">
              <div className="flex-1">{children}</div>
              <SiteFooter locale={locale} />
            </div>
          </SidebarProvider>
        </RaizProveedores>
      </body>
    </html>
  );
}
