"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { useYouTubePlayer } from "./useYouTubePlayer";
import { canonicalUrl, fmt, parseStartParam, parseTime, parseYouTubeId, thumb, youtubeShareLink } from "@/lib/youtube";
import type { Clip } from "@/lib/types";
import { ClipStore, clearLocal, cloudStore, localAll, localStore } from "@/lib/store";
import { getSupabase } from "@/lib/supabase/client";
import { hasSupabase } from "@/lib/supabase/config";

export default function ClipStudio() {
  const [link, setLink] = useState("");
  const [videoId, setVideoId] = useState<string | null>(null);
  const [startAt, setStartAt] = useState(0);
  const yt = useYouTubePlayer(videoId, startAt);

  const [inicio, setInicio] = useState<number | null>(null);
  const [fin, setFin] = useState<number | null>(null);
  const [label, setLabel] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [repetir, setRepetir] = useState(false); // APAGADO por defecto
  const [pendingPlay, setPendingPlay] = useState<{ s: number; e: number } | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [store, setStore] = useState<ClipStore | null>(null);
  const [clips, setClips] = useState<Clip[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [toast, setToast] = useState("");
  const [showLogin, setShowLogin] = useState(false);
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [localPending, setLocalPending] = useState(0);

  const say = useCallback((m: string) => {
    setToast(m);
    window.clearTimeout((say as unknown as { t?: number }).t);
    (say as unknown as { t?: number }).t = window.setTimeout(() => setToast(""), 2600);
  }, []);

  // Sesión de Supabase (si está configurado) → elegir almacén
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) {
      setStore(localStore());
      return;
    }
    sb.auth.getUser().then(({ data }) => setUser(data.user ?? null));
    const { data: sub } = sb.auth.onAuthStateChange((_e, session) => setUser(session?.user ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const sb = getSupabase();
    if (sb && user) {
      setStore(cloudStore(sb, user.id));
      setLocalPending(localAll().length);
    } else setStore(localStore());
  }, [user]);

  const refresh = useCallback(async () => {
    if (!store) return;
    try {
      setClips(await store.list());
    } catch (e) {
      say("No se pudieron cargar los clips: " + (e as Error).message);
    }
  }, [store, say]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Link compartido de la app: /?v=ID&s=10&e=40
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const v = q.get("v");
    if (q.get("auth_error")) say("El link del correo venció. Pide otro.");
    if (v && /^[\w-]{11}$/.test(v)) {
      const s = Number(q.get("s") || 0);
      const e = Number(q.get("e") || 0);
      setLink(canonicalUrl(v));
      setStartAt(s);
      setVideoId(v);
      if (e > s) {
        setInicio(s);
        setFin(e);
        setPendingPlay({ s, e });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cargar = (text = link) => {
    const id = parseYouTubeId(text);
    if (!id) {
      say("Ese link no parece de YouTube, mano. Revísalo.");
      return;
    }
    setStartAt(parseStartParam(text));
    setVideoId(id);
    setInicio(null);
    setFin(null);
    setLabel("");
    setEditingId(null);
  };

  const pegar = async () => {
    try {
      const t = await navigator.clipboard.readText();
      setLink(t);
      cargar(t);
    } catch {
      say("Pega el link a mano en la cajita.");
    }
  };

  const dur = yt.duration || Infinity;
  const clamp = (n: number) => Math.max(0, Math.min(dur, Math.round(n * 10) / 10));
  const valido = inicio !== null && fin !== null && fin > inicio;

  const marcarInicio = () => {
    const t = clamp(yt.getTime());
    setInicio(t);
    if (fin !== null && fin <= t) setFin(null);
  };
  const marcarFin = () => {
    const t = clamp(yt.getTime());
    if (inicio !== null && t <= inicio) {
      say("El fin tiene que ir después del inicio.");
      return;
    }
    setFin(t);
  };
  const preset = (n: number) => {
    const s = inicio ?? clamp(yt.getTime());
    setInicio(s);
    setFin(clamp(s + n));
  };

  const probar = () => {
    if (!valido) return;
    yt.playSegment(inicio!, fin!, repetir, "editor");
  };

  const guardar = async () => {
    if (!store || !videoId || !valido) return;
    const data = {
      video_id: videoId,
      video_url: canonicalUrl(videoId),
      video_title: yt.title || null,
      start_sec: inicio!,
      end_sec: fin!,
      label: label.trim() || null,
    };
    try {
      if (editingId) {
        await store.update(editingId, data);
        say("Clip actualizado ✔");
      } else {
        await store.add(data);
        say("Clip guardado ✔");
      }
      setInicio(null);
      setFin(null);
      setLabel("");
      setEditingId(null);
      refresh();
    } catch (e) {
      say("Error guardando: " + (e as Error).message);
    }
  };

  const editar = (c: Clip) => {
    abrirVideo(c.video_id, c.start_sec);
    setInicio(c.start_sec);
    setFin(c.end_sec);
    setLabel(c.label || "");
    setEditingId(c.id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const borrar = async (c: Clip) => {
    if (!store || !confirm(`¿Borrar "${c.label || "clip"}" (${fmt(c.start_sec)}–${fmt(c.end_sec)})?`)) return;
    try {
      await store.remove(c.id);
      if (editingId === c.id) setEditingId(null);
      refresh();
      say("Clip borrado");
    } catch (e) {
      say("Error borrando: " + (e as Error).message);
    }
  };

  const abrirVideo = (id: string, s: number) => {
    if (id !== videoId) {
      setLink(canonicalUrl(id));
      setStartAt(s);
      setVideoId(id);
    }
  };

  const reproducir = (c: Clip) => {
    if (c.video_id !== videoId || !yt.ready) {
      abrirVideo(c.video_id, c.start_sec);
      setPendingPlay({ s: c.start_sec, e: c.end_sec });
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (yt.segment?.key === c.id) yt.stopSegment();
    else yt.playSegment(c.start_sec, c.end_sec, repetir, c.id);
  };

  const copiar = async (text: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      say(msg);
    } catch {
      prompt("Copia este link:", text);
    }
  };
  const appLink = (c: Clip) =>
    `${window.location.origin}/?v=${c.video_id}&s=${c.start_sec}&e=${c.end_sec}`;

  // Login con link mágico
  const enviarLink = async () => {
    const sb = getSupabase();
    if (!sb || !email.includes("@")) return;
    setSending(true);
    const { error } = await sb.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    setSending(false);
    if (error) say("Error: " + error.message);
    else {
      say("Listo, revisa tu correo y toca el link 📩");
      setShowLogin(false);
    }
  };
  const salir = async () => {
    await getSupabase()?.auth.signOut();
    setUser(null);
    say("Sesión cerrada");
  };
  const subirLocales = async () => {
    if (!store || store.mode !== "cloud") return;
    const rows = localAll();
    try {
      for (const r of rows) {
        await store.add({
          video_id: r.video_id,
          video_url: r.video_url,
          video_title: r.video_title,
          start_sec: r.start_sec,
          end_sec: r.end_sec,
          label: r.label,
        });
      }
      clearLocal();
      setLocalPending(0);
      refresh();
      say(`${rows.length} clips subidos a la nube ✔`);
    } catch (e) {
      say("Error subiendo: " + (e as Error).message);
    }
  };

  const clipsDelVideo = useMemo(
    () => clips.filter((c) => c.video_id === videoId).sort((a, b) => a.start_sec - b.start_sec),
    [clips, videoId]
  );

  const grupos = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const filt = clips.filter(
      (c) =>
        !q ||
        (c.label || "").toLowerCase().includes(q) ||
        (c.video_title || "").toLowerCase().includes(q) ||
        c.video_id.toLowerCase().includes(q)
    );
    const map = new Map<string, { id: string; title: string; items: Clip[] }>();
    for (const c of filt) {
      const g = map.get(c.video_id) || { id: c.video_id, title: c.video_title || "Video sin título", items: [] };
      if (c.video_title) g.title = c.video_title;
      g.items.push(c);
      map.set(c.video_id, g);
    }
    return [...map.values()].map((g) => ({ ...g, items: g.items.sort((a, b) => a.start_sec - b.start_sec) }));
  }, [clips, busqueda]);

  const modo = store?.mode === "cloud" ? "Nube" : "Demo (este teléfono)";

  return (
    <main className="mx-auto w-full max-w-2xl px-3 pb-24 pt-4 sm:px-4">
      {/* Encabezado */}
      <header className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="grid h-10 w-10 place-items-center rounded-xl text-lg font-black text-white" style={{ background: "linear-gradient(135deg,#ff2d55,#ff7a45)" }}>
            ✂
          </div>
          <div>
            <h1 className="text-lg font-extrabold leading-tight">Clips YT</h1>
            <p className="muted text-xs">Modo: {modo}</p>
          </div>
        </div>
        {hasSupabase ? (
          user ? (
            <button className="btn text-xs" onClick={salir} title={user.email || ""}>
              Salir
            </button>
          ) : (
            <button className="btn text-xs" onClick={() => setShowLogin(true)}>
              Entrar
            </button>
          )
        ) : (
          <span className="chip muted">Sin nube</span>
        )}
      </header>

      {localPending > 0 && store?.mode === "cloud" && (
        <div className="card mb-3 flex items-center justify-between gap-2 text-sm">
          <span>Tienes {localPending} clips del modo demo en este teléfono.</span>
          <button className="btn-brand text-xs" onClick={subirLocales}>
            Subir a la nube
          </button>
        </div>
      )}

      {/* Paso 1: link */}
      <section className="card mb-3">
        <p className="mb-2 text-sm font-bold">1 · Pega el link de YouTube</p>
        <div className="flex gap-2">
          <input
            className="input"
            inputMode="url"
            placeholder="https://youtu.be/..."
            value={link}
            onChange={(e) => setLink(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && cargar()}
          />
          <button className="btn-brand shrink-0" onClick={() => cargar()}>
            Cargar
          </button>
        </div>
        <button className="btn mt-2 w-full text-xs" onClick={pegar}>
          Pegar del portapapeles
        </button>
      </section>

      {/* Reproductor */}
      {videoId && (
        <section className="card mb-3 p-2 sm:p-3">
          <div className="relative w-full overflow-hidden rounded-xl bg-black" style={{ aspectRatio: "16 / 9" }}>
            <div ref={yt.hostRef} className="absolute inset-0 [&>iframe]:h-full [&>iframe]:w-full" />
          </div>
          {yt.title && <p className="mt-2 line-clamp-2 px-1 text-sm font-semibold">{yt.title}</p>}
          <div className="muted mt-1 flex items-center justify-between px-1 text-xs">
            <span>
              {fmt(yt.time)} / {fmt(yt.duration)}
            </span>
            {yt.segment && (
              <span className="text-brand">
                ▶ Clip {fmt(yt.segment.start)}–{fmt(yt.segment.end)} {yt.segment.loop ? "(repitiendo)" : ""}
              </span>
            )}
          </div>
          {pendingPlay && yt.ready && (
            <button
              className="btn-brand mt-2 w-full"
              onClick={() => {
                yt.playSegment(pendingPlay.s, pendingPlay.e, repetir, "link");
                setPendingPlay(null);
              }}
            >
              ▶ Reproducir clip {fmt(pendingPlay.s)}–{fmt(pendingPlay.e)}
            </button>
          )}
        </section>
      )}

      {/* Paso 2: editor */}
      {videoId && (
        <section className="card mb-3">
          <p className="mb-3 text-sm font-bold">2 · {editingId ? "Editando clip" : "Marca tu clip"}</p>
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-brand py-4" onClick={marcarInicio} disabled={!yt.ready}>
              Marcar inicio
            </button>
            <button className="btn-brand py-4" onClick={marcarFin} disabled={!yt.ready}>
              Marcar fin
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <TimeField label="Inicio" value={inicio} onChange={setInicio} onSeek={yt.seek} max={dur} />
            <TimeField label="Fin" value={fin} onChange={setFin} onSeek={yt.seek} max={dur} />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="muted text-xs">Duración rápida:</span>
            {[15, 30, 60].map((n) => (
              <button key={n} className="chip" onClick={() => preset(n)} disabled={!yt.ready}>
                {n}s
              </button>
            ))}
            {valido && <span className="muted ml-auto text-xs">Dura {fmt(fin! - inicio!)}</span>}
          </div>

          <input
            className="input mt-3"
            placeholder="Nombre del clip (opcional)"
            value={label}
            maxLength={120}
            onChange={(e) => setLabel(e.target.value)}
          />

          <label className="mt-3 flex cursor-pointer items-center justify-between rounded-xl px-1 text-sm">
            <span>Repetir clip en bucle</span>
            <input
              type="checkbox"
              className="h-5 w-5 accent-[#ff2d55]"
              checked={repetir}
              onChange={(e) => {
                setRepetir(e.target.checked);
                yt.setLoop(e.target.checked);
              }}
            />
          </label>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <button className="btn" onClick={probar} disabled={!valido}>
              ▶ Probar
            </button>
            <button className="btn-brand" onClick={guardar} disabled={!valido}>
              {editingId ? "Guardar cambios" : "Guardar clip"}
            </button>
          </div>
          {editingId && (
            <button
              className="btn mt-2 w-full text-xs"
              onClick={() => {
                setEditingId(null);
                setInicio(null);
                setFin(null);
                setLabel("");
              }}
            >
              Cancelar edición
            </button>
          )}
        </section>
      )}

      {/* Clips de este video */}
      {videoId && (
        <section className="card mb-3">
          <p className="mb-2 text-sm font-bold">Clips de este video ({clipsDelVideo.length})</p>
          {clipsDelVideo.length === 0 ? (
            <p className="muted text-sm">Todavía no hay clips. Marca inicio y fin y dale a Guardar.</p>
          ) : (
            <ul className="space-y-2">
              {clipsDelVideo.map((c, i) => (
                <ClipRow
                  key={c.id}
                  c={c}
                  n={i + 1}
                  playing={yt.segment?.key === c.id}
                  onPlay={() => reproducir(c)}
                  onEdit={() => editar(c)}
                  onDelete={() => borrar(c)}
                  onCopyYT={() => copiar(youtubeShareLink(c.video_id, c.start_sec), "Link de YouTube copiado")}
                  onCopyApp={() => copiar(appLink(c), "Link del clip copiado")}
                />
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Biblioteca */}
      <section className="card">
        <p className="mb-2 text-sm font-bold">Mis clips ({clips.length})</p>
        <input className="input mb-3" placeholder="Buscar por nombre o video…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        {grupos.length === 0 ? (
          <p className="muted text-sm">{clips.length ? "Nada con esa búsqueda." : "Aquí salen todos tus clips, agrupados por video."}</p>
        ) : (
          <div className="space-y-4">
            {grupos.map((g) => (
              <div key={g.id}>
                <button className="mb-2 flex w-full items-center gap-3 text-left" onClick={() => abrirVideo(g.id, g.items[0]?.start_sec || 0)}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={thumb(g.id)} alt="" className="h-12 w-20 shrink-0 rounded-lg object-cover" />
                  <span className="line-clamp-2 text-sm font-semibold">{g.title}</span>
                </button>
                <ul className="space-y-2">
                  {g.items.map((c, i) => (
                    <ClipRow
                      key={c.id}
                      c={c}
                      n={i + 1}
                      playing={yt.segment?.key === c.id}
                      onPlay={() => reproducir(c)}
                      onEdit={() => editar(c)}
                      onDelete={() => borrar(c)}
                      onCopyYT={() => copiar(youtubeShareLink(c.video_id, c.start_sec), "Link de YouTube copiado")}
                      onCopyApp={() => copiar(appLink(c), "Link del clip copiado")}
                    />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      <p className="muted mt-6 text-center text-xs">
        Los clips se guardan como marcas y se reproducen desde YouTube. Esta web no descarga MP4.
      </p>

      {/* Login */}
      {showLogin && (
        <div className="fixed inset-0 z-50 grid place-items-end bg-black/60 p-3 sm:place-items-center" onClick={() => setShowLogin(false)}>
          <div className="card w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <p className="text-base font-bold">Entrar con tu correo</p>
            <p className="muted mb-3 text-sm">Te mandamos un link mágico. Sin contraseña.</p>
            <input className="input" type="email" inputMode="email" autoComplete="email" placeholder="tucorreo@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            <button className="btn-brand mt-3 w-full" onClick={enviarLink} disabled={sending || !email.includes("@")}>
              {sending ? "Enviando…" : "Mandarme el link"}
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed inset-x-0 bottom-5 z-50 mx-auto w-fit max-w-[90vw] rounded-full bg-black/85 px-4 py-2 text-sm text-white shadow-lg">
          {toast}
        </div>
      )}
    </main>
  );
}

function TimeField({
  label,
  value,
  onChange,
  onSeek,
  max,
}: {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  onSeek: (s: number) => void;
  max: number;
}) {
  const [text, setText] = useState("");
  useEffect(() => setText(value === null ? "" : fmt(value) + (value % 1 ? "" : "")), [value]);
  const bump = (d: number) => {
    const v = Math.max(0, Math.min(max, (value ?? 0) + d));
    onChange(v);
    onSeek(v);
  };
  return (
    <div className="rounded-xl p-2" style={{ background: "var(--card2)", border: "1px solid var(--line)" }}>
      <p className="muted mb-1 text-[11px] font-semibold uppercase tracking-wide">{label}</p>
      <input
        className="w-full bg-transparent text-center text-xl font-bold tabular-nums outline-none"
        inputMode="numeric"
        placeholder="--:--"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          const v = parseTime(text);
          if (v === null) setText(value === null ? "" : fmt(value));
          else onChange(Math.max(0, Math.min(max, v)));
        }}
      />
      <div className="mt-1 grid grid-cols-3 gap-1">
        <button className="btn px-1 py-1.5 text-xs" onClick={() => bump(-1)}>
          −1s
        </button>
        <button className="btn px-1 py-1.5 text-xs" onClick={() => value !== null && onSeek(value)} disabled={value === null}>
          Ir
        </button>
        <button className="btn px-1 py-1.5 text-xs" onClick={() => bump(1)}>
          +1s
        </button>
      </div>
    </div>
  );
}

function ClipRow({
  c,
  n,
  playing,
  onPlay,
  onEdit,
  onDelete,
  onCopyYT,
  onCopyApp,
}: {
  c: Clip;
  n: number;
  playing: boolean;
  onPlay: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onCopyYT: () => void;
  onCopyApp: () => void;
}) {
  return (
    <li className="rounded-xl p-2.5" style={{ background: "var(--card2)", border: `1px solid ${playing ? "#ff2d55" : "var(--line)"}` }}>
      <div className="flex items-center gap-2">
        <button className="btn-brand h-10 w-10 shrink-0 p-0" onClick={onPlay} aria-label="Reproducir">
          {playing ? "■" : "▶"}
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{c.label || `Clip ${n}`}</p>
          <p className="muted text-xs tabular-nums">
            {fmt(c.start_sec)} – {fmt(c.end_sec)} · {fmt(c.end_sec - c.start_sec)}
          </p>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-4 gap-1">
        <button className="btn px-1 py-1.5 text-[11px]" onClick={onEdit}>
          Editar
        </button>
        <button className="btn px-1 py-1.5 text-[11px]" onClick={onCopyApp}>
          Link clip
        </button>
        <button className="btn px-1 py-1.5 text-[11px]" onClick={onCopyYT}>
          Link YT
        </button>
        <button className="btn px-1 py-1.5 text-[11px] text-red-500" onClick={onDelete}>
          Borrar
        </button>
      </div>
    </li>
  );
}
