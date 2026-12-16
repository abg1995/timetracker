"use client";

import { useState, useEffect } from "react";
import { createProject } from "@/app/actions";
import { createClient } from "@/utils/supabase/client";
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
import { Card, CardContent } from "@/components/ui/card";
import { Plus } from "lucide-react"; // Icono de Lucide

type Client = { id: string; name: string };

export default function AddProject() {
  const [name, setName] = useState("");
  const [color, setColor] = useState("#3b82f6");
  const [clientId, setClientId] = useState("");
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    const fetchClients = async () => {
      const { data } = await supabase
        .from("clients")
        .select("id, name").is("trash_id", null)
        .order("name");
      if (data) setClients(data);
    };
    fetchClients();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setLoading(true);
    try {
      await createProject(name, color, clientId || null);
      setName("");
      setClientId("");
      router.refresh();
    } catch (err) {
      alert("Error al crear proyecto");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="max-w-2xl mx-auto">
      <CardContent className="p-4">
        <form
          onSubmit={handleSubmit}
          className="flex flex-wrap gap-3 items-center"
        >
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="w-10 h-10 shrink-0 rounded cursor-pointer border-0 bg-card"
          />
          <Input
            type="text"
            placeholder="Nombre del proyecto"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="min-w-0 flex-1"
          />
          <Select value={clientId} onValueChange={setClientId}>
            <SelectTrigger className="w-full max-w-full sm:w-[180px]">
              <SelectValue placeholder="-- Sin Cliente --" />
            </SelectTrigger>
            <SelectContent>
              {clients.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button type="submit" disabled={loading || !name.trim()}>
            <Plus className="mr-2 h-4 w-4" /> Añadir
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
