// Creador de prompts del 🎬 video IA (sin React, para poder probarlo aparte). Todo por reglas, gratis.
export const ESTILOS: Record<string, { es: string; en: string; neg: string }> = {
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

export const PLANOS: Record<string, { es: string; en: string }> = {
  general: { es: "Plano general", en: "wide establishing shot" },
  medio: { es: "Plano medio", en: "medium shot" },
  primer: { es: "Primer plano", en: "close-up shot" },
  lenta: { es: "Cámara lenta", en: "medium shot in slow motion" },
  travelling: { es: "Travelling (la cámara avanza)", en: "smooth tracking shot moving forward" },
};

// Diccionario corto para pasar la idea al inglés (lo que no conoce lo deja en español; Flow entiende los dos)
export const GLOSARIO_TXT: [string, string][] = [
  ["mujer coreana", "Korean woman"],
  ["hombre coreano", "Korean man"],
  ["coreana|coreano", "Korean"],
  ["de (\\d{1,2}) años", "$1 years old"],
  ["cabello largo oscuro ondulado", "long dark wavy hair"],
  ["cabello negro peinado hacia atrás", "black slicked-back hair"],
  ["cabello|pelo", "hair"],
  ["peinado hacia atrás", "slicked back"],
  ["vestido elegante color crema", "elegant cream-colored dress"],
  ["vestido", "dress"],
  ["traje gris oscuro", "dark grey suit"],
  ["traje", "suit"],
  ["color crema", "cream-colored"],
  ["gris oscuro", "dark grey"],
  ["elegante", "elegant"],
  ["ambiente", "atmosphere"],
  ["entrada de un hotel de lujo|entrada del hotel", "entrance of a luxury hotel"],
  ["hotel de lujo", "luxury hotel"],
  ["durante la noche|por la noche", "at night"],
  ["iluminación cálida", "warm lighting"],
  ["ambiente elegante", "elegant atmosphere"],
  ["entra al hotel|entra en el hotel", "walks into the hotel"],
  ["llevando un pequeño regalo", "carrying a small wrapped gift box"],
  ["un pequeño regalo|un regalo", "a small gift"],
  ["se detiene al ver a", "stops when she sees"],
  ["abrazando a otra mujer", "hugging another woman"],
  ["su sonrisa desaparece", "her smile fades"],
  ["sonrisa desaparece", "smile fades"],
  ["se acerca lentamente", "slowly walks closer"],
  ["la cámara enfoca", "the camera focuses on"],
  ["los ojos llorosos de", "the teary eyes of"],
  ["ojos llorosos", "teary eyes"],
  ["la mira con frialdad", "looks at her coldly"],
  ["lo mira con frialdad", "looks at him coldly"],
  ["con frialdad", "coldly"],
  ["llorando|llora", "crying"],
  ["sonriendo|sonríe", "smiling"],
  ["abrazando|abraza", "hugging"],
  ["mira a|mirando a", "looks at"],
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
export const GLOSARIO: [RegExp, string][] = GLOSARIO_TXT.map(([p, en]) => [new RegExp(`(?<![\\p{L}])(?:${p})(?![\\p{L}])`, "giu"), en]);

export function alIngles(t: string) {
  let s = t.trim();
  for (const [re, en] of GLOSARIO) s = s.replace(re, en);
  s = s.replace(/[¿¡]/g, "");
  return s;
}

export const PASOS15 = [
  { es: "Toma 1: abre la escena y presenta al personaje", en: "opening: establish the scene and introduce the character", cam: "" },
  { es: "Toma 2: la acción principal sigue", en: "the main action continues, same character, same place", cam: "medium shot, gentle handheld movement" },
  { es: "Toma 3: reacción y cierre", en: "ending: close reaction and final beat, same character, same place", cam: "close-up, slow push-in, then hold" },
];
export const PASOS30 = [
  PASOS15[0],
  { es: "Toma 2: empieza la acción", en: "the action begins, same character, same place", cam: "medium shot, gentle handheld movement" },
  { es: "Toma 3: detalle de las manos / el objeto", en: "detail insert of the hands and the key object, same scene", cam: "macro close-up detail shot" },
  { es: "Toma 4: otro ángulo de la misma acción", en: "the same action from a side angle, same character, same place", cam: "over-the-shoulder side angle, slow pan" },
  { es: "Toma 5: reacción en primer plano", en: "close reaction of the character's face, same lighting", cam: "close-up, slow push-in" },
  { es: "Toma 6: cierre, la cámara se aleja", en: "ending: final wide moment, same character, same place", cam: "wide shot, slow dolly out" },
];


export type Personaje = { nombre: string; desc: string };
export type Linea = { nombre: string; texto: string };
export type Guion = { personajes: Personaje[]; escenario: string; accion: string[]; dialogo: Linea[]; notas: string[] };

const SECC = /(PERSONAJES?|ESCENARIO|LUGAR|ACCI[OÓ]N|DI[AÁ]LOGOS?)\s*:/gi;

// Lee un prompt tipo guion (PERSONAJES / ESCENARIO / ACCIÓN / DIÁLOGO). Si no tiene esas partes devuelve null.
export function leerGuion(t: string): Guion | null {
  const txt = (t || "").replace(/\r/g, "");
  const marcas = [...txt.matchAll(SECC)];
  if (marcas.length < 2) return null;
  const partes: Record<string, string> = {};
  marcas.forEach((m, i) => {
    const k = m[1].toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/S$/, "");
    const fin = i + 1 < marcas.length ? (marcas[i + 1].index as number) : txt.length;
    partes[k] = ((partes[k] ? partes[k] + " " : "") + txt.slice((m.index as number) + m[0].length, fin)).trim();
  });
  const personajes: Personaje[] = [];
  for (const m of (partes.PERSONAJE || "").matchAll(/(?:^|[\n.]\s*)(?:C\d+\s+)?([A-ZÁÉÍÓÚÑ][\wáéíóúñ-]*(?:\s+[A-ZÁÉÍÓÚÑ][\wáéíóúñ-]*){0,3})\s*:\s*([^\n]+?)(?=(?:\.\s*(?:C\d+\s+)?[A-ZÁÉÍÓÚÑ][\wáéíóúñ-]*(?:\s+[A-ZÁÉÍÓÚÑ][\wáéíóúñ-]*){0,3}\s*:)|\n|$)/g)) {
    personajes.push({ nombre: m[1].trim(), desc: m[2].trim().replace(/\.$/, "") });
  }
  const dialogo: Linea[] = [];
  let resto = partes.DIALOGO || "";
  for (const m of resto.matchAll(/([A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ-]{0,30})\s*:\s*["“«]([^"”»]{1,200})["”»]/g)) {
    dialogo.push({ nombre: m[1].toUpperCase(), texto: m[2].replace(/\s+/g, " ").trim() });
  }
  resto = resto.replace(/([A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ-]{0,30})\s*:\s*["“«][^"”»]{1,200}["”»]/g, " ").trim();
  const frases = (s: string) => s.split(/(?<=[.!?])\s+/).map((x) => x.trim().replace(/\.$/, "")).filter((x) => x.length > 2);
  const notas = frases(resto).filter((x) => !/actuaci[oó]n|movimientos|exageraci/i.test(x));
  const accion = frases(partes.ACCION || "");
  const escenario = (partes.ESCENARIO || partes.LUGAR || "").trim().replace(/\.$/, "");
  return { personajes, escenario, accion, dialogo, notas };
}

// Quién habla: busca el personaje cuyo nombre corto coincide (SEO-YEON ↔ Han Seo-yeon)
function quien(g: Guion, nom: string) {
  const n = nom.toLowerCase();
  return g.personajes.find((p) => p.nombre.toLowerCase().includes(n)) || null;
}
const corto = (nombre: string) => nombre.split(/\s+/).slice(-1)[0];

// Reparte la acción, el diálogo (solo como actuación: la IA gratis no tiene voz) y las notas en las tomas.
export function beatsGuion(g: Guion, n: number): string[] {
  const linea = (l: Linea) => {
    const p = quien(g, l.nombre);
    const nom = p ? corto(p.nombre) : l.nombre;
    return `${nom} ${/\?\s*$/.test(l.texto) ? "asks, confused and hurt" : "speaks seriously, restrained emotion"}`;
  };
  let ult = g.personajes[0] ? corto(g.personajes[0].nombre) : "";
  const conSujeto = g.accion.map((a) => {
    const inicio = g.personajes.map((p) => corto(p.nombre)).find((c) => a.toLowerCase().startsWith(c.toLowerCase()));
    if (inicio) {
      ult = inicio;
      return alIngles(a);
    }
    if (!ult) return alIngles(a);
    if (/^su\s/i.test(a)) return alIngles(`${ult}'s ${a.slice(3)}`);
    return alIngles(`${ult} ${a.charAt(0).toLowerCase()}${a.slice(1)}`);
  });
  const items: string[] = [...conSujeto, ...g.dialogo.map(linea), ...g.notas.map(alIngles)];
  if (!items.length) return Array(n).fill("");
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const a = Math.floor((i * items.length) / n);
    const b = Math.max(a + 1, Math.floor(((i + 1) * items.length) / n));
    out.push(items.slice(a, Math.min(b, items.length)).join("; ") || items[Math.min(a, items.length - 1)]);
  }
  return out;
}

const CAM30 = ["wide establishing shot, slow tracking forward", "medium shot, gentle handheld movement", "medium close-up, slow push-in", "over-the-shoulder angle, slow pan", "close-up on the face, slow push-in", "close-up, then slow dolly out"];
const CAM15 = ["wide establishing shot, slow tracking forward", "medium shot, gentle handheld movement", "close-up, slow push-in, then hold"];

export function tomasGuion(g: Guion, o: { estilo: string; aspect: string; seg: number }) {
  const st = ESTILOS[o.estilo] || ESTILOS.realista;
  const n = o.seg === 30 ? 6 : 3;
  const beats = beatsGuion(g, n);
  const formato = o.aspect === "9:16" ? "vertical 9:16 framing" : "horizontal 16:9 framing";
  const noche = /noche|night/i.test(g.escenario);
  const pers = g.personajes.length
    ? "Characters: " + g.personajes.map((p) => `"${p.nombre}", ${alIngles(p.desc)}`).join("; ") + "."
    : "";
  const cams = n === 6 ? CAM30 : CAM15;
  return beats.map((b, i) => {
    const parte = (beat: string) =>
      [
        `Shot ${i + 1} of ${n}, one continuous scene, ~5 s.`,
        `Style: ${st.en}.`,
        pers,
        g.escenario && `Scene: ${alIngles(g.escenario)}${noche ? ", nighttime, dark night outside, warm interior lights" : ""}.`,
        beat && `Beat: ${beat}.`,
        `Camera: ${cams[i]}, ${formato}.`,
        "Natural acting, same characters, outfits, place and time in every shot.",
        `Avoid: text, watermark, distorted faces, extra fingers, ${st.neg}.`,
      ]
        .filter(Boolean)
        .join(" ");
    // el worker corta en 900 letras: si se pasa, se acorta el momento, nunca la cámara ni el estilo
    let en = parte(b);
    if (en.length > 900) en = parte(b.slice(0, Math.max(40, b.length - (en.length - 900) - 1)).trim() + "…");
    const es = `Toma ${i + 1} de ${n} (~5 s, misma escena). ${g.escenario ? "Lugar: " + g.escenario + ". " : ""}${b ? "Qué pasa: " + b : ""}`;
    return { en, es };
  });
}
