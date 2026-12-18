import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { esArchivoYaExistente } from "./errores-subida";

describe("subida de la sincronización sin upsert", () => {
  it("la sincronización sube sin upsert, igual que FlutterFlow", () => {
    const codigo = readFileSync(new URL("./offline/transporte-servidor.ts", import.meta.url), "utf8");
    expect(codigo).toContain("upsert: false");
    expect(codigo).not.toContain("upsert: true");
  });

  it("reconoce que el archivo ya existe al reintentar", () => {
    expect(esArchivoYaExistente({ message: "The resource already exists", status: 400, statusCode: "Duplicate" })).toBe(true);
    expect(esArchivoYaExistente({ message: "Duplicate", status: 409, statusCode: "409" })).toBe(true);
    expect(
      esArchivoYaExistente({ message: 'duplicate key value violates unique constraint "objects_bucket_id_name_version_key"', status: 400 }),
    ).toBe(true);
  });

  it("no confunde otros errores con un archivo ya existente", () => {
    expect(
      esArchivoYaExistente({ message: 'new row violates row-level security policy', status: 403, statusCode: "AccessDenied" }),
    ).toBe(false);
    expect(esArchivoYaExistente({ message: "Invalid key: x", status: 400, statusCode: "InvalidKey" })).toBe(false);
    expect(esArchivoYaExistente(new TypeError("Failed to fetch"))).toBe(false);
  });
});
