# Técnicos Firplak

Aplicación interna de Firplak para el equipo técnico, hecha con Next.js (App Router) y TypeScript.

## Requisitos

- Node.js 20.9 o superior
- npm

## Cómo arrancarla

```powershell
npm install
npm run dev
```

Luego abra [http://localhost:3000](http://localhost:3000) en el navegador.

## Otros comandos

- `npm run build`: compila la aplicación para producción.
- `npm start`: ejecuta la versión compilada.
- `npm run lint`: revisa el código con ESLint.

## Variables de entorno

Copie `.env.example` como `.env` y complete `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` del proyecto de Supabase. El archivo `.env` no se sube a git.

## Inicio de sesión

La aplicación usa Supabase Auth con correo y contraseña. No hay registro público ni recuperación de contraseña: los usuarios se crean en el panel de Supabase. `proxy.ts` refresca la sesión y envía a `/login` a quien no la tenga.

## Identidad visual

Sigue el Manual de identidad web Firplak (`docs/manual-identidad-web.md` en Indicadores Firplak):

- Tokens de color, tipografía y forma en `app/globals.css`.
- Montserrat cargada con `next/font`.
- Logos oficiales en `public/brand/`: positivo sobre fondos claros y negativo sobre navy.
- El "pico" (monograma Λ) como marca de agua, en `app/componentes/pico.tsx`.

El modo oscuro queda fuera de alcance, como indica la sección 15 del manual.

## Aplicación instalable (PWA)

- El manifest está en `app/manifest.ts` (se sirve en `/manifest.webmanifest`).
- El favicon (`app/icon.svg` y `app/favicon.ico`) y los íconos de `public/icons/` (monograma Λ sobre navy) se generan con `node scripts/generar-iconos.mjs`.
- El service worker (`public/sw.js`) se registra solo en producción. No guarda páginas ni respuestas con sesión ni peticiones a Supabase: solo los archivos estáticos de `/_next/static`, los íconos y la página `/sin-conexion`, que se muestra cuando no hay internet.

Para instalarla en el celular, la aplicación debe servirse por HTTPS (en `localhost` funciona sin HTTPS, pero solo en el mismo computador).
