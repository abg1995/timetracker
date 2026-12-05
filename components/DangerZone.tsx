"use client";

import { useState } from "react";
import { deleteAccount } from "@/app/actions";
import { useRouter } from "next/navigation";
import { AlertTriangle, Trash2 } from "lucide-react";

export default function DangerZone() {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleDelete = async () => {
    if (
      !confirm(
        "⚠️ ¿ESTÁS SEGURO? Esta acción es IRREVERSIBLE. Se borrará tu cuenta y TODOS tus datos (proyectos, clientes y registros de tiempo).",
      )
    ) {
      return;
    }
    setLoading(true);
    try {
      await deleteAccount();
      router.push("/login");
    } catch (err) {
      alert("❌ Error al eliminar la cuenta");
      setLoading(false);
    }
  };

  return (
    <div
      className="rounded-xl border-2 p-6"
      style={{
        borderColor: "#ef4444",
        backgroundColor: "rgba(239, 68, 68, 0.08)",
      }}
    >
      <h2
        className="flex items-center gap-2 text-xl font-bold mb-2"
        style={{ color: "#ef4444" }}
      >
        <AlertTriangle className="h-6 w-6" /> Danger Zone
      </h2>
      <p className="text-sm mb-4" style={{ color: "#fca5a5" }}>
        Esta acción es <strong>irreversible</strong>. Se eliminarán{" "}
        <strong>todos tus proyectos, clientes y registros de tiempo</strong>, y
        tu cuenta será borrada permanentemente.
      </p>
      <button
        onClick={handleDelete}
        disabled={loading}
        className="flex items-center gap-2 px-5 py-3 rounded-lg font-bold text-white transition disabled:opacity-50 disabled:cursor-not-allowed"
        style={{ backgroundColor: "#dc2626" }}
        onMouseEnter={(e) =>
          (e.currentTarget.style.backgroundColor = "#b91c1c")
        }
        onMouseLeave={(e) =>
          (e.currentTarget.style.backgroundColor = "#dc2626")
        }
      >
        <Trash2 className="h-5 w-5" />
        {loading ? "Eliminando..." : "Eliminar mi cuenta y todos mis datos"}
      </button>
    </div>
  );
}
