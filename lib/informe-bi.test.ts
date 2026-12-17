import { describe, expect, it } from "vitest";
import { urlInformeBiValida } from "./informe-bi";

describe("informe BI", () => {
  it("solo acepta Power BI por https", () => {
    expect(urlInformeBiValida("https://app.powerbi.com/view?r=abc")).toBe("https://app.powerbi.com/view?r=abc");
    expect(urlInformeBiValida("http://app.powerbi.com/view?r=abc")).toBeNull();
    expect(urlInformeBiValida("https://ejemplo.com/view")).toBeNull();
    expect(urlInformeBiValida("")).toBeNull();
    expect(urlInformeBiValida("no es url")).toBeNull();
  });
});
