import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import DangerZone from "@/components/DangerZone";
import { Settings } from "lucide-react";

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-3xl font-bold text-foreground mb-6 flex items-center gap-2">
        <Settings className="h-7 w-7 text-primary" /> Ajustes
      </h1>
      <div className="bg-card p-6 rounded-xl shadow-sm border border-[#e2e8f0] mb-6">
        <h2 className="text-xl font-semibold mb-2">Información de la cuenta</h2>
        <p className="text-[#64748b]">Email: {user.email}</p>
        <p className="text-[#64748b]">ID: {user.id}</p>
      </div>

      <DangerZone />
    </div>
  );
}
