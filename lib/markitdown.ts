import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export const MARCA_MARKDOWN = "<!-- opogen-markitdown -->";

const TIMEOUT_MS = 30_000;
const MAX_BUFFER = 8 * 1024 * 1024;

function ejecutarMarkitdown(archivo: string): Promise<string> {
  const bin = process.env.MARKITDOWN_BIN?.trim() || "markitdown";

  return new Promise((resolve, reject) => {
    execFile(
      bin,
      [archivo],
      {
        timeout: TIMEOUT_MS,
        maxBuffer: MAX_BUFFER,
        encoding: "utf8",
        windowsHide: true,
      },
      (error, stdout) => {
        if (error) {
          reject(error);
          return;
        }

        resolve(stdout);
      },
    );
  });
}

/**
 * Convierte un PDF a Markdown con MarkItDown de Microsoft.
 * Devuelve null si el binario no está disponible o falla, para que el
 * endpoint pueda usar la extracción clásica como respaldo.
 */
export async function convertirPdfConMarkitdown(
  file: File,
): Promise<string | null> {
  let directorio: string | null = null;

  try {
    directorio = await mkdtemp(path.join(os.tmpdir(), "opogen-markitdown-"));
    const archivo = path.join(directorio, "documento.pdf");
    await writeFile(archivo, Buffer.from(await file.arrayBuffer()));

    const markdown = (await ejecutarMarkitdown(archivo)).trim();
    if (!markdown) return null;

    console.log(
      `[MarkItDown] PDF convertido: ${file.size} bytes → ${markdown.length} caracteres`,
    );
    return markdown;
  } catch (error) {
    console.warn(
      "[MarkItDown] No disponible o falló la conversión; se usará unpdf.",
      error instanceof Error ? error.message : "error desconocido",
    );
    return null;
  } finally {
    if (directorio) {
      await rm(directorio, { recursive: true, force: true }).catch(() => {});
    }
  }
}
