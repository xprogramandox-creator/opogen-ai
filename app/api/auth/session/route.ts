import { NextResponse } from "next/server";
import {
  nombreCompletoUsuario,
  obtenerUsuarioSesion,
} from "@/lib/auth-server";
import { obtenerFechaCaducidadPremium } from "@/lib/suscripcion";
import { CLAVE_ADMIN } from "@/lib/planes";
import { obtenerIpCliente } from "@/lib/ip";
import {
  describirLimiteDiario,
  leerLimiteDiario,
} from "@/lib/limites-diarios";
import {
  describirLimiteInvitado,
  leerLimiteInvitado,
} from "@/lib/limites-invitado";

export async function GET(request: Request) {
  const usuario = await obtenerUsuarioSesion();

  if (usuario) {
    const fechaCaducidadPremium =
      usuario.rol === "premium"
        ? await obtenerFechaCaducidadPremium(usuario)
        : null;

    return NextResponse.json(
      {
        autenticado: true,
        nombre: usuario.nombre,
        nombreCompleto: nombreCompletoUsuario(usuario),
        correo: usuario.correo,
        telefono: usuario.telefono,
        esAdmin: usuario.clave === CLAVE_ADMIN,
        rol: usuario.rol,
        planContratado: usuario.planContratado ?? null,
        fechaCaducidadPremium,
        emailVerificado: usuario.emailVerificado === true,
        limiteTests:
          usuario.rol === "freemium"
            ? describirLimiteDiario(
                leerLimiteDiario("freemium", usuario.clave),
              )
            : null,
      },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      },
    );
  }

  const limite = await leerLimiteInvitado(request);
  const limiteTests = leerLimiteDiario(
    "invitado",
    obtenerIpCliente(request) || "desconocida",
  );

  return NextResponse.json(
    {
      autenticado: false,
      limiteInvitado: describirLimiteInvitado(limite),
      limiteTests: describirLimiteDiario(limiteTests),
    },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    },
  );
}
