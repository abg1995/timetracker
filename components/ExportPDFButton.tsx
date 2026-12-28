"use client";

import { profile } from "./BusinessProfile";
import { logo } from "./ProjectPDF";
import { useState } from "react";
import { pdf } from "@react-pdf/renderer";
import { FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import ReportPDF from "./ReportPDF";

type Entry = {
  project_id: string | null;
  id: string;
  task: string;
  start_time: string;
  duration_ms: number | null;
  projects: { name: string; color: string } | null;
};

export default function ExportPDFButton({
  entries,
  dateFrom,
  dateTo,
  fileName,
  english,
}: {
  entries: Entry[];
  dateFrom: string;
  dateTo: string;
  fileName: string;
  english: boolean;
}) {
  const [loading,setLoading] = useState(false);
  async function download() {
    setLoading(true);
    try {
      const o = await profile();
      const img = o.emblem ? await logo() : null;
      const blob = await pdf(
        <ReportPDF o={o} img={img} english={english} entries={entries} dateFrom={dateFrom} dateTo={dateTo} />
      ).toBlob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = fileName;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    } catch {
      alert("No se pudo generar el informe. Comprueba tu conexión y el perfil comercial.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <Button type="button" onClick={download} variant="outline" className="gap-2" disabled={loading}>
      <FileDown className="h-4 w-4" />
      {loading ? "Generando..." : "Exportar PDF"}
    </Button>
  );
}
