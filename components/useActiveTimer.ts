"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { showToast } from "@/components/Toast";
import { useRouter } from "next/navigation";

type ActiveTimer = {
  session_id: string;
  revision: number;
  task: string;
  project_id: string | null;
  running_since: string | null;
  accumulated_ms: number;
};

type Snapshot = {
  timer: ActiveTimer | null;
  server_now: string;
};

type Action = "start" | "pause" | "resume" | "stop";
type StartOptions = {
  p_task?: string;
  p_project_id?: string | null;
  p_entry_id?: string;
};

export function useActiveTimer(userId: string) {
  const [snapshot, setSnapshot] = useState<(Snapshot & { receivedAt: number }) | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);
  const request = useRef(0);
  const pending = useRef(false);
  const previousSession = useRef<string | null>(null);
  const router = useRouter();

  const refresh = useCallback(async () => {
    const current = ++request.current;
    const { data, error } = await createClient().rpc("get_active_timer");
    if (current !== request.current) return;
    setReady(!error);
    if (error) return;

    const result = data as Snapshot;
    const session = result.timer?.session_id ?? null;
    if (previousSession.current && previousSession.current !== session) router.refresh();
    previousSession.current = session;

    const receivedAt = performance.now();
    setTick(receivedAt);
    setSnapshot({ ...result, receivedAt });
  }, [router]);

  useEffect(() => {
    const client = createClient();
    const channel = client
      .channel(`active-timer:${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "active_timers", filter: `user_id=eq.${userId}` },
        () => void refresh(),
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void refresh();
      });

    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    void refresh();
    const fallback = window.setInterval(refreshWhenVisible, 30_000);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    window.addEventListener("focus", refreshWhenVisible);
    window.addEventListener("online", refreshWhenVisible);
    return () => {
      request.current++;
      window.clearInterval(fallback);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      window.removeEventListener("focus", refreshWhenVisible);
      window.removeEventListener("online", refreshWhenVisible);
      void client.removeChannel(channel);
    };
  }, [refresh, userId]);

  const timer = snapshot?.timer ?? null;
  const runningSince = timer?.running_since;
  useEffect(() => {
    if (!runningSince) return;
    const update = () => setTick(performance.now());
    const interval = window.setInterval(update, 250);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", update);
    };
  }, [runningSince]);

  const elapsedTime = (timer?.accumulated_ms ?? 0) + (runningSince && snapshot
    ? Math.max(0, Date.parse(snapshot.server_now) - Date.parse(runningSince) + tick - snapshot.receivedAt)
    : 0);

  const change = useCallback(async (action: Action, options?: StartOptions) => {
    if (!ready || pending.current || (action !== "start" && !timer)) return false;
    pending.current = true;
    setBusy(true);
    try {
      const { error } = await createClient().rpc("change_active_timer", {
        p_action: action,
        ...(action === "start" ? { ...options, p_zone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC" } : {
          p_session_id: timer?.session_id,
          p_revision: timer?.revision,
        }),
      });
      await refresh();
      if (error) {
        showToast(error.message || "No se pudo sincronizar el cronómetro", "error");
        return false;
      }
      return true;
    } catch {
      setReady(false);
      showToast("No se pudo conectar con el cronómetro", "error");
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }, [ready, timer, refresh]);

  return { timer, elapsedTime, ready, busy, change, refresh };
}
