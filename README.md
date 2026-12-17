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
