"use client";
import { useEffect, useMemo, useRef, useState } from "react";

// 🎬 Crear video con IA + ✍️ Creador de prompts (estilo Google Flow). Todo por reglas, gratis, sin IA de pago.
// Si GENERAR_GRATIS es false solo se muestra el creador de prompts (para copiar a Google Flow).
export const GENERAR_GRATIS = false;

type Personaje = { nombre: string; desc: string };
type Job = { id: string; status: "pending" | "processing" | "done" | "error"; file_url: string | null; error: string | null };

const ESTILOS: Record<string, { es: string; en: string; neg: string }> = {
  realista: {
    es: "Realista cinematográfico, como película, luz natural, textura de piel real, profundidad de campo",
    en: "Photorealistic cinematic live-action footage, natural light, realistic skin texture, shallow depth of field, 35mm film look, high detail",
    neg: "cartoon, anime, CGI look, plastic skin",
  },
  anime: {
    es: "Anime japonés de alta calidad, líneas limpias, colores vivos, sombreado cel",
    en: "High-quality Japanese anime style, clean line art, vibrant colors, cel shading, detailed background painting",
    neg: "photorealistic, 3D render, live action",
  },
  stickman: {
    es: "Animación 2D de stickman (monito de palitos), fondo blanco limpio, trazo negro grueso, movimiento fluido",
    en: "2D stickman animation, simple black stick figures with round heads, thick clean black lines, flat clean background, smooth fluid motion, minimalist",
    neg: "realistic humans, detailed faces, 3D, photorealistic",
  },
  cavernicola: {
    es: "Comedia animada 3D de cavernícolas, estilo película familiar, expresiones exageradas, colores cálidos",
    en: "3D animated family comedy style, cavemen characters with exaggerated expressions, prehistoric setting, warm colors, Pixar-like lighting, comedic timing",
    neg: "photorealistic gore, horror, dark",
  },
};

const PLANOS: Record<string, { es: string; en: string }> = {
  general: { es: "Plano general", en: "wide establishing shot" },
  medio: { es: "Plano medio", en: "medium shot" },
  primer: { es: "Primer plano", en: "close-up shot" },
  lenta: { es: "Cámara lenta", en: "medium shot in slow motion" },
  travelling: { es: "Travelling (la cámara avanza)", en: "smooth tracking shot moving forward" },
};

// Diccionario corto para pasar la idea al inglés (lo que no conoce lo deja en español; Flow entiende los dos)
const GLOSARIO_TXT: [string, string][] = [
  ["un viejo|un anciano|un señor mayor", "an elderly man"],
  ["una vieja|una anciana|una señora mayor", "an elderly woman"],
  ["un hombre|un tipo|un señor", "a man"],
  ["una mujer|una señora|una muchacha", "a woman"],
  ["un niño|un muchachito", "a boy"],
  ["una niña", "a girl"],
  ["dominicano", "Dominican"],
  ["dominicana", "Dominican"],
  ["jugando dominó|jugando domino", "playing dominoes"],
  ["jugando béisbol|jugando pelota", "playing baseball"],
  ["bailando bachata", "dancing bachata"],
  ["bailando merengue", "dancing merengue"],
  ["bailando", "dancing"],
  ["corriendo", "running"],
  ["caminando", "walking"],
  ["hablando", "talking"],
  ["riendo|riéndose", "laughing"],
  ["llorando", "crying"],
  ["cocinando", "cooking"],
  ["comiendo", "eating"],
  ["peleando", "fighting"],
  ["bajo un árbol de mango", "under a mango tree"],
  ["árbol de mango", "mango tree"],
  ["bajo", "under"],
  ["un árbol", "a tree"],
  ["al atardecer", "at golden-hour sunset"],
  ["al amanecer", "at sunrise"],
  ["de noche", "at night"],
  ["en la playa", "on a Caribbean beach"],
  ["en un colmado|en el colmado", "in a small Dominican corner store (colmado)"],
  ["en la calle", "on the street"],
  ["en la cocina", "in the kitchen"],
  ["en el campo", "in the countryside"],
  ["en una oficina|en la oficina", "in an office"],
  ["con", "with"],
  ["y", "and"],
  ["su", "his/her"],
  ["perro", "dog"],
  ["gato", "cat"],
  ["motor|motoconcho", "motorcycle taxi"],
  ["lluvia|lloviendo", "rain"],
];
const GLOSARIO: [RegExp, string][] = GLOSARIO_TXT.map(([p, en]) => [new RegExp(`(?<![\\p{L}])(?:${p})(?![\\p{L}])`, "giu"), en]);

function alIngles(t: string) {
  let s = t.trim();
  for (const [re, en] of GLOSARIO) s = s.replace(re, en);
  return s;
}

const PASOS15 = [
  { es: "Toma 1: abre la escena y presenta al personaje", en: "opening: establish the scene and introduce the character", cam: "" },
  { es: "Toma 2: la acción principal sigue", en: "the main action continues, same character, same place", cam: "medium shot, gentle handheld movement" },
  { es: "Toma 3: reacción y cierre", en: "ending: close reaction and final beat, same character, same place", cam: "close-up, slow push-in, then hold" },
];
const PASOS30 = [
  PASOS15[0],
  { es: "Toma 2: empieza la acción", en: "the action begins, same character, same place", cam: "medium shot, gentle handheld movement" },
  { es: "Toma 3: detalle de las manos / el objeto", en: "detail insert of the hands and the key object, same scene", cam: "macro close-up detail shot" },
  { es: "Toma 4: otro ángulo de la misma acción", en: "the same action from a side angle, same character, same place", cam: "over-the-shoulder side angle, slow pan" },
  { es: "Toma 5: reacción en primer plano", en: "close reaction of the character's face, same lighting", cam: "close-up, slow push-in" },
  { es: "Toma 6: cierre, la cámara se aleja", en: "ending: final wide moment, same character, same place", cam: "wide shot, slow dolly out" },
];

const KEY = "clipsyt_personajes_v1";

export function CrearVideoIA() {
  const [abierto, setAbierto] = useState(false);
  const [idea, setIdea] = useState("");
  const [estilo, setEstilo] = useState("realista");
  const [plano, setPlano] = useState("medio");
  const [aspect, setAspect] = useState<"9:16" | "16:9">("9:16");
  const [seg, setSeg] = useState<15 | 30>(15);
  const [pers, setPers] = useState<Personaje[]>([]);
  const [pi, setPi] = useState(-1);
  const [nNombre, setNNombre] = useState("");
  const [nDesc, setNDesc] = useState("");
  const [msg, setMsg] = useState("");
  const [job, setJob] = useState<Job | null>(null);
  const [err, setErr] = useState("");
  const timer = useRef<number | null>(null);

  useEffect(() => {
    try {
      setPers(JSON.parse(localStorage.getItem(KEY) || "[]"));
    } catch {
      setPers([]);
    }
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, []);
  const guardarPers = (lista: Personaje[]) => {
    setPers(lista);
    try {
      localStorage.setItem(KEY, JSON.stringify(lista));
    } catch {
      /* sin espacio */
    }
  };

  const tomas = useMemo(() => {
    const st = ESTILOS[estilo];
    const p = pers[pi];
    const ideaEn = alIngles(idea) || "a person in an everyday Dominican scene";
    const personajeEn = p ? `Character "${p.nombre}": ${alIngles(p.desc)} (keep exactly the same face, hair, clothes and colors in every shot)` : "";
    const personajeEs = p ? `Personaje "${p.nombre}": ${p.desc} (misma cara, pelo, ropa y colores en todas las tomas)` : "";
    const pasos = seg === 30 ? PASOS30 : PASOS15;
    const formato = aspect === "9:16" ? "vertical 9:16 framing" : "horizontal 16:9 framing";
    return pasos.map((ps, i) => {
      const cam = i === 0 ? PLANOS[plano].en : ps.cam;
      const en = [
        `Shot ${i + 1} of ${pasos.length}, one continuous scene, ~5 seconds.`,
        `Style: ${st.en}.`,
        personajeEn && personajeEn + ".",
        `Scene: ${ideaEn}. Beat: ${ps.en}.`,
        `Camera: ${cam}, ${formato}, stable composition, subject centered.`,
        estilo === "realista" ? "Lighting: warm natural light, soft shadows, cinematic color grade." : "Lighting: soft, consistent with the previous shot.",
        "Mood: authentic, engaging. Same character, same outfit, same location and same time of day as the other shots.",
        `Avoid: text, subtitles, watermark, logos, extra fingers, distorted faces, flicker, ${st.neg}.`,
      ]
        .filter(Boolean)
        .join(" ");
      const es = [
        `${ps.es} (de ${pasos.length}, ~5 segundos, misma escena).`,
        `Estilo: ${st.es}.`,
        personajeEs && personajeEs + ".",
        `Escena: ${idea.trim() || "una escena dominicana del día a día"}.`,
        `Cámara: ${i === 0 ? PLANOS[plano].es : ps.cam}, formato ${aspect}.`,
        "Mismo personaje, misma ropa, mismo lugar y misma hora que las otras tomas.",
        "Evitar: letras, subtítulos, marcas de agua, logos, dedos de más, caras deformes.",
      ]
        .filter(Boolean)
        .join(" ");
      return { en, es };
    });
  }, [idea, estilo, plano, aspect, seg, pers, pi]);

  const copiar = async (t: string, que: string) => {
    try {
      await navigator.clipboard.writeText(t);
      setMsg(`✅ Copiado: ${que}`);
    } catch {
      setMsg("No se pudo copiar, mantén apretado el texto y cópialo");
    }
    window.setTimeout(() => setMsg(""), 2500);
  };

  const poll = (id: string) => {
    const t0 = Date.now();
    const vuelta = async () => {
      if (!document.hidden) {
        try {
          const r = await fetch(`/api/jobs/${id}`, { cache: "no-store" });
          const j = await r.json();
          if (r.ok) {
            setJob(j);
            if (j.status === "done" || j.status === "error") {
              if (j.status === "error") setErr(j.error || "No se pudo crear el video.");
              return;
            }
          }
        } catch {
          /* reintenta */
        }
      }
      if (Date.now() - t0 > 120 * 60e3) return setErr("Se tardó demasiado. Toca otra vez para seguir.");
      timer.current = window.setTimeout(vuelta, 5000);
    };
    timer.current = window.setTimeout(vuelta, 2000);
  };

  const generar = async () => {
    setErr("");
    setJob(null);
    try {
      const r = await fetch("/api/ia-video", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ shots: tomas.map((t) => t.en), seg, aspect, nombre: idea.slice(0, 60) || "Video IA" }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Error");
      setJob(j);
      poll(j.id);
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  let cap: { title: string; desc: string } | null = null;
  if (job?.status === "done" && (job.error || "").startsWith("CAP|")) {
    try {
      cap = JSON.parse((job.error as string).slice(4));
    } catch {
      cap = null;
    }
  }
  const parcial = (cap?.desc || "").startsWith("IA|parcial");
  const pm = job?.status === "processing" ? /^(\d{1,3})\|(.*)$/.exec(job.error || "") : null;

  const guardarVideo = async () => {
    if (!job?.file_url) return;
    try {
      const b = await (await fetch(job.file_url)).blob();
      const f = new File([b], "video-ia.mp4", { type: "video/mp4" });
      const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
      if (nav.canShare && nav.canShare({ files: [f] })) {
        await nav.share({ files: [f] });
        return;
      }
      const u = URL.createObjectURL(b);
      const a = document.createElement("a");
      a.href = u;
      a.download = "video-ia.mp4";
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(u), 60e3);
    } catch {
      window.open(job.file_url, "_blank");
    }
  };

  const chip = (activo: boolean) => "rounded-lg px-2 py-1 text-[11px] " + (activo ? "btn-brand" : "btn");

  return (
    <section className="card mb-3">
      <button type="button" className="flex w-full items-center justify-between text-left" onClick={() => setAbierto((x) => !x)}>
        <span className="text-sm font-bold">🎬 Crear video con IA</span>
        <span className="muted text-xs">{abierto ? "Cerrar" : "Abrir"}</span>
      </button>
      {abierto && (
        <div className="mt-2 space-y-2">
          <p className="text-xs font-semibold">✍️ Creador de prompts (como Google Flow)</p>
          <textarea
            className="input"
            rows={3}
            maxLength={400}
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
            placeholder="Tu idea. Ej: un viejo dominicano jugando dominó bajo un árbol de mango al atardecer"
          />
          <div>
            <p className="mb-1 text-[11px] font-semibold">Estilo</p>
            <div className="flex flex-wrap gap-1">
              {[
                ["realista", "Realista / cine"],
                ["anime", "Anime"],
                ["stickman", "Stickman 2D"],
                ["cavernicola", "Cavernícola comedia"],
              ].map(([k, n]) => (
                <button key={k} type="button" className={chip(estilo === k)} onClick={() => setEstilo(k)}>
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1 text-[11px] font-semibold">Primera toma</p>
            <div className="flex flex-wrap gap-1">
              {Object.entries(PLANOS).map(([k, v]) => (
                <button key={k} type="button" className={chip(plano === k)} onClick={() => setPlano(k)}>
                  {v.es}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-1">
            <button type="button" className={chip(aspect === "9:16")} onClick={() => setAspect("9:16")}>
              Vertical 9:16
            </button>
            <button type="button" className={chip(aspect === "16:9")} onClick={() => setAspect("16:9")}>
              Horizontal 16:9
            </button>
            <button type="button" className={chip(seg === 15)} onClick={() => setSeg(15)}>
              15 s (3 tomas)
            </button>
            <button type="button" className={chip(seg === 30)} onClick={() => setSeg(30)}>
              30 s (6 tomas)
            </button>
          </div>

          <div className="rounded-lg p-2" style={{ border: "1px dashed var(--line)" }}>
            <p className="mb-1 text-[11px] font-semibold">👤 Personaje fijo (sale igualito en todas las tomas)</p>
            <div className="flex flex-wrap gap-1">
              <button type="button" className={chip(pi === -1)} onClick={() => setPi(-1)}>
                Sin personaje
              </button>
              {pers.map((p, i) => (
                <button key={i} type="button" className={chip(pi === i)} onClick={() => setPi(i)}>
                  {p.nombre}
                </button>
              ))}
            </div>
            {pi >= 0 && pers[pi] && (
              <p className="muted mt-1 text-[10px]">
                {pers[pi].desc}{" "}
                <button
                  type="button"
                  className="underline"
                  onClick={() => {
                    guardarPers(pers.filter((_, j) => j !== pi));
                    setPi(-1);
                  }}
                >
                  Borrar
                </button>
              </p>
            )}
            <input className="input mt-1 py-2" placeholder="Nombre (ej: Don Chepe)" value={nNombre} maxLength={40} onChange={(e) => setNNombre(e.target.value)} />
            <textarea
              className="input mt-1"
              rows={2}
              maxLength={300}
              placeholder="Cómo es: edad, piel, pelo, ropa y colores (ej: 70 años, piel morena, pelo blanco corto, sombrero de paja, guayabera blanca)"
              value={nDesc}
              onChange={(e) => setNDesc(e.target.value)}
            />
            <button
              type="button"
              className="btn mt-1 w-full text-xs"
              disabled={!nNombre.trim() || !nDesc.trim()}
              onClick={() => {
                const lista = [...pers, { nombre: nNombre.trim(), desc: nDesc.trim() }];
                guardarPers(lista);
                setPi(lista.length - 1);
                setNNombre("");
                setNDesc("");
              }}
            >
              💾 Guardar personaje
            </button>
          </div>

          {idea.trim() && (
            <div className="space-y-2">
              <button type="button" className="btn-brand w-full py-2 text-xs" onClick={() => copiar(tomas.map((t, i) => `TOMA ${i + 1}:\n${t.en}`).join("\n\n"), "todas las tomas")}>
                📋 Copiar las {tomas.length} tomas para Google Flow
              </button>
              {tomas.map((t, i) => (
                <div key={i} className="rounded-lg p-2" style={{ background: "var(--card2)", border: "1px solid var(--line)" }}>
                  <p className="mb-1 text-[11px] font-bold">Toma {i + 1}</p>
                  <p className="text-[11px]">{t.en}</p>
                  <p className="muted mt-1 text-[10px]">🇩🇴 {t.es}</p>
                  <div className="mt-1 flex gap-1">
                    <button type="button" className="btn text-[11px]" onClick={() => copiar(t.en, `toma ${i + 1}`)}>
                      Copiar para Google Flow
                    </button>
                    <button type="button" className="btn text-[11px]" onClick={() => copiar(t.es, `toma ${i + 1} en español`)}>
                      Copiar en español
                    </button>
                  </div>
                </div>
              ))}
              <p className="muted text-[10px]">
                Consejo: en Google Flow usa la toma 1, y para las otras usa “extender” o el último cuadro, así el personaje no cambia.
              </p>
            </div>
          )}
          {msg && <p className="text-[11px]">{msg}</p>}

          {GENERAR_GRATIS && idea.trim() && (
            <div className="rounded-lg p-2" style={{ border: "1px solid var(--line)" }}>
              {!job || job.status === "error" ? (
                <button type="button" className="btn-brand w-full py-2 text-xs" onClick={generar}>
                  🎬 Generar video gratis ({seg} s, sin audio)
                </button>
              ) : job.status === "done" && job.file_url ? (
                <div>
                  <p className="mb-1 text-xs font-semibold">{parcial ? "⚠️ " : "✅ "}{cap?.title || "Video listo"}</p>
                  {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
                  <video src={job.file_url} controls playsInline className="w-full rounded-lg" style={{ maxHeight: "60vh", background: "#000" }} />
                  <button type="button" className="btn-brand mt-1 w-full py-2 text-xs" onClick={guardarVideo}>
                    📁 Guardar / compartir
                  </button>
                  {parcial && (
                    <button type="button" className="btn mt-1 w-full text-xs" onClick={generar}>
                      ⏭️ Continuar mañana (sigue desde donde quedó)
                    </button>
                  )}
                </div>
              ) : (
                <p className="text-[11px]">⏳ {pm ? `${pm[1]}% · ${pm[2]}` : "En la fila…"} — cada toma tarda unos minutos.</p>
              )}
              {err && <p className="mt-1 text-[11px] text-red-500">{err}</p>}
              <p className="muted mt-1 text-[10px]">Gratis con IA abierta (LTX-Video). Hay un límite diario gratis; si se acaba, copia las tomas a Google Flow.</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
