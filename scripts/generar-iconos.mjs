// Genera los íconos de la PWA a partir de un SVG propio (sin imágenes externas).
// Uso: node scripts/generar-iconos.mjs
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const AGUA = "#0E5A6B";
const PORCELANA = "#F2F4F3";
const LATON = "#B4873F";

/**
 * Marca: una baldosa dividida en cuatro, con una pieza en latón.
 * `escala` controla qué parte del lienzo ocupa (los maskable necesitan margen).
 */
function marca(tamano, escala, { redondeo = 0 } = {}) {
  const lado = tamano * escala;
  const x = (tamano - lado) / 2;
  const junta = lado * 0.07;
  const pieza = (lado - junta) / 2;
  const r = lado * 0.06;
  const piezas = [
    [x, x, PORCELANA],
    [x + pieza + junta, x, LATON],
    [x, x + pieza + junta, PORCELANA],
    [x + pieza + junta, x + pieza + junta, PORCELANA],
  ]
    .map(
      ([px, py, color]) =>
        `<rect x="${px}" y="${py}" width="${pieza}" height="${pieza}" rx="${r}" fill="${color}"/>`,
    )
    .join("");
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${tamano}" height="${tamano}" viewBox="0 0 ${tamano} ${tamano}">
      <rect width="${tamano}" height="${tamano}" rx="${tamano * redondeo}" fill="${AGUA}"/>
      ${piezas}
    </svg>`,
  );
}

const salidas = [
  ["public/icons/icono-192.png", 192, 0.56, 0],
  ["public/icons/icono-512.png", 512, 0.56, 0],
  // Maskable: la marca dentro de la zona segura (círculo del 80 %).
  ["public/icons/icono-maskable-512.png", 512, 0.44, 0],
  ["public/icons/apple-touch-icon.png", 180, 0.56, 0],
  ["app/icon.png", 64, 0.62, 0.18],
];

await mkdir("public/icons", { recursive: true });
for (const [ruta, tamano, escala, redondeo] of salidas) {
  await sharp(marca(tamano, escala, { redondeo })).png().toFile(ruta);
  console.log("Generado", ruta);
}
