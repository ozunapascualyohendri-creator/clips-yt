# Clips YT ✂️ — Corta tus videos de YouTube

Pega un link de YouTube, el video carga completo, y marcas **todos los clips que quieras** (inicio/fin, ±1s, 15/30/60s, nombre). Cada clip se reproduce solo en su pedazo. Puedes editar, borrar, buscar, y copiar el link de cada clip.

**Stack:** Next.js (frontend) · Supabase (base de datos + login) · GitHub (versiones) · Vercel (publicar).
**Todo gratis**: no necesitas Claude Pro ni nada pagado para usar esta app.

> ⚠️ **Importante:** esta web **no descarga MP4** de YouTube. YouTube lo bloquea y va contra sus términos (y Vercel no lo permite). Los clips se guardan como **marcas de tiempo** y se reproducen desde YouTube. Los links de los clips abren el video justo donde empieza el clip.

---

## Probar en tu computadora (opcional)
1. Instala Node.js 20 o más nuevo (nodejs.org).
2. En la carpeta del proyecto: `npm install` y luego `npm run dev`.
3. Abre http://localhost:3000

Sin Supabase la app funciona en **modo demo**: los clips se guardan solo en ese navegador/teléfono.

---

## Ponerla en internet paso a paso

### 1. Crea tus cuentas gratis
- **GitHub:** https://github.com/signup
- **Supabase:** https://supabase.com (entra con tu GitHub)
- **Vercel:** https://vercel.com/signup (entra con tu GitHub)

### 2. Supabase (base de datos)
1. En Supabase: **New project** → ponle nombre (ej. `clips-yt`) y una contraseña de base de datos → crea.
2. Ve a **SQL Editor** → **New query** → pega todo lo de `supabase/schema.sql` → **Run**.
   Eso crea la tabla `clips` con seguridad: cada usuario solo ve sus propios clips.
3. Ve a **Project Settings → API** y copia:
   - `Project URL` → será `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key → será `NEXT_PUBLIC_SUPABASE_ANON_KEY`

### 3. Sube el proyecto a GitHub
1. En GitHub: **New repository** → nombre `clips-yt-next` → **Create**.
2. En la carpeta del proyecto:
   ```bash
   git init
   git add .
   git commit -m "Primera versión de Clips YT"
   git branch -M main
   git remote add origin https://github.com/TU-USUARIO/clips-yt-next.git
   git push -u origin main
   ```
   (El archivo `.gitignore` ya evita subir `node_modules` y tus claves `.env.local`.)

### 4. Publica en Vercel
1. En Vercel: **Add New → Project** → importa el repo `clips-yt-next`.
2. En **Environment Variables** agrega las dos de arriba:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. **Deploy**. Te da un link tipo `https://clips-yt-next.vercel.app`.

### 5. Conecta el login (link mágico por correo)
En Supabase → **Authentication → URL Configuration**:
- **Site URL:** `https://TU-APP.vercel.app`
- **Redirect URLs:** agrega `https://TU-APP.vercel.app/auth/callback`
  (y si pruebas local: `http://localhost:3000/auth/callback`)

¡Listo! Entra desde el iPhone, toca **Entrar**, pon tu correo, abre el link que te llega y tus clips quedan guardados en la nube. Si tenías clips del modo demo, la app te ofrece subirlos.

**Tip iPhone:** en Safari toca Compartir → **Agregar a pantalla de inicio** y queda como una app.

---

## Cómo se usa
1. Pega el link (sirve `youtube.com/watch`, `youtu.be`, `m.youtube.com`, Shorts, links con `&si=`, `&t=`, listas…).
2. Dale play, y en el momento que quieras toca **Marcar inicio** y luego **Marcar fin** (o usa 15s/30s/60s).
3. Ajusta con **−1s / +1s**, ponle nombre, toca **Probar** y **Guardar clip**. Repite cuantas veces quieras.
4. **Repetir en bucle** viene **apagado**: el clip se detiene al final. Actívalo solo si lo quieres en bucle.
5. En cada clip: **Editar**, **Borrar**, **Link clip** (abre esta app con el clip listo) o **Link YT** (abre YouTube en el segundo del inicio).

## Límites
- No descarga ni corta MP4 (ver nota arriba). Para MP4 usa un editor en tu teléfono (CapCut, etc.) con tus propios videos.
- Videos que su dueño no deja insertar (embed) no se pueden reproducir aquí.
- En iPhone, el primer play siempre necesita que toques el botón (regla de Apple).
- Los links de clips de YouTube saben dónde empieza, pero YouTube no deja marcar dónde termina.

## Archivos
- `app/` páginas (Next.js App Router) · `app/auth/callback` login
- `components/ClipStudio.tsx` la app · `components/useYouTubePlayer.ts` el reproductor
- `lib/store.ts` guarda en Supabase o en el teléfono (modo demo)
- `supabase/schema.sql` tabla + seguridad · `.env.example` variables
