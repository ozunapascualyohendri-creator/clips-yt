# Clips YT ✂️ — Corta tus videos de YouTube

Pega un link de YouTube, el video carga completo, y marcas **todos los clips que quieras** (inicio/fin, ±1s, 15/30/60s, nombre). Cada clip se reproduce solo en su pedazo. Puedes editar, borrar, buscar, y copiar el link de cada clip.

**Stack:** Next.js (frontend) · Supabase (base de datos + login) · GitHub (versiones) · Vercel (publicar).
**Todo gratis**: no necesitas Claude Pro ni nada pagado para usar esta app.

> ✨ **Nuevo (v2):** clips **automáticos** (la app busca lo más repetido del video, sus capítulos o reparte parejo) y **descarga MP4** de cada clip con botón **📲 Guardar en Fotos** (atajo de iPhone). El MP4 lo prepara un "worker" que corre aparte (en la computadora de Muse); la web en Vercel solo hace la cola.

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
- El MP4 depende del worker: si el worker está apagado, el clip se queda en "Preparando tu clip…". Los MP4 se borran solos a las 48 horas (pídelo otra vez si hace falta).
- Máximo 3 minutos por clip MP4 y máximo 30 pedidos en cola a la vez.
- YouTube a veces bloquea descargas; si pasa, sale un error y puedes reintentar.
- "Lo más repetido" solo existe en videos con muchas vistas; si no hay, usa capítulos o reparte parejo.
- Usa solo videos que tengas derecho a usar.
- Videos que su dueño no deja insertar (embed) no se pueden reproducir aquí.
- En iPhone, el primer play siempre necesita que toques el botón (regla de Apple).
- Los links de clips de YouTube saben dónde empieza, pero YouTube no deja marcar dónde termina.

## v2: Clips automáticos + MP4 + atajo de iPhone

### A) Base de datos (una sola vez)
En Supabase → **SQL Editor** → pega y corre todo `supabase/jobs.sql` (crea la tabla `clip_jobs` y el almacenamiento público `clips`). Se puede correr dos veces sin problema.

### B) Variables nuevas en Vercel
Vercel → tu proyecto → **Settings → Environment Variables** (Production, Preview y Development), además de las dos `NEXT_PUBLIC_…` que ya tienes:
- `SUPABASE_SERVICE_ROLE_KEY` = la llave **service_role / secret** de Supabase (Project Settings → API Keys). ⚠️ Nunca la pongas con `NEXT_PUBLIC_`.
- `WORKER_TOKEN` = la clave larga del worker (la misma que está en el archivo del worker).
Después: **Deployments → Redeploy**.

### C) Worker (prepara los MP4)
Carpeta `clips-yt-worker/` (fuera de este proyecto): `worker.py` revisa la cola cada 5 s, baja el pedazo con yt-dlp + ffmpeg (H.264/AAC, ≤720p, faststart) y lo sube a Supabase Storage. Config en `~/.config/clips-yt/worker.env` (`API_BASE`, `WORKER_TOKEN`). Corre como servicio `clips-yt-worker` (systemd).

### D) Atajo "Guardar Clip" en el iPhone (una sola vez)
1. Abre la app **Atajos** → **+** (nuevo atajo).
2. Ponle de nombre exactamente **Guardar Clip**.
3. Agrega la acción **Obtener contenido de URL** (que use la *Entrada del atajo*).
4. Agrega la acción **Guardar en álbum de fotos** (álbum Recientes).
5. En los detalles (ⓘ) activa **Mostrar en hoja de compartir** y que acepte **Texto** y **URL**.
6. Listo: en la web toca **⬇️ Descargar MP4** → espera "Preparando tu clip…" → **📲 Guardar en Fotos**. La primera vez iPhone pregunta permiso: toca **Permitir siempre**.

**Sin atajo:** toca **Abrir video** → botón **Compartir** de Safari → **Guardar video**. O toca **⬇️ Descargar** → se va a la app Archivos → ábrelo → Compartir → Guardar video.

## Archivos
- `app/api/auto-clips` (clips automáticos), `app/api/jobs` (pedidos MP4), `app/api/worker/*` (solo para el worker), `components/Mp4Download.tsx` (botones MP4 + ayuda del atajo), `lib/autoclips.ts`, `supabase/jobs.sql`.
- `app/` páginas (Next.js App Router) · `app/auth/callback` login
- `components/ClipStudio.tsx` la app · `components/useYouTubePlayer.ts` el reproductor
- `lib/store.ts` guarda en Supabase o en el teléfono (modo demo)
- `supabase/schema.sql` tabla + seguridad · `.env.example` variables

## 🤖 Editor IA (v34, gratis, corre en la computadora del worker)

Opciones nuevas al pedir el MP4 (cada una falla segura: si da error, el clip sale igual sin ese efecto):

- 🎯 **Cámara sigue la cara** (solo en vertical 9:16): detector de caras YuNet de OpenCV Zoo (licencia MIT), recorte suavizado; si no ve cara, recorta al centro.
- 🎧 **Audio limpio**: filtro `arnndn` de ffmpeg con el modelo RNNoise `std.rnnn` (github.com/richardpl/arnndn-models, el original de Xiph RNNoise, licencia BSD); si falla, `afftdn`.
- ⚡ **Gancho IA**: texto grande (letra Anton) los primeros ~3 s, debajo de la cara y encima de los subtítulos. Se genera por reglas desde el nombre del clip (🔄 Otra idea) y se puede editar (máx. 120 letras; viaja en base64url dentro de las opciones).
- 🗣️ **Voz IA del gancho**: Piper TTS (github.com/OHF-Voice/piper1-gpl), voz **es_MX-ald-medium**. Licencia del set de datos: Unlicense (dominio público); modelo base rdh: CC0. Sirve para videos que se monetizan. El audio original baja al 22% mientras habla la voz.

Opciones en el label: `§subs=..;v=..;q=..;s=..;a=1;c=1;g=<base64url>;gt=1;vz=1;p=1§ nombre` (las etiquetas viejas siguen sirviendo; `p=1` siempre va de último).

## 🎬 Crear video con IA + ✍️ Creador de prompts

- El creador de prompts arma, por reglas (sin IA de pago), 3 tomas enlazadas (15 s) o 6 tomas (30 s) en inglés estilo Google Flow/Veo, con versión en español, estilo, plano, formato y **personaje fijo** guardado en el teléfono para que salga igual en todas las tomas.
- El botón “Generar video gratis” (oculto mientras `GENERAR_GRATIS = false` en `components/CrearVideoIA.tsx`) manda un pedido `video_id = "__ia__"` a la misma fila (siempre de último). El worker usa el Space público de Hugging Face **Lightricks/ltx-video-distilled** (ZeroGPU): toma 1 texto→video, las demás imagen→video desde el último cuadro, y las une con fundidos. Si se acaba la cuota gratis, las tomas hechas se guardan 3 días para seguir mañana; si ya hay ≥15 s se entrega marcado como incompleto.
- Licencia LTX-Video (Open Weights License): uso libre, también comercial, para personas y empresas con menos de US$10 millones al año.
- Token opcional de Hugging Face (cuenta gratis = más cuota): `~/.config/clips-yt/hf_token` (chmod 600).

## v36 (12 dic 2026) — 6 mejoras, todo gratis
1. 🏷️ **Plantilla de marca** (ajustes del MP4, solo vertical): Farándula RD 🔥 / Chisme RD 🎤 / sin marca. Fondo de la marca, barra con logo, «PARTE X DE 2», la fuente, la cara en un cuadro 4:5 y 2.5 s finales «SÍGUEME PA' LA PARTE 2 / PA' MÁS». (worker `marca.py`, opción `;m=f|c`)
2. ✂️ **Parte 1 / Parte 2 automático** (pedazos de 20 s o más): 2 trabajos (`;pt=1`, `;pt=2`); el worker escucha el medio (38–62 %) y parte antes de la frase fuerte o en una pausa; las 2 partes usan el mismo punto (`partes.py`, caché en `cache/parte_*.json`).
3. ✍️ **Caption listo**: título con los nombres, una cita, pregunta real, «Sígueme pa' la parte 2 / pa' más», fuente (canal de YouTube) y 3–6 hashtags con tildes. Botones «Copiar todo listo» y «Copiar solo los hashtags» (`caption.make2`).
4. 🔔 **Avisos al teléfono** (Web Push con llaves VAPID propias; la privada solo en la VM `~/.config/clips-yt/vapid.json`, la manda `push/enviar.js`). En iPhone solo desde la app instalada en la pantalla de inicio (iOS 16.4+). Teléfonos guardados como filas `clip_jobs` con `video_id="__push__"` (sin cambiar la base de datos). Respaldo: sonido + vibración + título de la pestaña.
5. 🛟 **Plan B si YouTube bloquea**: en el último intento prueba los clientes tv, web_safari, mweb, ios, web_embedded y luego 480p (`extras.plan_b`); errores claros en español (`extras.mensaje_error`).
6. 🌃 **Generar video**: sonido de ambiente original (hotel, lluvia, calle, música triste, auto o sin) debajo de las voces (`extras.ambiente`). 👄 Labios sincronizados: preparado pero APAGADO hasta registrar `fffiloni-latentsync.hf.space` en la conexión segura `custom.hfclipsyt`.
