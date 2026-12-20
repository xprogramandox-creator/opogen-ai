import { extractText } from "unpdf";
import {
  actualizarCategoriaPuestoConvocatoria,
  actualizarEspecialidadConvocatoria,
  actualizarPlazasYPlazoConvocatoria,
  listarConvocatoriasAdmin,
  type Convocatoria,
  type PlazaPorTurno,
} from "@/lib/convocatorias-db";
import {
  extraerCategoriaPuesto,
  extraerPlazas,
  extraerPlazasPorTurno,
  esPlazoValido,
  extraerPlazo,
  extraerTextoBOE,
  fetchTexto,
  parsearBoletinPdf,
} from "@/lib/convocatorias-ingesta";

const UA =
  "Mozilla/5.0 (compatible; OpoGenBot/1.0; +https://opogenai.com)";

export type ResumenBackfill = {
  total: number;
  actualizadas: number;
  sinCambios: number;
  sinEnlace: number;
  errores: string[];
  porOrigen: Record<
    string,
    { total: number; actualizadas: number; sinCambios: number; sinDatos: number }
  >;
};

function registrar(
  resumen: ResumenBackfill,
  origen: string,
  campo: "actualizadas" | "sinCambios" | "sinDatos",
) {
  const entrada = (resumen.porOrigen[origen] ??= {
    total: 0,
    actualizadas: 0,
    sinCambios: 0,
    sinDatos: 0,
  });
  entrada[campo] += 1;
}

function aplicarCambios(
  convocatoria: Convocatoria,
  cambios: {
    plazas: string;
    plazasPorTurno: PlazaPorTurno[];
    plazo: string;
    categoriaPuesto?: string;
    especialidad?: string;
  },
  resumen: ResumenBackfill,
): void {
  const plazas = cambios.plazas || convocatoria.plazas;
  const plazo = cambios.plazo || convocatoria.plazo;
  const plazasPorTurno = cambios.plazasPorTurno;
  const categoriaPuesto =
    cambios.categoriaPuesto?.trim() || convocatoria.categoriaPuesto;
  const especialidad =
    cambios.especialidad?.trim() || convocatoria.especialidad;

  const igual =
    plazas === convocatoria.plazas &&
    plazo === convocatoria.plazo &&
    categoriaPuesto === convocatoria.categoriaPuesto &&
    especialidad === convocatoria.especialidad &&
    JSON.stringify(plazasPorTurno) ===
      JSON.stringify(convocatoria.plazasPorTurno);

  if (igual) {
    resumen.sinCambios += 1;
    registrar(resumen, convocatoria.origen, "sinCambios");
    return;
  }

  const cambiosAplicados = actualizarPlazasYPlazoConvocatoria(
    convocatoria.id,
    plazas,
    plazasPorTurno,
    plazo,
  );
  const categoriaActualizada =
    categoriaPuesto !== convocatoria.categoriaPuesto &&
    actualizarCategoriaPuestoConvocatoria(
      convocatoria.id,
      categoriaPuesto,
    );
  const especialidadActualizada =
    especialidad !== convocatoria.especialidad &&
    actualizarEspecialidadConvocatoria(
      convocatoria.id,
      especialidad,
    );

  if (
    cambiosAplicados ||
    categoriaActualizada ||
    especialidadActualizada
  ) {
    resumen.actualizadas += 1;
    registrar(resumen, convocatoria.origen, "actualizadas");
  }
}

async function backfillBOE(
  convocatorias: Convocatoria[],
  resumen: ResumenBackfill,
): Promise<void> {
  for (let indice = 0; indice < convocatorias.length; indice += 4) {
    const lote = convocatorias.slice(indice, indice + 4);

    await Promise.all(
      lote.map(async (convocatoria) => {
        try {
          const html = await fetchTexto(convocatoria.enlace);
          const texto = extraerTextoBOE(html);
          const extraido = extraerPlazasPorTurno(texto);
          const plazas =
            extraido.plazasPorTurno.length > 0
              ? extraido.plazas
              : extraerPlazas(texto) || convocatoria.plazas;
          const plazo =
            extraerPlazo(texto) ||
            (esPlazoValido(convocatoria.plazo)
              ? convocatoria.plazo
              : "");
          const categoriaPuesto =
            extraerCategoriaPuesto(texto, {
              organismo: convocatoria.organismo,
              categoria: convocatoria.categoria,
              titulo: convocatoria.titulo,
            }) || convocatoria.categoriaPuesto;

          aplicarCambios(
            convocatoria,
            {
              plazas,
              plazasPorTurno: extraido.plazasPorTurno,
              plazo,
              categoriaPuesto,
            },
            resumen,
          );
        } catch (error) {
          resumen.errores.push(
            `${convocatoria.externaId}: ${
              error instanceof Error ? error.message : "error desconocido"
            }`,
          );
          registrar(resumen, convocatoria.origen, "sinDatos");
        }
      }),
    );
  }
}

async function backfillPAG(
  convocatorias: Convocatoria[],
  resumen: ResumenBackfill,
): Promise<void> {
  const porEnlace = new Map<string, Convocatoria[]>();

  for (const convocatoria of convocatorias) {
    const grupo = porEnlace.get(convocatoria.enlace) ?? [];
    grupo.push(convocatoria);
    porEnlace.set(convocatoria.enlace, grupo);
  }

  for (const [enlace, grupo] of porEnlace) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 30_000);
      let respuesta: Response;

      try {
        respuesta = await fetch(enlace, {
          headers: { "User-Agent": UA },
          cache: "no-store",
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
      }

      if (!respuesta.ok) {
        throw new Error(`HTTP ${respuesta.status}`);
      }

      const bytes = new Uint8Array(await respuesta.arrayBuffer());
      const { text } = await extractText(bytes, { mergePages: true });
      const items = parsearBoletinPdf(text, enlace);
      const porId = new Map(items.map((item) => [item.externaId, item]));

      for (const convocatoria of grupo) {
        const item = porId.get(convocatoria.externaId);
        if (!item) {
          resumen.sinCambios += 1;
          registrar(resumen, convocatoria.origen, "sinDatos");
          continue;
        }

        aplicarCambios(
          convocatoria,
          {
            plazas: item.plazas || convocatoria.plazas,
            plazasPorTurno: item.plazasPorTurno ?? [],
            plazo: item.plazo || convocatoria.plazo,
            categoriaPuesto:
              item.categoriaPuesto || convocatoria.categoriaPuesto,
            especialidad: item.especialidad || convocatoria.especialidad,
          },
          resumen,
        );
      }
    } catch (error) {
      resumen.errores.push(
        `${enlace}: ${
          error instanceof Error ? error.message : "error desconocido"
        }`,
      );
      for (const convocatoria of grupo) {
        registrar(resumen, convocatoria.origen, "sinDatos");
      }
    }
  }
}

export async function reingestarConvocatoriasExistentes(): Promise<ResumenBackfill> {
  const todas = listarConvocatoriasAdmin();
  const resumen: ResumenBackfill = {
    total: todas.length,
    actualizadas: 0,
    sinCambios: 0,
    sinEnlace: 0,
    errores: [],
    porOrigen: {},
  };

  const boe = todas.filter(
    (c) => c.origen === "boe" && Boolean(c.enlace),
  );
  const pag = todas.filter(
    (c) => c.origen === "pag" && Boolean(c.enlace),
  );

  for (const convocatoria of todas) {
    resumen.porOrigen[convocatoria.origen] ??= {
      total: 0,
      actualizadas: 0,
      sinCambios: 0,
      sinDatos: 0,
    };
    resumen.porOrigen[convocatoria.origen].total += 1;
    if (!convocatoria.enlace) resumen.sinEnlace += 1;
  }

  await Promise.all([
    backfillBOE(boe, resumen),
    backfillPAG(pag, resumen),
  ]);

  return resumen;
}
