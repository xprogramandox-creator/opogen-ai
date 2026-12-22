import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { cookies, headers } from "next/headers";
import { getLocale, getMessages } from "next-intl/server";
import { geistMono, geistSans, newsreader } from "@/lib/fuentes";
import { generarMetadataRaiz } from "@/lib/metadata-raiz";
import RaizProveedores from "@/components/RaizProveedores";
import { obtenerUsuarioSesion } from "@/lib/auth-server";
import { crearSesionInicial } from "@/lib/sesion-inicial";
import InactivityGuard from "@/components/InactivityGuard";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import Sidebar from "@/components/Sidebar";
import { SidebarProvider } from "@/components/SidebarProvider";
import AnaliticaTracker from "@/components/AnaliticaTracker";
import BotonVolverInicioInvitado from "@/components/BotonVolverInicioInvitado";
import "../globals.css";

export async function generateMetadata(): Promise<Metadata> {
  return generarMetadataRaiz();
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "light dark",
};

export default async function SitioRootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const locale = await getLocale();
  const messages = await getMessages();
  const sesionInicial = crearSesionInicial(await obtenerUsuarioSesion());
  const cookieStore = await cookies();
  const cabeceras = await headers();
  const nonce = cabeceras.get("x-nonce") ?? undefined;
  const pathname = cabeceras.get("x-opogen-pathname") ?? "";
  const esRutaSinSidebarInvitado =
    /^\/(?:(?:es|en|fr|de|it|pt)\/)?(?:convocatorias|crear)(?:\/|$)/.test(
      pathname,
    );
  const mostrarSidebar = Boolean(sesionInicial) || !esRutaSinSidebarInvitado;
  const temaInicial =
    cookieStore.get("opoquiz-tema")?.value === "oscuro"
      ? "oscuro"
      : "claro";

  return (
    <html
      lang={locale}
      data-tema={temaInicial}
      className={`${geistSans.variable} ${geistMono.variable} ${newsreader.variable} h-full antialiased bg-transparent`}
      suppressHydrationWarning
    >
      <body className="relative min-h-full bg-[var(--fondo)] text-[var(--txt)]">
        <RaizProveedores
          locale={locale}
          messages={messages}
          temaInicial={temaInicial}
          nonce={nonce}
          sesionInicial={sesionInicial}
        >
          <SidebarProvider>
            <AnaliticaTracker />
            <InactivityGuard />
            <SiteHeader
              showBrand
              conSidebar={mostrarSidebar}
              temaInicial={temaInicial}
              locale={locale}
            />
            {mostrarSidebar ? <Sidebar /> : null}
            <div
              className={`flex min-h-[calc(100vh-72px)] flex-col ${
                mostrarSidebar ? "lg:pl-64" : ""
              }`}
            >
              {esRutaSinSidebarInvitado ? (
                <BotonVolverInicioInvitado locale={locale} />
              ) : null}
              <div className="flex-1">{children}</div>
              <SiteFooter locale={locale} />
            </div>
          </SidebarProvider>
        </RaizProveedores>
      </body>
    </html>
  );
}
