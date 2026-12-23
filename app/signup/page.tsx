"use client";

import { useState } from "react";
import Link from "next/link";
import AuthShell, { authInput, authLabel, authButton } from "@/components/AuthShell";
import { HP_DISTRICTS } from "@/lib/districts";

export default function SignupPage() {
  const [form, setForm] = useState({
    first_name: "",
    surname: "",
    phone: "",
    email: "",
    district: "",
    password: "",
    confirm: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  function set(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (form.password !== form.confirm) {
      setError("The two passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          first_name: form.first_name,
          surname: form.surname,
          phone: form.phone,
          email: form.email,
          district: form.district,
          password: form.password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create your ID.");
        return;
      }
      setDone(true);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <AuthShell title="Request submitted">
        <div className="text-center">
          <div className="w-14 h-14 rounded-full bg-[#D5F2EC] text-[#0F766E] flex items-center justify-center mx-auto text-2xl mb-4">
            &#10003;
          </div>
          <p className="text-sm text-[#4B5563] leading-relaxed mb-2">
            Your ID request has been sent for approval.
          </p>
          <p className="text-sm text-[#4B5563] leading-relaxed mb-6">
            Once it is approved you can log in with your phone number or email and the password you just chose.
            For faster approval you can message us on WhatsApp at +91 75595 73410.
          </p>
          <Link href="/login?role=student" className={authButton + " block"}>
            Go to login
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Create your student ID"
      subtitle="Fill in your details. We approve new IDs manually."
      footer={
        <span>
          Already have an ID?{" "}
          <Link href="/login?role=student" className="font-semibold text-[#0F766E] hover:underline">
            Log in
          </Link>
        </span>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={authLabel}>Name</label>
            <input className={authInput} required maxLength={50} value={form.first_name}
              onChange={(e) => set("first_name", e.target.value)} autoComplete="given-name" />
          </div>
          <div>
            <label className={authLabel}>Surname</label>
            <input className={authInput} required maxLength={50} value={form.surname}
              onChange={(e) => set("surname", e.target.value)} autoComplete="family-name" />
          </div>
        </div>

        <div>
          <label className={authLabel}>Mobile number</label>
          <input className={authInput} required type="tel" inputMode="numeric" maxLength={14}
            placeholder="10 digit mobile number" value={form.phone}
            onChange={(e) => set("phone", e.target.value)} autoComplete="tel" />
        </div>

        <div>
          <label className={authLabel}>Email</label>
          <input className={authInput} required type="email" maxLength={120}
            placeholder="you@gmail.com" value={form.email}
            onChange={(e) => set("email", e.target.value)} autoComplete="email" />
        </div>

        <div>
          <label className={authLabel}>District</label>
          <select className={authInput} required value={form.district}
            onChange={(e) => set("district", e.target.value)}>
            <option value="">Select your district</option>
            {HP_DISTRICTS.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>

        <div>
          <label className={authLabel}>Password</label>
          <div className="relative">
            <input className={authInput + " pr-16"} required minLength={6} maxLength={72}
              type={showPassword ? "text" : "password"} placeholder="At least 6 characters"
              value={form.password} onChange={(e) => set("password", e.target.value)}
              autoComplete="new-password" />
            <button type="button" onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-[#0F766E]">
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
        </div>

        <div>
          <label className={authLabel}>Confirm password</label>
          <input className={authInput} required
            type={showPassword ? "text" : "password"} value={form.confirm}
            onChange={(e) => set("confirm", e.target.value)} autoComplete="new-password" />
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        <button type="submit" disabled={loading} className={authButton}>
          {loading ? "Submitting..." : "Request my ID"}
        </button>
      </form>
    </AuthShell>
  );
}