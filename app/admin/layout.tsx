import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { cookies, headers } from "next/headers";
import { getLocale, getMessages } from "next-intl/server";
import { notFound } from "next/navigation";
import { obtenerUsuarioSesion } from "@/lib/auth-server";
import { CLAVE_ADMIN } from "@/lib/planes";
import SiteHeader from "@/components/SiteHeader";
import { geistMono, geistSans, newsreader } from "@/lib/fuentes";
import { generarMetadataRaiz } from "@/lib/metadata-raiz";
import RaizProveedores from "@/components/RaizProveedores";
import { crearSesionInicial } from "@/lib/sesion-inicial";
import "../globals.css";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  return generarMetadataRaiz();
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "light dark",
};

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const usuario = await obtenerUsuarioSesion();

  if (!usuario || usuario.clave !== CLAVE_ADMIN) {
    notFound();
  }

  const locale = await getLocale();
  const messages = await getMessages();
  const sesionInicial = crearSesionInicial(usuario);
  const cookieStore = await cookies();
  const nonce = (await headers()).get("x-nonce") ?? undefined;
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
          <SiteHeader showBrand temaInicial={temaInicial} locale={locale} />
          {children}
        </RaizProveedores>
      </body>
    </html>
  );
}
