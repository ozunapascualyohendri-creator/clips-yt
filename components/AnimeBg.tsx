"use client";
import { useEffect, useState } from "react";

const FONDOS = [
  { src: "/bg/anime1.webp", name: "Equipo neón", tint: "#a855f7" },
  { src: "/bg/anime2.webp", name: "Sakura mágico", tint: "#ff5c8a" },
  { src: "/bg/anime3.webp", name: "Héroes galácticos", tint: "#22d3ee" },
  { src: "/bg/anime4.webp", name: "Aventura fantasía", tint: "#f59e0b" },
  { src: "/bg/anime5.webp", name: "Piratas", tint: "#f97316" },
  { src: "/bg/anime6.webp", name: "Guerreros de poder", tint: "#facc15" },
  { src: "/bg/anime7.webp", name: "Hechiceros", tint: "#8b5cf6" },
  { src: "/bg/anime8.webp", name: "Academia de héroes", tint: "#10b981" },
  { src: "/bg/anime9.webp", name: "Ninjas", tint: "#fb923c" },
  { src: "/bg/anime10.webp", name: "Cazadores de demonios", tint: "#38bdf8" },
  { src: "/bg/anime11.webp", name: "Titanes", tint: "#eab308" },
  { src: "/bg/anime12.webp", name: "Fútbol anime", tint: "#3b82f6" },
];

// Fondo estilo anime que va cambiando solo (o lo eliges tú) + pétalos flotando
export default function AnimeBg() {
  const [i, setI] = useState(0);
  const [fijo, setFijo] = useState(false);
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    try {
      const g = localStorage.getItem("clipsyt-fondo");
      if (g !== null && g !== "auto") {
        setI(Number(g) % FONDOS.length);
        setFijo(true);
      }
    } catch {}
  }, []);
  useEffect(() => {
    if (fijo) return;
    const t = setInterval(() => setI((x) => (x + 1) % FONDOS.length), 9000);
    return () => clearInterval(t);
  }, [fijo]);
  useEffect(() => {
    document.documentElement.style.setProperty("--tint", FONDOS[i].tint);
  }, [i]);

  const elegir = (n: number | "auto") => {
    if (n === "auto") setFijo(false);
    else {
      setI(n);
      setFijo(true);
    }
    try {
      localStorage.setItem("clipsyt-fondo", String(n));
    } catch {}
    setAbierto(false);
  };

  // Solo carga el fondo actual, el anterior y el siguiente (más rápido en el teléfono)
  const L = FONDOS.length;
  const cerca = (n: number) => n === i || n === (i + 1) % L || n === (i - 1 + L) % L;

  return (
    <>
      <div className="anime-bg" aria-hidden>
        {FONDOS.map((f, n) => (
          <div key={f.src} className={"anime-layer" + (n === i ? " on" : "")} style={{ backgroundImage: cerca(n) ? `url(${f.src})` : "none", opacity: n === i ? 1 : 0 }} />
        ))}
        <div className="anime-shade" />
        <div className="petals">
          {Array.from({ length: 8 }).map((_, n) => (
            <span key={n} style={{ left: `${(n * 7.3) % 100}%`, animationDelay: `${(n * 1.7) % 12}s`, animationDuration: `${10 + (n % 5) * 2}s` }} />
          ))}
        </div>
      </div>
      <button className="fondo-btn" onClick={() => setAbierto((v) => !v)} aria-label="Cambiar fondo">
        🎨
      </button>
      {abierto && (
        <div className="fondo-menu glass">
          <p className="mb-2 text-xs font-bold">Elige tu fondo</p>
          <div className="grid max-h-[55vh] grid-cols-2 gap-2 overflow-y-auto">
            {FONDOS.map((f, n) => (
              <button
                key={f.src}
                onClick={() => elegir(n)}
                className="fondo-thumb"
                style={{ backgroundImage: `url(${f.src})`, outline: fijo && n === i ? `2px solid ${f.tint}` : "none" }}
              >
                <span>{f.name}</span>
              </button>
            ))}
          </div>
          <button className="btn mt-2 w-full py-1.5 text-xs" onClick={() => elegir("auto")}>
            🔄 Que cambie solo {!fijo && "✔"}
          </button>
        </div>
      )}
    </>
  );
}
