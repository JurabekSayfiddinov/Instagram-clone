"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { usePreferences } from "@/context/PreferencesProvider";
import { LogOut } from "lucide-react";
import { useAuth } from "../context/AuthProvider";

export default function LogoutButton({ variant = "button" }: { variant?: "button" | "menu" }) {
  const router = useRouter();
  const { logout } = useAuth();
  const { t } = usePreferences();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogout = async () => {
    if (loading) return;

    setLoading(true);
    setError("");

    try {
      await logout();
      router.replace("/login");
    } catch {
      setError(t("logoutError"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <button
        onClick={handleLogout}
        disabled={loading}
        className={variant === "menu" ? "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm text-[#ff6473] hover:bg-white/10 disabled:opacity-50" : "flex items-center gap-3 rounded-xl bg-red-600 px-5 py-3 font-medium text-white hover:bg-red-700 disabled:opacity-50"}
      >
        <LogOut size={20} />

        {t(loading ? "loggingOut" : "logout")}
      </button>

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
