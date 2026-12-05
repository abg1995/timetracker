"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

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

  const { error } = await supabase
    .from("time_entries")
    .update(updates)
    .eq("id", entryId)
    .eq("user_id", user.id);

  if (error) throw error;
  revalidatePath("/");
  revalidatePath("/reports");
  revalidatePath("/calendar");
}

export async function deleteTimeEntry(entryId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("No autenticado");

  const { error } = await supabase
    .from("time_entries")
    .delete()
    .eq("id", entryId)
    .eq("user_id", user.id);

  if (error) throw error;
  revalidatePath("/");
  revalidatePath("/reports");
  revalidatePath("/calendar");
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
    .select("*, clients(name)")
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
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("No autenticado");

  const { error } = await supabase
    .from("projects")
    .delete()
    .eq("id", projectId)
    .eq("user_id", user.id);

  if (error) throw error;
  revalidatePath("/");
  revalidatePath("/reports");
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
    .select("*")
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
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("No autenticado");

  const { error } = await supabase
    .from("clients")
    .delete()
    .eq("id", clientId)
    .eq("user_id", user.id);

  if (error) throw error;
  revalidatePath("/clients");
}
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";

export async function deleteAccount() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("No autenticado");

  // 1. Borrar todos los datos del usuario (esto sí funciona sin service_role)
  await supabase.from("time_entries").delete().eq("user_id", user.id);
  await supabase.from("projects").delete().eq("user_id", user.id);
  await supabase.from("clients").delete().eq("user_id", user.id);

  // 2. Cerrar sesión
  await supabase.auth.signOut();

  revalidatePath("/", "layout");
  redirect("/login");
}
