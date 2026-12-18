import { describe, expect, it } from "vitest";
import { carpetaDocumentos, rutaDocumento, urlDocumentoValida } from "./visitas";
import { rutaEstable } from "./offline/sincronizar";
import { describirFalloSubida } from "./errores-subida";

/** Caracteres que Supabase Storage acepta en una clave (los no ASCII dan 400 InvalidKey). */
const CLAVE_VALIDA = /^[A-Za-z0-9._/-]+$/;

describe("ruta de adjuntos con consecutivos que tienen ñ", () => {
  it("quita la ñ del consecutivo, como las carpetas que ya existen en el bucket", () => {
    expect(carpetaDocumentos("EstMuñInst91397")).toBe("EstMunInst91397/documentos");
    const ruta = rutaDocumento("EstMuñInst91397", "Captura de pantalla 2026-12-04 141114.jpg", {
      indice: 0,
      marcaMicros: 2975834825,
    });
    expect(ruta).toBe("EstMunInst91397/documentos/2975834825_0.jpg");
    expect(ruta).toMatch(CLAVE_VALIDA);
  });

  it("la ruta estable del reintento de sincronización también queda válida y no cambia", () => {
    const archivo = { id: "a", nombre: "Captura de pantalla 2026-12-04 141114.jpg", clase: "imagen" as const };
    const a = rutaEstable("EstMuñInst91397", "op-1", archivo, 0);
    const b = rutaEstable("EstMuñInst91397", "op-1", archivo, 0);
    expect(a).toBe(b);
    expect(a.startsWith("EstMunInst91397/documentos/")).toBe(true);
    expect(a).toMatch(CLAVE_VALIDA);
  });

  it("acepta la URL pública guardada en la carpeta sin ñ", () => {
    const base = "https://proyecto.supabase.co";
    const url = base + "/storage/v1/object/public/servicios/EstMunInst91397/documentos/2975834825_0.jpg";
    expect(urlDocumentoValida(url, base, "EstMuñInst91397")).toBe(true);
    expect(urlDocumentoValida(url, base, "EstMuñInst91398")).toBe(false);
  });

  it("no cambia los consecutivos normales", () => {
    expect(rutaDocumento("SV-1", "foto.JPG", { indice: 0, marcaMicros: 123 })).toBe("SV-1/documentos/123_0.jpg");
  });

  it("limpia extensiones raras del nombre original", () => {
    const ruta = rutaDocumento("SV-1", "archivo.j pg", { marcaMicros: 5 });
    expect(ruta).toMatch(CLAVE_VALIDA);
    expect(rutaDocumento("SV-1", "sinextension", { marcaMicros: 5 })).toBe("SV-1/documentos/5.bin");
  });
});

describe("mensaje de error de subida", () => {
  const nombre = "Captura de pantalla 2026-12-04 141114.jpg";

  it("explica un 400 InvalidKey sin culpar a la conexión", () => {
    const r = describirFalloSubida(nombre, {
      name: "StorageApiError",
      message: "Invalid key: EstMuñInst91397/documentos/2975834825_0.jpg",
      status: 400,
      statusCode: "InvalidKey",
    });
    expect(r.error).toContain(nombre);
    expect(r.error).toContain("clave no válida");
    expect(r.error).not.toContain("Revisa tu conexión");
    expect(r.transitorio).toBe(false);
  });

  it("dice que revise la conexión solo si falló la red", () => {
    const r = describirFalloSubida(nombre, new TypeError("Failed to fetch"));
    expect(r.error).toContain("Revisa tu conexión");
    expect(r.transitorio).toBe(true);
  });

  it("distingue permisos, tamaño y errores del servidor", () => {
    expect(
      describirFalloSubida(nombre, { message: "new row violates row-level security policy", status: 403, statusCode: "AccessDenied" }).error,
    ).toContain("permiso");
    expect(describirFalloSubida(nombre, { message: "The object exceeded the maximum allowed size", status: 413 }).error).toContain(
      "tamaño",
    );
    const servidor = describirFalloSubida(nombre, { message: "Internal", status: 500 });
    expect(servidor.error).toContain("500");
    expect(servidor.transitorio).toBe(true);
  });
});
