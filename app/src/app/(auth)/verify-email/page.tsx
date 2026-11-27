"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { authApi } from "@/lib/api/auth";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";

function ResendVerification({ initialEmail = "" }: { initialEmail?: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">(
    "idle",
  );
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setState("sending");
    try {
      await authApi.resendVerification(email.trim());
      setState("sent");
    } catch {
      setState("error");
    }
  }
  if (state === "sent")
    return (
      <p
        role="status"
        className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800"
      >
        If that account needs verification, we’ve sent a new link. It expires in
        24 hours.
      </p>
    );
  return (
    <form
      onSubmit={submit}
      className="space-y-4 rounded-2xl border border-ink-100 bg-white p-5"
    >
      <p className="text-sm font-semibold text-ink-900">Need a new link?</p>
      <Field label="Email address" required>
        <Input
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </Field>
      {state === "error" && (
        <p role="alert" className="text-sm text-rose-700">
          We couldn’t send a link right now. Please wait a minute and try again.
        </p>
      )}
      <Button type="submit" variant="outline" loading={state === "sending"}>
        Send a new verification link
      </Button>
    </form>
  );
}

function Verification() {
  const token = useSearchParams().get("token");
  const [state, setState] = useState<"ready" | "loading" | "done" | "error">(
    "ready",
  );
  const [error, setError] = useState("");
  async function verify() {
    if (!token) return;
    setState("loading");
    try {
      await authApi.verifyEmail(token);
      setState("done");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "This link could not be verified.",
      );
      setState("error");
    }
  }
  return (
    <div className="space-y-5">
      <h1>{state === "done" ? "Email verified." : "Verify your email."}</h1>
      <p className="text-base leading-7 text-ink-500">
        {state === "done"
          ? "Your Medora account is ready. Sign in to continue."
          : token
            ? "Confirm your email address to complete your account verification."
            : "This link is missing its verification token. Open the complete link from your welcome email, or request a new one below."}
      </p>
      {error && (
        <p role="alert" className="rounded-xl bg-rose-50 p-4 text-rose-700">
          {error}
        </p>
      )}
      {token && state !== "done" && state !== "error" && (
        <Button onClick={verify} loading={state === "loading"}>
          Verify email address
        </Button>
      )}
      {(state === "error" || !token) && <ResendVerification />}
      <div>
        <Link href="/login" className="text-brand-600">
          Continue to sign in
        </Link>
      </div>
    </div>
  );
}
export default function VerifyEmailPage() {
  return (
    <Suspense>
      <Verification />
    </Suspense>
  );
}
