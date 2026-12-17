import BusinessProfile from "@/components/BusinessProfile";
import BackupPanel from "@/components/BackupPanel";
import { PreferenceFields } from "@/components/Preferences";
import { version } from "@/package.json";
import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import DangerZone from "@/components/DangerZone";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Settings, User, Mail, Hash } from "lucide-react";

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
        <Settings className="h-7 w-7 text-primary" /> Ajustes
      </h1>

      <PreferenceFields />
      <BusinessProfile />
      <Card>
        <CardHeader>
          <CardTitle className="text-foreground flex items-center gap-2">
            <User className="h-5 w-5" /> Información de la cuenta
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Mail className="h-4 w-4" />
            <span>{user.email}</span>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground break-all">
            <Hash className="h-4 w-4" />
            <span className="text-xs font-mono">{user.id}</span>
          </div>
        </CardContent>
      </Card>

      <BackupPanel />
      <DangerZone />
      <p className="text-center text-sm text-muted-foreground">Time Tracker · v{version}</p>
    </div>
  );
}
