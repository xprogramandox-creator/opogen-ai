import type { ReactNode } from "react";
import type { SesionUsuario } from "@/components/SessionProvider";
import { NextIntlClientProvider } from "next-intl";
import { AuthModalProvider } from "@/components/AuthModalProvider";
import { NotificationProvider } from "@/components/NotificationProvider";
import { SessionProvider } from "@/components/SessionProvider";
import { ThemeProvider } from "@/components/ThemeProvider";
import RegistrarUsoZona from "@/components/RegistrarUsoZona";
import SincronizarTemaCookie from "@/components/SincronizarTemaCookie";

type Mensajes = Parameters<typeof NextIntlClientProvider>[0]["messages"];

type Props = {
  locale: string;
  messages: Mensajes;
  temaInicial: "claro" | "oscuro";
  nonce?: string;
  sincronizarTema?: boolean;
  /** Evita las lecturas de configuración por petición en la landing estática. */
  estatico?: boolean;
  sesionInicial?: SesionUsuario | null;
  children: ReactNode;
};

export default function RaizProveedores({
  locale,
  messages,
  temaInicial,
  nonce,
  sincronizarTema = true,
  estatico = false,
  sesionInicial,
  children,
}: Props) {
  const intlEstatico = estatico
    ? {
        formats: {},
        timeZone: "Europe/Madrid",
        now: new Date(0),
      }
    : {};

  return (
    <NextIntlClientProvider locale={locale} messages={messages} {...intlEstatico}>
      <ThemeProvider
        attribute="data-tema"
        defaultTheme={temaInicial}
        enableSystem={false}
        nonce={nonce}
      >
        {sincronizarTema ? <SincronizarTemaCookie /> : null}
        <RegistrarUsoZona />
        <div className="relative z-10">
          <NotificationProvider>
            <SessionProvider sesionInicial={sesionInicial}>
              <AuthModalProvider>{children}</AuthModalProvider>
            </SessionProvider>
          </NotificationProvider>
        </div>
      </ThemeProvider>
    </NextIntlClientProvider>
  );
}
