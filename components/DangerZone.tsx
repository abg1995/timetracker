"use client";

import { useState } from "react";
import { deleteAccount } from "@/app/actions";
import { useRouter } from "next/navigation";
import { showToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { AlertTriangle, Trash2 } from "lucide-react";

export default function DangerZone() {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleDelete = async () => {
    if (
      !confirm(
        "¿ESTÁS SEGURO? Esta acción es irreversible. Se borrará tu cuenta y TODOS tus datos (proyectos, clientes, registros de tiempo).",
      )
    ) {
      return;
    }

    setLoading(true);
    try {
      await deleteAccount();
      router.push("/login");
    } catch (err) {
      showToast("Error al eliminar la cuenta", "error");
      setLoading(false);
    }
  };

  return (
    <Card className="border-destructive">
      <CardHeader>
        <CardTitle className="text-destructive flex items-center gap-2">
          <AlertTriangle className="h-5 w-5" /> Danger Zone
        </CardTitle>
        <CardDescription className="text-muted-foreground">
          This action is irreversible. All your projects, clients, and time
          entries will be permanently deleted.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button
          variant="destructive"
          onClick={handleDelete}
          disabled={loading}
          className="gap-2"
        >
          <Trash2 className="h-4 w-4" />
          {loading ? "Eliminando..." : "Eliminar mi cuenta y todos mis datos"}
        </Button>
      </CardContent>
    </Card>
  );
}
