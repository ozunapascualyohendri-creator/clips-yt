"use client";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Clip, NewClip } from "./types";

/** Almacén de clips: Supabase (nube) si hay sesión, o localStorage (modo demo). */
export interface ClipStore {
  mode: "cloud" | "local";
  list(): Promise<Clip[]>;
  add(c: NewClip): Promise<Clip>;
  update(id: string, patch: Partial<NewClip>): Promise<Clip>;
  remove(id: string): Promise<void>;
}

const KEY = "clipsyt.v1";

function uid() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function localStore(): ClipStore {
  const read = (): Clip[] => {
    try {
      return JSON.parse(localStorage.getItem(KEY) || "[]");
    } catch {
      return [];
    }
  };
  const write = (rows: Clip[]) => localStorage.setItem(KEY, JSON.stringify(rows));
  return {
    mode: "local",
    async list() {
      return read();
    },
    async add(c) {
      const row: Clip = { ...c, id: uid(), created_at: new Date().toISOString(), user_id: null };
      write([...read(), row]);
      return row;
    },
    async update(id, patch) {
      const rows = read();
      const i = rows.findIndex((r) => r.id === id);
      if (i < 0) throw new Error("Clip no encontrado");
      rows[i] = { ...rows[i], ...patch };
      write(rows);
      return rows[i];
    },
    async remove(id) {
      write(read().filter((r) => r.id !== id));
    },
  };
}

const num = (r: Clip): Clip => ({ ...r, start_sec: Number(r.start_sec), end_sec: Number(r.end_sec) });

export function cloudStore(sb: SupabaseClient, userId: string): ClipStore {
  return {
    mode: "cloud",
    async list() {
      const { data, error } = await sb.from("clips").select("*").order("created_at", { ascending: true });
      if (error) throw error;
      return (data as Clip[]).map(num);
    },
    async add(c) {
      const { data, error } = await sb.from("clips").insert({ ...c, user_id: userId }).select().single();
      if (error) throw error;
      return num(data as Clip);
    },
    async update(id, patch) {
      const { data, error } = await sb.from("clips").update(patch).eq("id", id).select().single();
      if (error) throw error;
      return num(data as Clip);
    },
    async remove(id) {
      const { error } = await sb.from("clips").delete().eq("id", id);
      if (error) throw error;
    },
  };
}

export function localCount() {
  try {
    return (JSON.parse(localStorage.getItem(KEY) || "[]") as Clip[]).length;
  } catch {
    return 0;
  }
}

export function localAll(): Clip[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
}

export function clearLocal() {
  localStorage.removeItem(KEY);
}
