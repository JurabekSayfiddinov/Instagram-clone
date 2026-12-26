"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Suspense } from "react";
import { useAuth } from "../../context/AuthProvider";
import AppNav, { isCompactPath } from "../../components/AppNav";

export default function ProtectedLayout({
  children,
}: {
  children: ReactNode;
}) {
  const router = useRouter();
  const { status, refreshUser } = useAuth();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
    }
  }, [status, router]);

  if (status === "loading") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0c1014]">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#262626] border-t-white" />
      </main>
    );
  }

  if (status === "error") {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#0c1014] text-white">
        <p>Unable to verify your session.</p>

        <button
          onClick={() => void refreshUser()}
          className="rounded-xl bg-[#4a5df9] px-6 py-3"
        >
          Try again
        </button>
      </main>
    );
  }

  if (status === "unauthenticated") {
    return null;
  }

  return (
    <Suspense fallback={null}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
/** Shared sidebar + page area. Reads the URL, so it lives inside <Suspense>. */
function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const compact = isCompactPath(pathname);
  const inDirect = pathname === "/direct" || pathname.startsWith("/direct/");

  return (
    <div className="min-h-dvh bg-[#0c1014] text-[#f5f5f5]">
      <AppNav />
      <div className={`md:pl-[73px] ${compact ? "" : "xl:pl-[245px]"} ${inDirect ? "" : "pb-[calc(88px+env(safe-area-inset-bottom))] md:pb-0"}`}>
        {children}
      </div>
    </div>
  );
}
