"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../context/AuthProvider";
import { CallProvider } from "@/components/chat/CallProvider";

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
      <main className="flex min-h-screen items-center justify-center bg-[#11131b]">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-700 border-t-violet-500" />
      </main>
    );
  }

  if (status === "error") {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#11131b] text-white">
        <p>Unable to verify your session.</p>

        <button
          onClick={() => void refreshUser()}
          className="rounded-xl bg-violet-600 px-6 py-3"
        >
          Try again
        </button>
      </main>
    );
  }

  if (status === "unauthenticated") {
    return null;
  }

  return <CallProvider>{children}</CallProvider>;
}