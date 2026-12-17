// Genera favicon e íconos de la PWA según el manual de identidad web de Firplak
// (sección 5, "Favicon e iconos de app"): monograma «Λ» sobre navy #324354.
// - Favicon: «Λ» blanco sobre navy (app/icon.svg y app/favicon.ico de 32 px).
// - Íconos de app: «Λ» crema #F6F3EE sobre navy, con margen de seguridad.
// El trazo del monograma es el mismo de components/BrandPeak.tsx en Indicadores Firplak.
// No descarga nada. Uso: node scripts/generar-iconos.mjs
import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";

const NAVY = "#324354";
const CREMA = "#F6F3EE";
const BLANCO = "#FFFFFF";
const PICO = '<path d="M67 0h47l67 186h-37L90.5 39 37 186H0z"/><path d="M70 186l20.5-55L111 186z"/>';
const PICO_ANCHO = 181;
const PICO_ALTO = 186;

/** SVG cuadrado con el pico centrado ocupando `escala` del lado. */
function icono(tamano, { escala, color, redondeo = 0 }) {
  const alto = tamano * escala;
  const factor = alto / PICO_ALTO;
  const ancho = PICO_ANCHO * factor;
  const x = (tamano - ancho) / 2;
  const y = (tamano - alto) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${tamano} ${tamano}" width="${tamano}" height="${tamano}">
  <rect width="${tamano}" height="${tamano}" rx="${tamano * redondeo}" fill="${NAVY}"/>
  <g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${factor.toFixed(5)})" fill="${color}">${PICO}</g>
</svg>
`;
}

/** Empaqueta un PNG dentro de un .ico (formato admitido desde Windows Vista). */
function pngAIco(png, tamano) {
  const cabecera = Buffer.alloc(6 + 16);
  cabecera.writeUInt16LE(0, 0); // reservado
  cabecera.writeUInt16LE(1, 2); // tipo: ícono
  cabecera.writeUInt16LE(1, 4); // número de imágenes
  cabecera.writeUInt8(tamano, 6);
  cabecera.writeUInt8(tamano, 7);
  cabecera.writeUInt8(0, 8); // paleta
  cabecera.writeUInt8(0, 9); // reservado
  cabecera.writeUInt16LE(1, 10); // planos
  cabecera.writeUInt16LE(32, 12); // bits por píxel
  cabecera.writeUInt32LE(png.length, 14);
  cabecera.writeUInt32LE(22, 18); // desplazamiento
  return Buffer.concat([cabecera, png]);
}

const png = (svg) => sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();

await mkdir("public/icons", { recursive: true });

// Íconos de app: crema sobre navy, el pico ocupa ~46 % (margen de seguridad).
await writeFile("public/icons/icono-192.png", await png(icono(192, { escala: 0.46, color: CREMA })));
await writeFile("public/icons/icono-512.png", await png(icono(512, { escala: 0.46, color: CREMA })));
await writeFile("public/icons/apple-touch-icon.png", await png(icono(180, { escala: 0.46, color: CREMA })));
// Maskable: el sistema recorta hasta un círculo del 80 %; el pico queda en ~36 %.
await writeFile("public/icons/icono-maskable-512.png", await png(icono(512, { escala: 0.36, color: CREMA })));

// Favicon: blanco sobre navy, con esquinas redondeadas como en Indicadores.
const favicon = icono(64, { escala: 0.56, color: BLANCO, redondeo: 0.22 });
await writeFile("app/icon.svg", favicon);
await writeFile("app/favicon.ico", pngAIco(await png(icono(32, { escala: 0.6, color: BLANCO, redondeo: 0.2 })), 32));

console.log("Íconos generados.");
