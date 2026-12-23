"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import AuthShell, { authInput, authLabel, authButton } from "@/components/AuthShell";

type Role = "student" | "teacher" | "admin";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const roleParam = params.get("role");
  const adminMode = roleParam === "admin";
  const initialRole: Role = roleParam === "teacher" ? "teacher" : adminMode ? "admin" : "student";

  const [role, setRole] = useState<Role>(initialRole);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const tabs: Role[] = adminMode ? ["student", "teacher", "admin"] : ["student", "teacher"];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, identifier, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Login failed");
        return;
      }
      if (role === "admin") router.push("/admin/dashboard");
      else if (role === "teacher") router.push("/teacher/dashboard");
      else router.push("/student/dashboard");
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle={
        role === "student"
          ? "Log in to take your mock tests."
          : role === "teacher"
          ? "Log in to manage your mocks and students."
          : "Super admin access."
      }
      footer={
        role === "student" ? (
          <span>
            New student?{" "}
            <Link href="/signup" className="font-semibold text-[#0F766E] hover:underline">
              Create your ID
            </Link>
          </span>
        ) : undefined
      }
    >
      <div className="flex rounded-xl bg-[#F3EBDC] p-1 gap-1 mb-5">
        {tabs.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => { setRole(r); setError(""); }}
            className={
              "flex-1 py-2 text-sm font-semibold rounded-lg capitalize transition " +
              (role === r ? "bg-white text-[#0F766E] shadow-sm" : "text-[#8A7A60] hover:text-[#0F766E]")
            }
          >
            {r}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={authLabel}>
            {role === "student" ? "Email or phone number" : "Email address"}
          </label>
          <input
            className={authInput}
            placeholder={role === "student" ? "Enter email or phone" : "Enter your email"}
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            autoComplete="username"
            required
          />
        </div>

        <div>
          <label className={authLabel}>Password</label>
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              className={authInput + " pr-16"}
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-[#0F766E]"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
        </div>

        {role !== "admin" && (
          <div className="text-right -mt-1">
            <Link
              href={"/forgot-password?role=" + role}
              className="text-xs font-medium text-[#0F766E] hover:underline"
            >
              Forgot password?
            </Link>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        <button type="submit" disabled={loading} className={authButton}>
          {loading ? "Logging in..." : "Login"}
        </button>
      </form>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}