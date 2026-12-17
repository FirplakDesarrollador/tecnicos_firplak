import { describe, expect, it } from "vitest";
import { filtrarUsuarios, urlFotoValida, validarNuevaCuenta, type UsuarioAdmin } from "./administracion";

const u = (x: Partial<UsuarioAdmin>): UsuarioAdmin =>
  ({ id: 1, created_at: null, display_name: null, correo: "a@b.co", rol: null, url_foto: null, tiene_acceso: true, ...x }) as UsuarioAdmin;

describe("administración", () => {
  it("busca por nombre, correo o rol", () => {
    const lista = [u({ id: 1, display_name: "Ana Ruiz", rol: "mac" }), u({ id: 2, display_name: "Juan", rol: "tecnico" })];
    expect(filtrarUsuarios(lista, "tecn").map((x) => x.id)).toEqual([2]);
    expect(filtrarUsuarios(lista, "").length).toBe(2);
  });
  it("valida el formulario de crear usuario", () => {
    const ok = { correo: "persona@empresa.co", nombres: "Ana", apellidos: "Ruiz", clave: "1234567", confirmar: "1234567", rol: "mac" };
    expect(validarNuevaCuenta(ok)).toEqual({});
    expect(validarNuevaCuenta({ ...ok, clave: "123", confirmar: "12" })).toHaveProperty("clave");
    expect(validarNuevaCuenta({ ...ok, confirmar: "x" })).toHaveProperty("confirmar");
    expect(validarNuevaCuenta({ ...ok, rol: "" })).toHaveProperty("rol");
  });
  it("solo acepta fotos del bucket público", () => {
    const base = "https://x.supabase.co";
    expect(urlFotoValida(`${base}/storage/v1/object/public/publico/fotos/usuarios/5-1.jpg`, base)).toBe(true);
    expect(urlFotoValida(`${base}/storage/v1/object/public/publico/otra/5.jpg`, base)).toBe(false);
  });
});

describe("ayuda", () => {
  it("separa videos e imágenes por la extensión, como FlutterFlow", async () => {
    const { separarAyudas } = await import("./administracion");
    const a = (id: number, link: string) => ({ id, titulo: "", descripcion: "", link });
    const r = separarAyudas([a(1, "https://x/v.mp4"), a(2, "https://x/i.jpg"), a(3, "https://x/d.pdf")]);
    expect(r.videos.map((x) => x.id)).toEqual([1]);
    expect(r.imagenes.map((x) => x.id)).toEqual([2]);
  });
});
