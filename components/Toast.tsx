"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, XCircle, Info, AlertTriangle } from "lucide-react";

type Toast = {
  id: number;
  message: string;
  type: "success" | "error" | "info" | "warning";
};

let addToastFn:
  | ((message: string, type?: "success" | "error" | "info" | "warning") => void)
  | null = null;

export function showToast(
  message: string,
  type: "success" | "error" | "info" | "warning" = "info",
) {
  addToastFn?.(message, type);
}

export default function ToastContainer() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    addToastFn = (message, type = "info") => {
      const id = Date.now();
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3000);
    };
    return () => {
      addToastFn = null;
    };
  }, []);

  const config = {
    success: { bg: "bg-emerald-600", Icon: CheckCircle2 },
    error: { bg: "bg-red-600", Icon: XCircle },
    warning: { bg: "bg-yellow-600", Icon: AlertTriangle },
    info: { bg: "bg-blue-600", Icon: Info },
  };

  return (
    <div className="fixed top-4 right-4 z-[100] space-y-2">
      {toasts.map((toast) => {
        const { bg, Icon } = config[toast.type];
        return (
          <div
            key={toast.id}
            className={`${bg} text-white px-4 py-3 rounded-lg shadow-lg animate-in fade-in slide-in-from-top-5 max-w-sm flex items-center gap-3`}
          >
            <Icon className="h-5 w-5 flex-shrink-0" />
            <span className="text-sm font-medium">{toast.message}</span>
          </div>
        );
      })}
    </div>
  );
}
