type Row = {
  project_id?: string | null;
  projects?: { name: string } | null;
  task: string;
  duration_ms: number | null;
};

export function reportTasks<T extends Row>(rows: T[], unassigned = "Sin proyecto") {
  const projects = new Map<string | null, {
    name: string;
    ms: number;
    tasks: Map<string, { title: string; ms: number; rows: T[] }>;
  }>();
  for (const row of rows) {
    const key = row.project_id ?? null;
    let project = projects.get(key);
    if (!project) {
      project = { name: row.projects?.name || unassigned, ms: 0, tasks: new Map() };
      projects.set(key, project);
    }
    const title = row.task.trim().replace(/\s+/g, " ") || "—";
    const id = title.normalize("NFC").toLowerCase();
    let task = project.tasks.get(id);
    if (!task) {
      task = { title, ms: 0, rows: [] };
      project.tasks.set(id, task);
    }
    task.rows.push(row);
    task.ms += row.duration_ms ?? 0;
    project.ms += row.duration_ms ?? 0;
  }
  return Array.from(projects.values(), p => ({ ...p, tasks: Array.from(p.tasks.values()) }));
}

export function duration(ms: number) {
  const sec = Math.floor(ms / 1000);
  return [Math.floor(sec / 3600), Math.floor(sec / 60) % 60, sec % 60]
    .map(value => String(value).padStart(2, "0")).join(":");
}
