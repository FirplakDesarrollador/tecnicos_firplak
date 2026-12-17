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

## Módulos del técnico

Copiados de la app de FlutterFlow `appserviciosfpk` (análisis completo en `docs/analisis-modulos-tecnico.md`):

- `/mi-agenda`: semana del técnico, visitas abiertas y espacios bloqueados. En cada visita: iniciar, diagnóstico (con fotos, video o PDF), conceptos de calidad en garantías, trabajo realizado y cierre con Habeas Data y firma. También crea y elimina eventos personales.
- `/historial`: servicios pendientes o terminados del técnico, con filtros por fecha y búsqueda.

Los datos se leen y escriben en el servidor con la sesión del usuario (`lib/datos/agenda.ts` y `app/(app)/mi-agenda/acciones.ts`). Cada consulta filtra por el técnico de la sesión (`Usuarios.user_id`) y cada acción comprueba que la visita sea suya, porque las políticas RLS actuales no lo garantizan. Las fechas se manejan como hora de pared de Bogotá (`lib/fechas.ts`).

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
- El service worker (`public/sw.js`) se registra solo en producción. Guarda los archivos estáticos y, para quien ya inició sesión, las páginas de la agenda y el historial de **esa** persona. Sin red abre esa copia. Si en el dispositivo no hay sesión guardada, muestra `/sin-conexion`. No guarda la página de login ni las respuestas de Supabase.
- La agenda, el detalle de la visita y los archivos (fotos, video, PDF y firma) se guardan en IndexedDB. Sin internet el técnico sigue el flujo de la visita; al volver la señal, o con **Sincronizar ahora**, la cola se sube en orden a Supabase. Un corte a mitad de camino no borra lo local ni duplica lo que ya se subió.

Para instalarla en el celular, la aplicación debe servirse por HTTPS (en `localhost` funciona sin HTTPS, pero solo en el mismo computador).

Para probar el modo sin conexión: entre con internet, abra Mi agenda (así se guarda la copia), active el modo avión y recargue. Registre un paso de la visita y vuelva a conectar: el indicador debe pasar de «Sin conexión» a «Sincronizado».
