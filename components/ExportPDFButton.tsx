"use client";

import { PDFDownloadLink } from "@react-pdf/renderer";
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
  return (
    <PDFDownloadLink
      document={
        <ReportPDF english={english} entries={entries} dateFrom={dateFrom} dateTo={dateTo} />
      }
      fileName={fileName}
    >
      {({ loading }) => (
        <Button variant="outline" className="gap-2" disabled={loading}>
          <FileDown className="h-4 w-4" />
          {loading ? "Generando..." : "Exportar PDF"}
        </Button>
      )}
    </PDFDownloadLink>
  );
}
