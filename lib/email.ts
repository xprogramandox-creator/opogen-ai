type ResultadoEnvio = {
  enviado: boolean;
  motivo?: string;
};

/**
 * Remitente obligatorio para verificación, recuperación y contacto.
 * Debe configurarse en EMAIL_FROM con un dominio verificado en Resend.
 */
function obtenerRemitente(): string | null {
  const remitente = process.env.EMAIL_FROM?.trim();

  if (!remitente) {
    console.error(
      "[email] Falta EMAIL_FROM. Configura un remitente verificado en Resend.",
    );
    return null;
  }

  return remitente;
}

function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function obtenerUrlBaseEnlace(enlace: string): string {
  try {
    return new URL(enlace).origin;
  } catch {
    return "(URL no válida)";
  }
}

/**
 * Envía el enlace de restablecimiento con Resend (API HTTP, sin dependencias).
 *
 * Variables necesarias:
 * - RESEND_API_KEY
 * - EMAIL_FROM (obligatoria; remitente verificado)
 */
export async function enviarCorreoRestablecimiento(
  destino: string,
  enlace: string,
): Promise<ResultadoEnvio> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const remitente = obtenerRemitente();

  if (!apiKey) {
    return { enviado: false, motivo: "RESEND_API_KEY no configurada" };
  }

  if (!remitente) {
    return { enviado: false, motivo: "EMAIL_FROM no configurada" };
  }

  const enlaceSeguro = escaparHtml(enlace);

  console.log("[email] Enviando restablecimiento", {
    from: remitente,
    to: [destino],
    subject: "Restablece tu contraseña de OpoGen AI",
    urlBase: obtenerUrlBaseEnlace(enlace),
  });

  try {
    const respuesta = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: remitente,
        to: [destino],
        subject: "Restablece tu contraseña de OpoGen AI",
        text: `Recibimos una solicitud para restablecer tu contraseña.\n\nAbre este enlace (caduca en 30 minutos):\n${enlace}\n\nSi no has sido tú, ignora este correo.`,
        html: `<p>Recibimos una solicitud para restablecer tu contraseña de <strong>OpoGen AI</strong>.</p>
<p><a href="${enlaceSeguro}">Restablecer mi contraseña</a></p>
<p>El enlace caduca en 30 minutos. Si no has sido tú, ignora este correo.</p>`,
      }),
    });

    if (!respuesta.ok) {
      const errorData = await respuesta.json();
      console.error("ERROR DE RESEND (Restablecimiento):", errorData);
      return {
        enviado: false,
        motivo: `Resend respondió con ${respuesta.status}`,
      };
    }

    return { enviado: true };
  } catch (error) {
    console.error("ERROR DE CONEXIÓN (Restablecimiento):", error);
    return { enviado: false, motivo: "No se pudo conectar con Resend" };
  }
}

export async function enviarCorreoVerificacion(
  destino: string,
  enlace: string,
): Promise<ResultadoEnvio> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const remitente = obtenerRemitente();

  if (!apiKey) {
    return { enviado: false, motivo: "RESEND_API_KEY no configurada" };
  }

  if (!remitente) {
    return { enviado: false, motivo: "EMAIL_FROM no configurada" };
  }

  const enlaceSeguro = escaparHtml(enlace);

  console.log("[email] Enviando verificación de cuenta", {
    from: remitente,
    to: [destino],
    subject: "Verifica tu cuenta en OpoGen AI",
    urlBase: obtenerUrlBaseEnlace(enlace),
    enlaceFinal: enlace,
  });

  try {
    const respuesta = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: remitente,
        to: [destino],
        subject: "Verifica tu cuenta en OpoGen AI",
        text: `Gracias por registrarte en OpoGen AI.\n\nPara verificar tu cuenta, abre este enlace:\n${enlace}\n\nSi no has sido tú, ignora este correo.`,
        html: `<p>Gracias por registrarte en <strong>OpoGen AI</strong>.</p>
<p>Para activar tu cuenta, haz clic en el siguiente enlace:</p>
<p><a href="${enlaceSeguro}">Verificar mi cuenta</a></p>
<p>Si no has sido tú, ignora este correo.</p>`,
      }),
    });

    if (!respuesta.ok) {
      const errorData = await respuesta.json();
      console.error("ERROR DE RESEND (Verificación):", errorData);
      return {
        enviado: false,
        motivo: `Resend respondió con ${respuesta.status}`,
      };
    }

    return { enviado: true };
  } catch (error) {
    console.error("ERROR DE CONEXIÓN (Verificación):", error);
    return { enviado: false, motivo: "No se pudo conectar con Resend" };
  }
}

export async function enviarCorreoContacto(datos: {
  nombre: string;
  correo: string;
  asunto: string;
  mensaje: string;
}): Promise<ResultadoEnvio> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const remitente = obtenerRemitente();

  if (!apiKey) {
    return { enviado: false, motivo: "RESEND_API_KEY no configurada" };
  }

  if (!remitente) {
    return { enviado: false, motivo: "EMAIL_FROM no configurada" };
  }

  const nombreSeguro = escaparHtml(datos.nombre);
  const correoSeguro = escaparHtml(datos.correo);
  const asuntoSeguro = escaparHtml(datos.asunto);
  const mensajeSeguro = escaparHtml(datos.mensaje);
  const destinatario = "soporte@opogenai.com";

  console.log("[email] Enviando mensaje de contacto", {
    from: remitente,
    to: [destinatario],
    replyTo: datos.correo,
    subject: `[Contacto OpoGen] ${datos.asunto}`,
  });

  try {
    const respuesta = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: remitente,
        to: [destinatario],
        reply_to: datos.correo,
        subject: `[Contacto OpoGen] ${datos.asunto}`,
        text: `Nuevo mensaje de contacto de OpoGen AI.\n\nNombre: ${datos.nombre}\nCorreo: ${datos.correo}\nAsunto: ${datos.asunto}\n\nMensaje:\n${datos.mensaje}`,
        html: `<h2>Nuevo mensaje de contacto</h2>
<p><strong>Nombre:</strong> ${nombreSeguro}</p>
<p><strong>Correo:</strong> ${correoSeguro}</p>
<p><strong>Asunto:</strong> ${asuntoSeguro}</p>
<hr />
<p style="white-space: pre-wrap;">${mensajeSeguro}</p>`,
      }),
    });

    if (!respuesta.ok) {
      const errorData = await respuesta.json();
      console.error("ERROR DE RESEND (Contacto):", errorData);
      return {
        enviado: false,
        motivo: `Resend respondió con ${respuesta.status}`,
      };
    }

    return { enviado: true };
  } catch (error) {
    console.error("ERROR DE CONEXIÓN (Contacto):", error);
    return { enviado: false, motivo: "No se pudo conectar con Resend" };
  }
}
/* =========================================================
   Emails de pausa de suscripción
   ========================================================= */

function formatearFechaPausaEmail(fecha: string): string {
  const instante = new Date(fecha);
  if (Number.isNaN(instante.getTime())) return fecha;
  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Madrid",
  }).format(instante);
}

async function enviarCorreoPausaResend(datos: {
  destino: string;
  asunto: string;
  texto: string;
  html: string;
}): Promise<ResultadoEnvio> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const remitente = obtenerRemitente();
  if (!apiKey) return { enviado: false, motivo: "RESEND_API_KEY no configurada" };
  if (!remitente) return { enviado: false, motivo: "EMAIL_FROM no configurada" };

  try {
    const respuesta = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: remitente,
        to: [datos.destino],
        subject: datos.asunto,
        text: datos.texto,
        html: datos.html,
      }),
    });
    if (!respuesta.ok) {
      console.error("ERROR DE RESEND (Pausa):", await respuesta.json().catch(() => null));
      return { enviado: false, motivo: `Resend respondió con ${respuesta.status}` };
    }
    return { enviado: true };
  } catch (error) {
    console.error("ERROR DE CONEXIÓN (Pausa):", error);
    return { enviado: false, motivo: "No se pudo conectar con Resend" };
  }
}

export async function enviarCorreoConfirmacionPausa(
  destino: string,
  datos: {
    nombre: string;
    inicio: string;
    fin: string;
    dias: number;
    fechaCaducidad: string;
  },
): Promise<ResultadoEnvio> {
  const nombre = escaparHtml(datos.nombre);
  const inicio = formatearFechaPausaEmail(datos.inicio);
  const fin = formatearFechaPausaEmail(datos.fin);
  const caducidad = formatearFechaPausaEmail(datos.fechaCaducidad);
  return enviarCorreoPausaResend({
    destino,
    asunto: "Tu suscripción de OpoGen AI está en pausa",
    texto: `Hola ${datos.nombre}:\n\nTu suscripción estará en pausa del ${inicio} al ${fin} (${datos.dias} días).\n\nPodrás reactivarla antes de tiempo desde “Mi suscripción”. Si no lo haces, se reactivará automáticamente el ${fin}.\n\nNueva fecha de caducidad: ${caducidad}.\n\nEl equipo de OpoGen AI`,
    html: `<p>Hola <strong>${nombre}</strong>:</p>
<p>Tu suscripción estará en pausa del <strong>${inicio}</strong> al <strong>${fin}</strong> (<strong>${datos.dias} días</strong>).</p>
<p>Puedes reactivarla antes de tiempo desde <strong>Mi suscripción</strong>. Si no lo haces, se reactivará automáticamente el <strong>${fin}</strong>.</p>
<p>Nueva fecha de caducidad: <strong>${caducidad}</strong>.</p>
<p>El equipo de OpoGen AI</p>`,
  });
}

export async function enviarCorreoAvisoReactivacionPausa(
  destino: string,
  datos: { nombre: string; fechaReactivacion: string },
): Promise<ResultadoEnvio> {
  const nombre = escaparHtml(datos.nombre);
  const fecha = formatearFechaPausaEmail(datos.fechaReactivacion);
  return enviarCorreoPausaResend({
    destino,
    asunto: `Tu suscripción de OpoGen AI se reactiva el ${fecha}`,
    texto: `Hola ${datos.nombre}:\n\nTe avisamos de que tu suscripción se reactivará automáticamente el ${fecha}.\n\nSi quieres reactivarla antes, entra en “Mi suscripción”.\n\nEl equipo de OpoGen AI`,
    html: `<p>Hola <strong>${nombre}</strong>:</p>
<p>Te avisamos de que tu suscripción se reactivará automáticamente el <strong>${fecha}</strong>.</p>
<p>Si quieres reactivarla antes, entra en <strong>Mi suscripción</strong>.</p>
<p>El equipo de OpoGen AI</p>`,
  });
}

export async function enviarCorreoDesbloqueoPausa(
  destino: string,
  datos: { nombre: string; diasReales: number; fechaCaducidad: string },
): Promise<ResultadoEnvio> {
  const nombre = escaparHtml(datos.nombre);
  const caducidad = formatearFechaPausaEmail(datos.fechaCaducidad);
  return enviarCorreoPausaResend({
    destino,
    asunto: "Tu suscripción de OpoGen AI se ha reactivado",
    texto: `Hola ${datos.nombre}:\n\nHas reactivado anticipadamente tu suscripción. La pausa ha quedado consumida y se han sumado ${datos.diasReales} días reales.\n\nNueva fecha de caducidad: ${caducidad}.\n\nEl equipo de OpoGen AI`,
    html: `<p>Hola <strong>${nombre}</strong>:</p>
<p>Has reactivado anticipadamente tu suscripción. La pausa ha quedado consumida y se han sumado <strong>${datos.diasReales} días reales</strong>.</p>
<p>Nueva fecha de caducidad: <strong>${caducidad}</strong>.</p>
<p>El equipo de OpoGen AI</p>`,
  });
}

export async function enviarCorreoReactivacionAutomaticaPausa(
  destino: string,
  datos: { nombre: string; fechaReactivacion: string },
): Promise<ResultadoEnvio> {
  const nombre = escaparHtml(datos.nombre);
  const fecha = formatearFechaPausaEmail(datos.fechaReactivacion);
  return enviarCorreoPausaResend({
    destino,
    asunto: "Tu suscripción de OpoGen AI está activa de nuevo",
    texto: `Hola ${datos.nombre}:\n\nTu pausa ha terminado y tu suscripción está activa de nuevo desde el ${fecha}.\n\nYa puedes volver a usar todas las funciones de OpoGen AI.\n\nEl equipo de OpoGen AI`,
    html: `<p>Hola <strong>${nombre}</strong>:</p>
<p>Tu pausa ha terminado y tu suscripción está activa de nuevo desde el <strong>${fecha}</strong>.</p>
<p>Ya puedes volver a usar todas las funciones de OpoGen AI.</p>
<p>El equipo de OpoGen AI</p>`,
  });
}
