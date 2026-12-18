import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { rutaDocumento, urlDocumentoValida } from "./visitas";
import { armarConsecutivo } from "./solicitud";

const raiz = new URL("..", import.meta.url).pathname;

function archivosFuente(dir: string): string[] {
  const salida: string[] = [];
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) salida.push(...archivosFuente(ruta));
    else if (/\.(ts|tsx)$/.test(nombre) && !/\.test\.tsx?$/.test(nombre)) salida.push(ruta);
  }
  return salida;
}

describe("Solicitar servicio con consecutivo que tiene ñ", () => {
  it("el consecutivo armado con Muñoz lleva ñ, y la ruta del bucket queda sin ella", () => {
    const consecutivo = armarConsecutivo({
      nombres: "Esteban",
      apellidos: "Muñoz",
      tipo: "instalacion",
      numero: 18894,
      facturado: false,
    });
    expect(consecutivo).toBe("EstMuñInst18894");
    // Las imágenes se guardan como .jpg aunque el original sea PNG.
    const ruta = rutaDocumento(consecutivo, "Captura de pantalla 2026-03-30 091554.jpg", {
      marcaMicros: 1797603752861200,
    });
    expect(ruta).toBe("EstMunInst18894/documentos/1797603752861200.jpg");
    expect(ruta).toMatch(/^[A-Za-z0-9._/-]+$/);
    const base = "https://proyecto.supabase.co";
    expect(
      urlDocumentoValida(base + "/storage/v1/object/public/servicios/" + ruta, base, consecutivo),
    ).toBe(true);
  });
});

describe("todos los puntos de subida de la app", () => {
  const fuentes = [...archivosFuente(join(raiz, "app")), ...archivosFuente(join(raiz, "lib"))];
  const conSubida = fuentes.filter((f) => /\.upload\(/.test(readFileSync(f, "utf8")));

  it("hay puntos de subida y ninguno usa upsert (el bucket no da SELECT a los usuarios)", () => {
    expect(conSubida.length).toBeGreaterThanOrEqual(4);
    for (const f of conSubida) {
      const codigo = readFileSync(f, "utf8");
      expect(codigo, f).not.toMatch(/upsert:\s*true/);
    }
  });

  it("ningún punto de subida culpa a la conexión ante cualquier error", () => {
    for (const f of conSubida) {
      const codigo = readFileSync(f, "utf8");
      expect(codigo, f).not.toMatch(/No se pudo subir[^\n]*Revisa tu conexión\.["\u0060]/);
    }
  });
});
