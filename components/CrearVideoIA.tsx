"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ESTILOS, PLANOS, PASOS15, PASOS30, alIngles, leerGuion, tomasGuion, type Personaje } from "@/lib/promptIA";

// 🎬 Crear video con IA + ✍️ Creador de prompts (estilo Google Flow). Todo por reglas, gratis, sin IA de pago.
// Si GENERAR_GRATIS es false solo se muestra el creador de prompts (para copiar a Google Flow).
export const GENERAR_GRATIS = true;


// 🗣️ Voces de ElevenLabs (español) para elegir por personaje. Ids sacados de la lista de voces de ElevenLabs.
const VOCES: { id: string; n: string; g: "f" | "m" }[] = [
  { id: "IeiHyO4UwOOUdKQ0HSDK", n: "Diana · mujer, acento dominicano", g: "f" },
  { id: "ns0NIIHj91pPryigxWWq", n: "Nani · mujer, colombiana", g: "f" },
  { id: "WJqhBAMSmJW0hODSMMUR", n: "Zuleika · mujer, latina", g: "f" },
  { id: "hHNruO13VajBe7AkSgib", n: "Diego · hombre, latino", g: "m" },
  { id: "M2kKqApYXGJGBf6TR37c", n: "Mangú · hombre, dominicano", g: "m" },
  { id: "z6vu4JkXfzngnDkZNXOu", n: "Rodríguez · hombre, mexicano", g: "m" },
];
const KEY_VOCES = "clipsyt_voces_v1";
type Job = { id: string; status: "pending" | "processing" | "done" | "error"; file_url: string | null; error: string | null };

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
  const [vocesOn, setVocesOn] = useState(false);
  const [amb, setAmb] = useState("auto"); // v36 🌃 sonido de ambiente original (gratis y monetizable)
  const [vozDe, setVozDe] = useState<Record<string, string>>({});

  useEffect(() => {
    try {
      setPers(JSON.parse(localStorage.getItem(KEY) || "[]"));
    } catch {
      setPers([]);
    }
    try {
      setVozDe(JSON.parse(localStorage.getItem(KEY_VOCES) || "{}"));
    } catch {
      setVozDe({});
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

  // Si la idea viene como guion (PERSONAJES / ESCENARIO / ACCIÓN / DIÁLOGO) se arma toma por toma desde el guion
  const guion = useMemo(() => leerGuion(idea), [idea]);
  const hablan = useMemo(() => [...new Set((guion?.dialogo || []).map((l) => l.nombre))], [guion]);
  const letrasVoz = (guion?.dialogo || []).reduce((n, l) => n + l.texto.length, 0);
  const vozPara = (nom: string) => {
    if (vozDe[nom]) return vozDe[nom];
    const p = guion?.personajes.find((x) => x.nombre.toLowerCase().includes(nom.toLowerCase()));
    const mujer = p ? /mujer|chica|señora|niña/i.test(p.desc) : nom.endsWith("A");
    return mujer ? VOCES[0].id : VOCES[3].id;
  };
  const elegirVoz = (nom: string, id: string) => {
    const nv = { ...vozDe, [nom]: id };
    setVozDe(nv);
    try {
      localStorage.setItem(KEY_VOCES, JSON.stringify(nv));
    } catch {
      /* sin espacio */
    }
  };

  const tomas = useMemo(() => {
    if (guion) return tomasGuion(guion, { estilo, aspect, seg });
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
  }, [idea, guion, estilo, plano, aspect, seg, pers, pi]);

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
        body: JSON.stringify({
          shots: tomas.map((t) => t.en),
          seg,
          aspect,
          nombre: idea.split("\n")[0].slice(0, 60) || "Video IA",
          voces_on: vocesOn && hablan.length > 0,
          dialogo: vocesOn ? idea : "",
          voces: vocesOn ? Object.fromEntries(hablan.map((h) => [h, vozPara(h)])) : {},
          amb,
          idea: idea.slice(0, 300),
        }),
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
            maxLength={1500}
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
            placeholder="Tu idea. Ej: un viejo dominicano jugando dominó bajo un árbol de mango al atardecer. También puedes pegar un guion con PERSONAJES:, ESCENARIO:, ACCIÓN: y DIÁLOGO:"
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

          {GENERAR_GRATIS && idea.trim() && (
            <div className="rounded-lg p-2" style={{ border: "1px solid var(--line)" }}>
              {guion && <p className="mb-1 text-[10px]">📜 Leí tu guion: {guion.personajes.length} personajes, {guion.dialogo.length} líneas de diálogo.</p>}
              {!job || job.status === "error" ? (
                <div>
                  {hablan.length > 0 && (
                    <div className="mb-2">
                      <label className="flex items-center gap-2 text-[11px] font-semibold">
                        <input type="checkbox" checked={vocesOn} onChange={(e) => setVocesOn(e.target.checked)} />
                        🗣️ Voces ElevenLabs (dice el DIÁLOGO)
                      </label>
                      {vocesOn && (
                        <div className="mt-1 space-y-1">
                          {hablan.map((h) => (
                            <label key={h} className="flex items-center gap-1 text-[11px]">
                              <span className="w-20 shrink-0 truncate font-semibold">{h}</span>
                              <select className="input py-1 text-[11px]" value={vozPara(h)} onChange={(e) => elegirVoz(h, e.target.value)}>
                                {VOCES.map((v) => (
                                  <option key={v.id} value={v.id}>
                                    {v.n}
                                  </option>
                                ))}
                              </select>
                            </label>
                          ))}
                          <p className="muted text-[10px]">
                            Gasta ~{letrasVoz} créditos de ElevenLabs (1 por letra; el plan gratis trae ~10.000 al mes). Los labios NO se mueven
                            con la voz: el video IA no tiene bocas sincronizadas. Con el plan gratis estas voces NO se pueden monetizar (sin
                            licencia comercial y hay que dar crédito a ElevenLabs).
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                  <div className="mb-2">
                    <p className="mb-1 text-[11px] font-semibold">🌃 Sonido de ambiente (gratis, se puede monetizar)</p>
                    <div className="grid grid-cols-3 gap-1">
                      {([
                        ["auto", "Automático"],
                        ["hotel", "Hotel de noche"],
                        ["lluvia", "Lluvia"],
                        ["ciudad", "Calle / ciudad"],
                        ["triste", "Música triste"],
                        ["no", "Sin ambiente"],
                      ] as const).map(([k, n]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setAmb(k)}
                          className={"rounded-lg px-1 py-1 text-[10px] font-bold " + (amb === k ? "btn-brand" : "btn")}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                    <p className="muted mt-0.5 text-[10px]">
                      Sonidos hechos por Muse (no tienen derechos de otro). Va bajito debajo de las voces. «Automático» lo escoge por tu idea
                      (lluvia, calle, llanto…).
                    </p>
                    <label className="mt-1.5 flex items-center gap-2 text-[11px]" style={{ opacity: 0.5 }}>
                      <input type="checkbox" checked={false} disabled readOnly />
                      👄 Labios que se mueven con la voz — todavía no
                    </label>
                    <p className="muted text-[10px]">
                      Ya está preparado (LatentSync gratis), pero falta un permiso de conexión para ese servidor. Cuando esté, se prende aquí.
                    </p>
                  </div>
                  <button type="button" className="btn-brand w-full py-2 text-xs" onClick={generar}>
                    🎬 Generar video ({seg} s{vocesOn && hablan.length ? ", con voces" : ""}{amb !== "no" ? " + ambiente" : vocesOn && hablan.length ? "" : ", sin audio"})
                  </button>
                </div>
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
                <p className="text-[11px]">⏳ {pm ? `${pm[1]}% · ${pm[2]}` : "En la fila…"} — cada toma tarda como 20 s a 1 min si el generador gratis está libre.</p>
              )}
              {err && <p className="mt-1 text-[11px] text-red-500">{err}</p>}
              <p className="muted mt-1 text-[10px]">
                Gratis con IA abierta (LTX-Video) en tu cuenta de Hugging Face. Límite gratis: unas 6 tomas al día (medido el 8 dic: 1 video de 30 s
                o 2 de 15 s), se recarga a las ~24 h. Si se acaba a mitad, las tomas hechas se guardan y con ⏭️ Continuar mañana sigue donde quedó.
                El video sale sin sonido (salvo las voces de ElevenLabs si las activas) y la IA gratis no siempre sigue la historia al pie de la letra.
              </p>
            </div>
          )}
          {idea.trim() && (
            <FlowBoton
              shots={tomas.map((t) => t.en)}
              seg={seg}
              aspect={aspect}
              personajes={guion ? guion.personajes.map((p) => `${p.nombre}: ${p.desc}`).join("\n") : pi >= 0 && pers[pi] ? `${pers[pi].nombre}: ${pers[pi].desc}` : ""}
              dialogo={guion ? guion.dialogo.map((l) => `${l.nombre}: "${l.texto}"`).join("\n") : ""}
              idea={idea}
            />
          )}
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

        </div>
      )}
    </section>
  );
}

// 🎬 Google Flow (gratis con la cuenta de Google del dueño): deja el pedido en la fila y Muse lo hace en Flow.
function FlowBoton(props: { shots: string[]; seg: number; aspect: string; personajes: string; dialogo: string; idea: string }) {
  const [job, setJob] = useState<Job | null>(null);
  const [err, setErr] = useState("");
  const timer = useRef<number | null>(null);
  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);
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
              if (j.status === "error") setErr(j.error || "Muse no pudo hacerlo en Flow.");
              return;
            }
          }
        } catch {
          /* reintenta */
        }
      }
      if (Date.now() - t0 > 24 * 3600e3) return;
      timer.current = window.setTimeout(vuelta, 15000);
    };
    timer.current = window.setTimeout(vuelta, 3000);
  };
  const pedir = async () => {
    setErr("");
    setJob(null);
    try {
      const r = await fetch("/api/flow", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...props, nombre: props.idea.split("\n")[0].slice(0, 60) || "Video Flow" }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Error");
      setJob(j);
      poll(j.id);
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const pm = job && job.status !== "done" ? /^(\d{1,3})\|(.*)$/.exec(job.error || "") : null;
  return (
    <div className="mt-2 rounded-lg p-2" style={{ border: "1px solid var(--line)" }}>
      {!job || job.status === "error" ? (
        <button type="button" className="btn w-full py-2 text-xs" onClick={pedir}>
          🎬 Generar con Google Flow (calidad alta, con voz y sonido)
        </button>
      ) : job.status === "done" && job.file_url ? (
        <div>
          <p className="mb-1 text-xs font-semibold">✅ Listo, hecho en Google Flow</p>
          {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
          <video src={job.file_url} controls playsInline className="w-full rounded-lg" style={{ maxHeight: "60vh", background: "#000" }} />
          <a className="btn-brand mt-1 block w-full py-2 text-center text-xs" href={job.file_url} target="_blank" rel="noreferrer">
            📁 Abrir / guardar
          </a>
        </div>
      ) : (
        <p className="text-[11px]">⏳ {pm ? pm[2] : job.status === "processing" ? "🎬 Generando en Google Flow…" : "Esperando a Muse…"}</p>
      )}
      {err && <p className="mt-1 text-[11px] text-red-500">{err}</p>}
      <p className="muted mt-1 text-[10px]">
        Lo hace Muse en Google Flow con tu cuenta de Google (no se paga nada): usa tus créditos gratis de Flow (50 al día, más o menos 5
        tomas de 8 s, por confirmar). Tarda minutos, no segundos, y a veces Google te pide confirmar el inicio de sesión en tu teléfono.
        Cuando esté listo aparece aquí.
      </p>
    </div>
  );
}
