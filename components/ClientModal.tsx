"use client";

import { useState } from "react";
import { addClient, updateClient } from "@/app/actions";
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

type Client = {
  id: string;
  name: string;
  email?: string;
  address?: string;
  notes?: string;
  currency?: string;
};

const CURRENCIES = [
  { value: "FREE", label: "Free / Sin cobro" },
  { value: "EUR", label: "EUR (€)" },
  { value: "USD", label: "USD ($)" },
  { value: "GBP", label: "GBP (£)" },
  { value: "MXN", label: "MXN ($)" },
  { value: "ARS", label: "ARS ($)" },
  { value: "CLP", label: "CLP ($)" },
  { value: "COP", label: "COP ($)" },
];

export default function ClientModal({
  client,
  onClose,
  open,
  onSaved,
}: {
  client?: Client | null;
  onClose: () => void;
  open: boolean;
  onSaved?: () => void;
}) {
  const [name, setName] = useState(client?.name || "");
  const [email, setEmail] = useState(client?.email || "");
  const [address, setAddress] = useState(client?.address || "");
  const [notes, setNotes] = useState(client?.notes || "");
  const [currency, setCurrency] = useState(client?.currency || "FREE");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setLoading(true);
    try {
      if (client) {
        await updateClient(client.id, {
          name,
          email,
          address,
          notes,
          currency,
        });
      } else {
        await addClient({ name, email, address, notes, currency });
      }
      router.refresh();
      if (onSaved) onSaved();
      onClose();
    } catch (err) {
      showToast("Error al guardar cliente", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {client ? "Editar Cliente" : "Añadir Cliente"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              Nombre *
            </label>
            <Input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              Email
            </label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              Dirección
            </label>
            <textarea
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              rows={3}
              className="w-full p-2 border border-border rounded-md bg-background text-foreground focus:ring-2 focus:ring-ring focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              Notas
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              className="w-full p-2 border border-border rounded-md bg-background text-foreground focus:ring-2 focus:ring-ring focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              Moneda
            </label>
            <Select value={currency} onValueChange={setCurrency}>
              <SelectTrigger className="text-foreground bg-background">
                <SelectValue placeholder="Selecciona moneda" />
              </SelectTrigger>
              <SelectContent
                className="bg-popover border border-border shadow-xl"
                style={{ zIndex: 99999 }}
              >
                {CURRENCIES.map((c) => (
                  <SelectItem
                    key={c.value}
                    value={c.value}
                    className="text-popover-foreground focus:bg-muted focus:text-foreground"
                  >
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading || !name.trim()}>
              {loading ? "Guardando..." : "Guardar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
