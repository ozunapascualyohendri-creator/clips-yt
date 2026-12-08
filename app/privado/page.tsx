"use client";
import { useState } from "react";

export default function Privado() {
  const [k, setK] = useState("");
  const mal = typeof window !== "undefined" && window.location.search.includes("mal=1");
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-4xl">🔒</p>
      <h1 className="text-xl font-bold">Clips YT es privada</h1>
      <p className="muted text-sm">Esta página es solo para su dueño. Escribe tu clave para entrar.</p>
      {mal && <p className="text-sm text-red-500">Esa clave no es. Inténtalo otra vez.</p>}
      <input
        className="input w-full text-center tracking-widest"
        placeholder="Tu clave"
        type="password"
        inputMode="numeric"
        autoComplete="current-password"
        value={k}
        onChange={(e) => setK(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && k.trim() && (window.location.href = "/?llave=" + encodeURIComponent(k.trim()))}
      />
      <button className="btn-brand w-full py-2" onClick={() => k.trim() && (window.location.href = "/?llave=" + encodeURIComponent(k.trim()))}>
        Entrar
      </button>
    </main>
  );
}
