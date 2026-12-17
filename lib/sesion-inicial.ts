import type { UsuarioRegistrado } from "@/lib/auth-server";
import type { SesionUsuario } from "@/components/SessionProvider";
import { CLAVE_ADMIN } from "@/lib/planes";
import { esFechaValida } from "@/lib/fechas";

export function crearSesionInicial(
  usuario: UsuarioRegistrado | null,
): SesionUsuario | null {
  if (!usuario) return null;

  return {
    nombre: usuario.nombre,
    nombreCompleto: usuario.nombreCompleto,
    correo: usuario.correo,
    telefono: usuario.telefono,
    rol: usuario.rol === "freemium" ? "freemium" : "premium",
    esAdmin: usuario.clave === CLAVE_ADMIN,
    planContratado: usuario.planContratado ?? null,
    fechaCaducidadPremium: esFechaValida(usuario.fechaCaducidad)
      ? usuario.fechaCaducidad
      : null,
    emailVerificado: usuario.emailVerificado === true,
  };
}
