"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { isAxiosError } from "axios";
import { Camera, Eye, EyeOff } from "lucide-react";
import { useAuth } from "../../../context/AuthProvider";
import { api } from "../../../lib/api";

export default function LoginPage() {
  const router = useRouter();
   const { refreshUser } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (loading) return;

    setError("");
    setLoading(true);

    try {
      await api.post("/auth/login", {
        email: email.trim().toLowerCase(),
        password,
      });

     const currentUser = await refreshUser();

if (!currentUser) {
  setError("Unable to verify your session");
  return;
}

router.replace("/");
    } catch (err: unknown) {
      if (isAxiosError(err)) {
        const message = err.response?.data?.message;

        setError(
          typeof message === "string"
            ? message
            : "Unable to log in. Please try again."
        );
      } else {
        setError("Something went wrong");
      }
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-slate-700 " +
    "bg-slate-900/60 px-5 py-4 text-white " +
    "placeholder:text-slate-400 outline-none " +
    "focus:border-violet-400 transition";

  return (
    <main className="min-h-screen bg-[#11131b] text-white lg:grid lg:grid-cols-[45%_55%]">

      {/* Left section */}
      <section
        className="relative hidden min-h-screen flex-col justify-between overflow-hidden bg-cover bg-center p-12 lg:flex"
        style={{
          backgroundImage:
            "linear-gradient(180deg, rgba(12,15,30,.3), rgba(12,15,30,.85)), url('/auth-cover.png')",
        }}
      >
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-linear-to-br from-violet-600 via-fuchsia-500 to-orange-400">
            <Camera size={36} strokeWidth={2} />
          </div>

          <h1 className="text-4xl font-bold">
            Instagram
          </h1>
        </div>

        <div>
          <h2 className="max-w-lg text-5xl font-bold leading-tight">
            Your world, one photo at a time.
          </h2>

          <p className="mt-5 text-lg text-slate-300">
            Share moments with the people who matter.
          </p>
        </div>
      </section>

      {/* Login section */}
      <section className="flex min-h-screen items-center justify-center px-6 py-12">

        <div className="w-full max-w-md">

          {/* Mobile logo */}
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-linear-to-br from-violet-600 via-fuchsia-500 to-orange-400">
              <Camera size={28} />
            </div>

            <h1 className="text-3xl font-bold">
              Instagram
            </h1>
          </div>

          <h2 className="mb-2 text-3xl font-semibold">
            Welcome back
          </h2>

          <p className="text-sm text-slate-400">
            Log in to your account.
          </p>

          <form
            onSubmit={handleSubmit}
            className="mt-8 space-y-4"
          >

            {/* Email */}
            <input
              type="email"
              aria-label="Email address"
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              className={inputClass}
              required
            />

            {/* Password */}
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                aria-label="Password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                className={`${inputClass} pr-14`}
                required
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={
                  showPassword
                    ? "Hide password"
                    : "Show password"
                }
                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-white"
              >
                {showPassword ? (
                  <EyeOff size={20} />
                ) : (
                  <Eye size={20} />
                )}
              </button>
            </div>

            {/* Error message */}
            {error && (
              <p
                role="alert"
                className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400"
              >
                {error}
              </p>
            )}

            {/* Login button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-violet-600 py-4 font-semibold transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Logging in..." : "Log in"}
            </button>

          </form>

          {/* Register link */}
          <div className="mt-8 border-t border-slate-700 pt-6">

            <Link
              href="/register"
              className="block w-full rounded-xl border border-violet-500 py-4 text-center font-medium text-violet-400 transition hover:bg-violet-500/10"
            >
              Create new account
            </Link>

          </div>
        </div>
      </section>
    </main>
  );
}
