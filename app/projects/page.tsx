"use client";
import Budgets from "@/components/Budgets";
import type { Budget } from "@/lib/budget";
import RateEditor from "@/components/RateEditor";

import { useState, useEffect, useMemo } from "react";
import { createClient } from "@/utils/supabase/client";
import { deleteProject } from "@/app/actions";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Plus,
  Search,
  Star,
  MoreVertical,
  Archive,
  Trash2,
  Settings,
} from "lucide-react";

type Project = Budget & {
  rate_cents: number | null;
  id: string;
  name: string;
  color: string;
  is_favorite?: boolean;
  is_archived?: boolean;
  clients?: { name: string } | null;
  time_entries?: { duration_ms: number }[];
};

type FilterStatus = "active" | "archived" | "all";

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState<FilterStatus>("active");
  const [search, setSearch] = useState("");
  const [clientFilter, setClientFilter] = useState("");
  const [clients, setClients] = useState<{ id: string; name: string }[]>([]);
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState("#3b82f6");
  const [newClientId, setNewClientId] = useState("");
  const [menuOpen, setMenuOpen] = useState<string | null>(null);
  const router = useRouter();
  const supabase = createClient();

  const fetchProjects = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("projects")
      .select("*, clients(name), time_entries(duration_ms)").is("time_entries.trash_id", null).is("trash_id", null)
      .eq("user_id", (await supabase.auth.getUser()).data.user?.id)
      .order("created_at", { ascending: false });
    setProjects(data || []);
    setLoading(false);
  };

  const fetchClients = async () => {
    const { data } = await supabase
      .from("clients")
      .select("id, name").is("trash_id", null)
      .order("name");
    setClients(data || []);
  };

  useEffect(() => {
    fetchProjects();
    fetchClients();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    try {
      const { error } = await supabase.from("projects").insert({
        name: newName,
        color: newColor,
        client_id: newClientId || null,
        user_id: (await supabase.auth.getUser()).data.user?.id,
        is_favorite: false,
        is_archived: false,
      });
      if (error) throw error;
      setNewName("");
      setShowForm(false);
      fetchProjects();
    } catch (err) {
      alert("Error al crear proyecto");
    }
  };

  const handleDelete = async (id: string) => {
    if (
      confirm(
        "¿Mover este proyecto y sus registros a la papelera? Podrás restaurarlos juntos.",
      )
    ) {
      const result = await deleteProject(id);
      if (result.error) return alert(result.error);
      fetchProjects();
      setMenuOpen(null);
    }
  };

  const handleToggleFavorite = async (id: string, current: boolean) => {
    await supabase
      .from("projects")
      .update({ is_favorite: !current })
      .eq("id", id);
    fetchProjects();
    setMenuOpen(null);
  };

  const handleToggleArchive = async (id: string, current: boolean) => {
    await supabase
      .from("projects")
      .update({ is_archived: !current })
      .eq("id", id);
    fetchProjects();
    setMenuOpen(null);
  };

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      if (filter === "active" && p.is_archived) return false;
      if (filter === "archived" && !p.is_archived) return false;
      if (search && !p.name.toLowerCase().includes(search.toLowerCase()))
        return false;
      if (clientFilter && p.clients?.name !== clientFilter) return false;
      return true;
    });
  }, [projects, filter, search, clientFilter]);

  const formatHours = (entries: { duration_ms: number }[] | undefined) => {
    if (!entries) return "0,00h";
    const totalMs = entries.reduce((a, e) => a + (e.duration_ms || 0), 0);
    const hours = totalMs / 3600000;
    return hours.toFixed(2).replace(".", ",") + "h";
  };

  const uniqueClients = Array.from(
    new Set(projects.map((p) => p.clients?.name).filter(Boolean)),
  ) as string[];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-foreground">Projects</h1>
        <div className="flex gap-2">
          <Button variant="outline" size="icon">
            <Settings className="h-4 w-4" />
          </Button>
          <Button onClick={() => setShowForm(!showForm)}>
            <Plus className="mr-2 h-4 w-4" /> CREATE NEW PROJECT
          </Button>
        </div>
      </div>

      <div className="financial"><Budgets projects={projects} reload={fetchProjects}/></div>
      {/* Form crear */}
      {showForm && (
        <Card>
          <CardContent className="p-4">
            <form
              onSubmit={handleCreate}
              className="flex flex-wrap gap-3 items-end"
            >
              <div>
                <label className="block text-xs text-muted-foreground mb-1">
                  Color
                </label>
                <input
                  type="color"
                  value={newColor}
                  onChange={(e) => setNewColor(e.target.value)}
                  className="w-12 h-10 rounded cursor-pointer border-0 bg-transparent"
                />
              </div>
              <div className="flex-1 min-w-[200px]">
                <label className="block text-xs text-muted-foreground mb-1">
                  Nombre
                </label>
                <Input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Nombre del proyecto"
                  required
                />
              </div>
              <div className="min-w-[180px]">
                <label className="block text-xs text-muted-foreground mb-1">
                  Cliente
                </label>
                <Select value={newClientId} onValueChange={setNewClientId}>
                  <SelectTrigger>
                    <SelectValue placeholder="-- Sin cliente --" />
                  </SelectTrigger>
                  <SelectContent>
                    {clients.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button type="submit" variant="secondary">
                Crear
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Filtros */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-3 items-center">
            <div className="flex items-center gap-2 border-r border-border pr-3">
              <span className="text-sm font-medium text-muted-foreground">
                FILTER
              </span>
            </div>
            <Select
              value={filter}
              onValueChange={(v) => setFilter(v as FilterStatus)}
            >
              <SelectTrigger className="w-[120px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="archived">Archived</SelectItem>
                <SelectItem value="all">All</SelectItem>
              </SelectContent>
            </Select>
            <Select value={clientFilter} onValueChange={setClientFilter}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Client (all)" />
              </SelectTrigger>
              <SelectContent>
                {uniqueClients.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex-1 min-w-[200px] relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Find by name"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabla */}
      {loading ? (
        <p className="text-center py-8 text-muted-foreground">Cargando...</p>
      ) : (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <span className="text-sm font-medium text-muted-foreground">
              Projects ({filteredProjects.length})
            </span>
            <Button variant="ghost" size="sm">
              Export ▾
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-muted border-b border-border">
                  <tr>
                    <th className="p-3 w-10">
                      <input type="checkbox" />
                    </th>
                    <th className="p-3 text-xs font-semibold text-muted-foreground uppercase">
                      Name
                    </th>
                    <th className="p-3 text-xs font-semibold text-muted-foreground uppercase">
                      Client
                    </th>
                    <th className="p-3 text-xs font-semibold text-muted-foreground uppercase">
                      Tracked
                    </th>
                    <th className="p-3 text-xs font-semibold text-muted-foreground uppercase">
                      Tarifa
                    </th>
                    <th className="p-3 text-xs font-semibold text-muted-foreground uppercase">
                      Access
                    </th>
                    <th className="p-3 w-20"></th>
                    <th className="p-3 w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredProjects.map((p) => (
                    <tr key={p.id} className="hover:bg-muted/50">
                      <td className="p-3">
                        <input type="checkbox" />
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full flex-shrink-0"
                            style={{ backgroundColor: p.color }}
                          />
                          <span className="font-medium text-foreground">
                            {p.name}
                          </span>
                          {p.is_archived && (
                            <span className="text-xs text-muted-foreground">
                              (archived)
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-3 text-sm text-foreground">
                        {p.clients?.name || "—"}
                      </td>
                      <td className="p-3 text-sm text-foreground font-mono">
                        {formatHours(p.time_entries)}
                      </td>
                      <td className="p-3">
                        <RateEditor table="projects" id={p.id} label={p.name} rate={p.rate_cents}
                          saved={rate_cents => setProjects(rows => rows.map(row => row.id === p.id ? {...row, rate_cents} : row))} />
                      </td>
                      <td className="p-3 text-sm text-foreground">Public</td>
                      <td className="p-3 text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            handleToggleFavorite(p.id, p.is_favorite || false)
                          }
                        >
                          <Star
                            className={`h-4 w-4 ${p.is_favorite ? "fill-yellow-500 text-yellow-500" : ""}`}
                          />
                        </Button>
                      </td>
                      <td className="p-3 relative">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            setMenuOpen(menuOpen === p.id ? null : p.id)
                          }
                        >
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                        {menuOpen === p.id && (
                          <div className="absolute right-0 top-full mt-1 bg-card border border-border rounded-lg shadow-lg py-1 z-10 w-48">
                            <button
                              onClick={() =>
                                handleToggleArchive(
                                  p.id,
                                  p.is_archived || false,
                                )
                              }
                              className="w-full text-left px-4 py-2 text-sm hover:bg-muted flex items-center gap-2"
                            >
                              <Archive className="h-4 w-4" />
                              {p.is_archived ? "Unarchive" : "Archive"}
                            </button>
                            <button
                              onClick={() => handleDelete(p.id)}
                              className="w-full text-left px-4 py-2 text-sm text-destructive hover:bg-destructive/10 flex items-center gap-2"
                            >
                              <Trash2 className="h-4 w-4" />
                              Mover a papelera
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filteredProjects.length === 0 && (
                    <tr>
                      <td
                        colSpan={8}
                        className="p-8 text-center text-muted-foreground"
                      >
                        No projects found
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
