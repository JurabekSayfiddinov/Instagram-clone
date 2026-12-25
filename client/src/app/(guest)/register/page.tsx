"use client";

import { Camera, Eye, EyeOff, Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { isAxiosError } from "axios";

import { api } from "../../../lib/api";
import { useAuth } from "../../../context/AuthProvider";

const initialForm = {
  fullName: "",
  username: "",
  email: "",
  password: "",
  confirmPassword: "",
};

type FieldName = keyof typeof initialForm;
type FieldErrors = Partial<Record<FieldName, string>>;

interface FieldProps {
  name: FieldName;
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "email" | "password";
  autoComplete?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  disabled?: boolean;
}

function FormField({
  name,
  label,
  placeholder,
  value,
  onChange,
  type = "text",
  autoComplete,
  error,
  hint,
  required,
  disabled,
}: FieldProps) {
  const [visible, setVisible] = useState(false);

  const isPassword = type === "password";

  return (
    <div className="space-y-2">
      <label
        htmlFor={name}
        className="block text-sm font-medium text-slate-300"
      >
        {label}
      </label>

      <div className="relative">
        <input
          id={name}
          name={name}
          type={isPassword && visible ? "text" : type}
          placeholder={placeholder}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          required={required}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={
            error || hint ? `${name}-message` : undefined
          }
          className={`w-full rounded-xl border bg-slate-900/60
            px-4 py-3.5 text-white outline-none transition
            placeholder:text-slate-500
            disabled:opacity-60
            ${
              error
                ? "border-red-500"
                : "border-slate-700 focus:border-violet-400"
            }
            ${isPassword ? "pr-12" : ""}
          `}
        />

        {isPassword && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => setVisible(!visible)}
            aria-label={
              visible ? "Hide password" : "Show password"
            }
            className="absolute inset-y-0 right-4 flex
              items-center text-slate-400 hover:text-white"
          >
            {visible ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        )}
      </div>

      {(error || hint) && (
        <p
          id={`${name}-message`}
          className={`text-xs ${
            error ? "text-red-400" : "text-slate-400"
          }`}
        >
          {error || hint}
        </p>
      )}
    </div>
  );
}

export default function RegisterPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();

  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState(false);

  const updateField = (field: FieldName, value: string) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [field]: undefined,
    }));

    setError("");
  };

  const validate = () => {
    const nextErrors: FieldErrors = {};

    if (form.fullName.trim().length > 50) {
      nextErrors.fullName = "Maximum 50 characters";
    }

    if (!/^[A-Za-z0-9_]{3,20}$/.test(form.username.trim())) {
      nextErrors.username =
        "Use 3–20 letters, numbers or underscores";
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = "Enter a valid email address";
    }

    if (form.password.length < 8) {
      nextErrors.password =
        "Password must contain at least 8 characters";
    } else if (
      new TextEncoder().encode(form.password).length > 72
    ) {
      nextErrors.password = "Password is too long";
    }

    if (!form.confirmPassword) {
      nextErrors.confirmPassword = "Confirm your password";
    } else if (form.password !== form.confirmPassword) {
      nextErrors.confirmPassword = "Passwords do not match";
    }

    setErrors(nextErrors);

    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (loading || created) return;

    setError("");

    if (!validate()) return;

    setLoading(true);

    try {
      await api.post("/auth/register", {
        fullName: form.fullName.trim() || undefined,
        username: form.username.trim().toLowerCase(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
      });

      setCreated(true);

      const currentUser = await refreshUser();

      if (!currentUser) {
        setError(
          "Account created, but session verification failed. Please log in."
        );
        return;
      }

      router.replace("/");
    } catch (err: unknown) {
      if (isAxiosError(err)) {
        const response = err.response?.data;
        const message = response?.message;

        if (Array.isArray(response?.errors)) {
          const backendErrors: FieldErrors = {};

          for (const issue of response.errors) {
            if (
              issue &&
              typeof issue.field === "string" &&
              typeof issue.message === "string" &&
              Object.prototype.hasOwnProperty.call(
                initialForm,
                issue.field
              )
            ) {
              backendErrors[issue.field as FieldName] =
                issue.message;
            }
          }

          setErrors(backendErrors);
        }

        if (message === "Email already exists") {
          setErrors({ email: message });
        } else if (message === "Username already exists") {
          setErrors({ username: message });
        } else {
          setError(
            typeof message === "string"
              ? message
              : "Registration failed"
          );
        }
      } else {
        setError("Something went wrong");
      }
    } finally {
      setLoading(false);
    }
  };

  const disabled = loading || created;

  return (
    <main className="min-h-screen bg-[#11131b] text-white lg:grid lg:grid-cols-[45%_55%]">
      {/* Left section */}

      <section
        className="relative hidden min-h-screen flex-col
          justify-between overflow-hidden bg-cover
          bg-center p-12 lg:flex"
        style={{
          backgroundImage:
            "linear-gradient(180deg, rgba(12,15,30,.3), rgba(12,15,30,.85)), url('/auth-cover.png')",
        }}
      >
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center
            justify-center rounded-2xl bg-linear-to-br
            from-violet-600 via-fuchsia-500 to-orange-400">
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

      {/* Register section */}

      <section className="flex min-h-screen items-center
        justify-center px-6 py-10">

        <div className="w-full max-w-md">

          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-12 w-12 items-center
              justify-center rounded-xl bg-linear-to-br
              from-violet-600 via-fuchsia-500 to-orange-400">
              <Camera size={28} />
            </div>

            <span className="text-2xl font-bold">
              Instagram
            </span>
          </div>

          <h2 className="text-3xl font-bold">
            Create account
          </h2>

          <form
            onSubmit={handleSubmit}
            noValidate
            className="mt-7 space-y-4"
          >
            <FormField
              name="fullName"
              label="Full name (optional)"
              placeholder="Enter your full name"
              value={form.fullName}
              onChange={(value) => updateField("fullName", value)}
              autoComplete="name"
              error={errors.fullName}
              disabled={disabled}
            />

            <FormField
              name="username"
              label="Username"
              placeholder="Choose a username"
              value={form.username}
              onChange={(value) => updateField("username", value)}
              autoComplete="username"
              error={errors.username}
              required
              disabled={disabled}
            />

            <FormField
              name="email"
              label="Email address"
              placeholder="Enter your email"
              type="email"
              value={form.email}
              onChange={(value) => updateField("email", value)}
              autoComplete="email"
              error={errors.email}
              required
              disabled={disabled}
            />

            <FormField
              name="password"
              label="Password"
              placeholder="Create a password"
              type="password"
              value={form.password}
              onChange={(value) => updateField("password", value)}
              autoComplete="new-password"
              error={errors.password}
              hint="At least 8 characters"
              required
              disabled={disabled}
            />

            <FormField
              name="confirmPassword"
              label="Confirm password"
              placeholder="Repeat your password"
              type="password"
              value={form.confirmPassword}
              onChange={(value) =>
                updateField("confirmPassword", value)
              }
              autoComplete="new-password"
              error={errors.confirmPassword}
              required
              disabled={disabled}
            />

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/30
                  bg-red-500/10 p-3 text-sm text-red-400"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={disabled}
              className="flex w-full items-center justify-center
                gap-2 rounded-xl bg-violet-600 py-4
                font-semibold transition hover:bg-violet-500
                disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading && (
                <Loader2 size={20} className="animate-spin" />
              )}

              {loading
                ? "Creating account..."
                : created
                  ? "Account created"
                  : "Create account"}
            </button>
          </form>

          <div className="mt-7 border-t border-slate-700
            pt-6 text-center text-sm text-slate-400">
            Already have an account?{" "}

            <Link
              href="/login"
              className="font-semibold text-violet-400
                hover:text-violet-300"
            >
              Log in
            </Link>
          </div>

        </div>
      </section>
    </main>
  );
}
