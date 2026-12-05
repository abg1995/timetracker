"use client";

import { useEffect, useState } from "react";
import { Check, X, Info } from "lucide-react";

type Toast = {
  id: number;
  message: string;
  type: "success" | "error" | "info";
};

let addToastFn:
  | ((message: string, type?: "success" | "error" | "info") => void)
  | null = null;

export function showToast(
  message: string,
  type: "success" | "error" | "info" = "info",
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
    success: { bg: "bg-emerald-600", Icon: Check },
    error: { bg: "bg-red-600", Icon: X },
    info: { bg: "bg-blue-600", Icon: Info },
  };

  return (
    <div className="fixed top-4 right-4 z-[100] space-y-2">
      {toasts.map((toast) => {
        const { bg, Icon } = config[toast.type];
        return (
          <div
            key={toast.id}
            className={`${bg} text-white px-4 py-3 rounded-lg shadow-lg animate-slide-in max-w-sm flex items-center gap-2`}
          >
            <Icon className="h-4 w-4 flex-shrink-0" />
            {toast.message}
          </div>
        );
      })}
    </div>
  );
}
