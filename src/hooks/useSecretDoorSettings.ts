import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface SecretDoorSettings {
  timer_seconds: number;
  background_url: string | null;
  music_enabled: boolean;
  impulse_speed: number;
  impulse_color: string;
  impulse_enabled: boolean;
  impulse_mode: "smooth" | "linear" | "pulse";
}

const DEFAULTS: SecretDoorSettings = {
  timer_seconds: 60,
  background_url: null,
  music_enabled: true,
  impulse_speed: 4,
  impulse_color: "#ffffff",
  impulse_enabled: true,
  impulse_mode: "smooth",
};

export function useSecretDoorSettings() {
  const [settings, setSettings] = useState<SecretDoorSettings>(DEFAULTS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from("secret_door_public_settings" as any)
      .select("timer_seconds, background_url, music_enabled, impulse_speed, impulse_color, impulse_enabled, impulse_mode")
      .limit(1)
      .single()
      .then(({ data }) => {
        if (data) {
          const d = data as any;
          setSettings({
            timer_seconds: d.timer_seconds ?? DEFAULTS.timer_seconds,
            background_url: d.background_url ?? null,
            music_enabled: d.music_enabled ?? true,
            impulse_speed: Number(d.impulse_speed ?? DEFAULTS.impulse_speed),
            impulse_color: d.impulse_color ?? DEFAULTS.impulse_color,
            impulse_enabled: d.impulse_enabled ?? true,
            impulse_mode: (d.impulse_mode as any) ?? DEFAULTS.impulse_mode,
          });
        }
        setLoading(false);
      });
  }, []);

  return { settings, loading };
}

export interface SecretDoorFile {
  id: string;
  file_name: string;
  file_url: string;
  file_size: number;
}

export async function verifySecretDoorAdminAccess(): Promise<boolean> {
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return false;
    const role = await supabase.rpc("has_role", {
      _user_id: data.user.id,
      _role: "admin",
    });
    return !role.error && role.data === true;
  } catch {
    return false;
  }
}

const SECRET_DOOR_PASS_KEY = "secret-door-pass";

export type SecretSector =
  | { status: "open"; quadrants: Record<string, string | null>; files: SecretDoorFile[] }
  | { status: "locked" }
  | { status: "error" };

/** The server decides whether this visitor may see the sector; the page never reads its content directly. */
export async function loadSecretSector(): Promise<SecretSector> {
  try {
    const pass = sessionStorage.getItem(SECRET_DOOR_PASS_KEY) ?? undefined;
    const { data, error } = await supabase.functions.invoke("secret-door-content", { body: { pass } });
    if (error) return { status: "error" };
    if (data?.allowed !== true) return { status: "locked" };
    const rows = (data.quadrants ?? []) as { id: string; html_content: string | null }[];
    return { status: "open", quadrants: Object.fromEntries(rows.map((q) => [q.id, q.html_content])), files: (data.files ?? []) as SecretDoorFile[] };
  } catch {
    return { status: "error" };
  }
}

export async function verifySecretCode(code: string): Promise<{ valid: boolean }> {
  try {
    const { data, error } = await supabase.functions.invoke("verify-secret-code", {
      body: { code },
    });
    if (error) return { valid: false };
    if (data?.valid === true) {
      if (typeof data.pass === "string") sessionStorage.setItem(SECRET_DOOR_PASS_KEY, data.pass);
      return { valid: true };
    }
    return { valid: false };
  } catch {
    return { valid: false };
  }
}
