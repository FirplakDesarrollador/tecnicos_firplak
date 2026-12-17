import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { decisionOffline, nombreCachePaginas, rutaCacheable, usuarioDeCookie, VERSION_CACHE } from "./politica-cache";

describe("política de caché", () => {
  it("no mezcla la copia de dos personas y no guarda el login", () => {
    expect(usuarioDeCookie("fpk_usuario=abc-123; otra=1")).toBe("abc-123");
    expect(usuarioDeCookie("fpk_usuario=no%20valido")).toBeNull();
    expect(nombreCachePaginas("abc-123")).toBe(`tecnicos-paginas-${VERSION_CACHE}-abc-123`);
    expect(nombreCachePaginas("abc-123")).not.toBe(nombreCachePaginas("otro-usuario"));
    expect(rutaCacheable("/login")).toBe(false);
    expect(rutaCacheable("/mi-agenda")).toBe(true);
    expect(decisionOffline({ usuario: null, hayCacheDeEseUsuario: true })).toBe("sin-conexion");
    expect(decisionOffline({ usuario: "abc-123", hayCacheDeEseUsuario: false })).toBe("sin-conexion");
    expect(decisionOffline({ usuario: "abc-123", hayCacheDeEseUsuario: true })).toBe("cache");
  });

  it("el service worker usa la misma cookie y la misma versión", () => {
    const sw = readFileSync("public/sw.js", "utf8");
    expect(sw).toContain('const VERSION = "v3"');
    expect(sw).toContain("fpk_usuario");
    expect(sw).toContain("tecnicos-paginas-");
    expect(sw).not.toContain("supabase.co");
  });
});
