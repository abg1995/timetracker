"use client";

import { useState } from "react";
import { updateTimeEntry, deleteTimeEntry } from "@/app/actions";
import { useRouter } from "next/navigation";
import { showToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Trash2 } from "lucide-react";

type Project = { id: string; name: string; color: string };
type Entry = {
  id: string;
  task: string;
  start_time: string;
  duration_ms: number | null;
  project_id: string | null;
};

export default function EditEntryModal({
  entry,
  projects,
  onClose,
}: {
  entry: Entry;
  projects: Project[];
  onClose: () => void;
}) {
  const [task, setTask] = useState(entry.task);
  const [projectId, setProjectId] = useState(entry.project_id || "");
  const toLocalISO = (iso: string) => {
    const d = new Date(iso);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  };
  const [startTime, setStartTime] = useState(toLocalISO(entry.start_time));
  const [duration, setDuration] = useState(() => {
    const totalSec = Math.floor((entry.duration_ms || 0) / 1000);
    const h = Math.floor(totalSec / 3600)
      .toString()
      .padStart(2, "0");
    const m = Math.floor((totalSec % 3600) / 60)
      .toString()
      .padStart(2, "0");
    const s = (totalSec % 60).toString().padStart(2, "0");
    return `${h}:${m}:${s}`;
  });
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSave = async () => {
    setLoading(true);
    try {
      const [h, m, s] = duration.split(":").map(Number);
      // ✅ FIX: Calcular la nueva duración desde el input, no desde entry.duration_ms
      const durationMs = (h * 3600 + m * 60 + s) * 1000;
      const startISO = new Date(startTime).toISOString();

      await updateTimeEntry(entry.id, {
        task,
        project_id: projectId || null,
        start_time: startISO,
        duration_ms: durationMs,
        end_time: new Date(
          new Date(startISO).getTime() + durationMs,
        ).toISOString(),
      });
      showToast("Registro actualizado", "success");
      router.refresh();
      onClose();
    } catch (e) {
      showToast("Error al actualizar", "error");
    }
    setLoading(false);
  };

  const handleDelete = async () => {
    if (confirm("¿Seguro que quieres borrar este registro?")) {
      try {
        await deleteTimeEntry(entry.id);
        showToast("Registro eliminado", "success");
        router.refresh();
        onClose();
      } catch (e) {
        showToast("Error al borrar", "error");
      }
    }
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-foreground">Edit Entry</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              Task
            </label>
            <Input
              type="text"
              value={task}
              onChange={(e) => setTask(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              Project
            </label>
            <Select value={projectId} onValueChange={setProjectId}>
              <SelectTrigger className="text-foreground">
                <SelectValue placeholder="-- Sin Proyecto --" />
              </SelectTrigger>
              <SelectContent className="bg-card text-foreground border-border">
                {projects.map((p) => (
                  <SelectItem
                    key={p.id}
                    value={p.id}
                    className="text-foreground focus:bg-muted"
                  >
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Start Date & Time
              </label>
              <Input
                type="datetime-local"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Duration (HH:MM:SS)
              </label>
              <Input
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="font-mono"
              />
            </div>
          </div>
        </div>

        <DialogFooter className="flex justify-between items-center">
          <Button
            variant="destructive"
            onClick={handleDelete}
            className="gap-2"
          >
            <Trash2 className="h-4 w-4" /> Delete
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={loading}>
              {loading ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
