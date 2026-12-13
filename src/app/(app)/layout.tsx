import { Suspense } from "react";
import { StudyProvider } from "@/context/StudyContext";
import { AppShell } from "@/components/layout/AppShell";

export default function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 dark:bg-[#090d16] flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
          Carregando Bizu Tracker...
        </div>
      }
    >
      <StudyProvider>
        <AppShell>{children}</AppShell>
      </StudyProvider>
    </Suspense>
  );
}
