"use client";
import Privacy from "./Privacy";

import { SyncProvider, SyncStatus } from "./Sync";
import Sidebar from "./Sidebar";
import { PomodoroProvider } from "./Pomodoro";
import { usePathname } from "next/navigation";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isAuthPage = pathname === "/login";

  if (isAuthPage) {
    return (
      // Usamos bg-background en lugar de bg-[#f8fafc]
      <div className="min-h-screen bg-background flex items-center justify-center text-foreground">
        {children}
      </div>
    );
  }

  return (
    // Usamos bg-background en lugar de bg-[#f8fafc]
    <div className="flex min-h-screen bg-background text-foreground">
      <SyncProvider>
      <Sidebar />
      <main className="min-w-0 flex-1 p-4 lg:p-8 overflow-y-auto pt-16 lg:pt-0">
        <SyncStatus />
        <PomodoroProvider><Privacy>{children}</Privacy></PomodoroProvider>
      </main>
      </SyncProvider>
    </div>
  );
}
