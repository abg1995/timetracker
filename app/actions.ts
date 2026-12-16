"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";


// ============ TIME ENTRIES ============

export async function saveTimeEntry(
  task: string,
  startTime: string,
  durationMs: number,
  projectId: string | null,
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("No autenticado");

  if (!Number.isSafeInteger(durationMs) || durationMs <= 0 || !task.trim()) {
    throw new Error("Registro inválido");
  }
  const endTime = new Date(
    new Date(startTime).getTime() + durationMs,
  ).toISOString();

  const { error } = await supabase.from("time_entries").insert({
    user_id: user.id,
    task,
    start_time: startTime,
    end_time: endTime,
    duration_ms: durationMs,
    project_id: projectId,
  });

  if (error) throw error;
  revalidatePath("/");
}

export async function updateTimeEntry(
  entryId: string,
  updates: {
    task?: string;
    start_time?: string;
    end_time?: string;
    duration_ms?: number;
    project_id?: string | null;
  },
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("No autenticado");

  if (updates.duration_ms !== undefined &&
      (!Number.isSafeInteger(updates.duration_ms) || updates.duration_ms <= 0)) {
    throw new Error("Duración inválida");
  }
  const { task, project_id, start_time, end_time, duration_ms } = updates;
  const { error } = await supabase
    .from("time_entries")
    .update({ task, project_id, start_time, end_time, duration_ms })
    .eq("id", entryId)
    .eq("user_id", user.id);

  if (error) throw error;
  revalidatePath("/");
  revalidatePath("/reports");
  revalidatePath("/calendar");
}

export async function deleteTimeEntry(entryId: string) {
  return changeTrash("move", entryId, "time_entries");
}

// ============ PROJECTS ============

export async function getProjects() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data } = await supabase
    .from("projects")
    .select("*, clients(name)").is("trash_id", null)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  return data || [];
}

export async function createProject(
  name: string,
  color: string = "#3b82f6",
  clientId: string | null = null,
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("No autenticado");

  const { data, error } = await supabase
    .from("projects")
    .insert({ user_id: user.id, name, color, client_id: clientId })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteProject(projectId: string) {
  return changeTrash("move", projectId, "projects");
}

// ============ CLIENTS ============

export async function getClients() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data } = await supabase
    .from("clients")
    .select("*").is("trash_id", null)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  return data || [];
}

export async function addClient(data: {
  name: string;
  email?: string;
  address?: string;
  notes?: string;
  currency?: string;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("No autenticado");

  const { data: newClient, error } = await supabase
    .from("clients")
    .insert({ user_id: user.id, ...data })
    .select()
    .single();

  if (error) throw error;
  return newClient;
}

export async function updateClient(
  clientId: string,
  updates: {
    name?: string;
    email?: string;
    address?: string;
    notes?: string;
    currency?: string;
  },
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("No autenticado");

  const { error } = await supabase
    .from("clients")
    .update(updates)
    .eq("id", clientId)
    .eq("user_id", user.id);

  if (error) throw error;
  revalidatePath("/clients");
}

export async function deleteClient(clientId: string) {
  return changeTrash("move", clientId, "clients");
}

export async function changeTrash(action: "move" | "restore" | "purge", id: string, kind?: string) {
  const db = await createClient();
  const { error } = await db.rpc("tracker_trash", { p_action: action, p_id: id, p_kind: kind ?? null });
  if (error) return { error: error.code === "P0001" ? error.message : "No se pudo actualizar la papelera" };
  revalidatePath("/", "layout");
  return { error: null };
}
