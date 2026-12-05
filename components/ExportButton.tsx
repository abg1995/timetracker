"use client";

type Project = {
  name: string | null;
};

type Entry = {
  id: string;
  task: string;
  start_time: string;
  duration_ms: number | null;
  projects: Project | null;
};

const formatDuration = (ms: number | null) => {
  if (!ms) return "00:00:00";
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
};

export default function ExportButton({ data }: { data: Entry[] }) {
  const handleExport = () => {
    // 1. Crear cabeceras del CSV
    const headers = [
      "Tarea",
      "Proyecto",
      "Fecha Inicio",
      "Duración (ms)",
      "Duración (HH:MM:SS)",
    ];

    // 2. Mapear los datos a filas
    const rows = data.map((entry) => [
      `"${entry.task.replace(/"/g, '""')}"`, // Escapar comillas
      `"${entry.projects?.name || "Sin proyecto"}"`,
      new Date(entry.start_time).toLocaleString("es-ES"),
      entry.duration_ms || 0,
      formatDuration(entry.duration_ms),
    ]);

    // 3. Unir todo en un string CSV
    const csvContent = [headers, ...rows]
      .map((row) => row.join(","))
      .join("\n");

    // 4. Crear el blob y forzar la descarga
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute(
      "download",
      `reporte_tiempo_${new Date().toISOString().split("T")[0]}.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <button
      onClick={handleExport}
      className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition"
    >
      📥 Exportar CSV
    </button>
  );
}
