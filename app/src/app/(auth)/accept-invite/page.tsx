"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { authApi } from "@/lib/api/auth";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/http";
import { passwordProblem } from "@/lib/password";
import { roleHomePath } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { PasswordInput } from "@/components/ui/PasswordInput";

function AcceptInviteForm() {
  const token = useSearchParams().get("token");
  const router = useRouter();
  const { startSession } = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const problem = passwordProblem(password);
    if (problem) return setError(problem);
    if (password !== confirm) return setError("Passwords do not match.");
    if (!token) return;
    setLoading(true);
    try {
      const tokens = await authApi.acceptInvite(token, password);
      const me = await startSession(tokens);
      toast.success(`Welcome to Medora, ${me.username}`);
      router.replace(roleHomePath(me.role));
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "This invitation could not be accepted. Ask your administrator to resend it.",
      );
      setLoading(false);
    }
  }

  return (
    <div>
      <p className="mb-4 text-xs font-semibold uppercase tracking-[.12em] text-brand-600">
        Staff invitation
      </p>
      <h1>Set up your Medora account.</h1>
      {!token ? (
        <p role="alert" className="mt-4 text-sm leading-6 text-ink-500">
          This invitation link is incomplete. Open the full link from your
          invitation email, or ask your administrator to resend it.
        </p>
      ) : (
        <>
          <p className="mb-7 mt-3 text-sm leading-7 text-ink-500">
            Choose a password to activate your account. Invitations expire after
            72 hours.
          </p>
          <form onSubmit={submit} className="space-y-5">
            <Field
              label="New password"
              required
              hint="8+ characters with uppercase, lowercase, and a number."
            >
              <PasswordInput
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            <Field label="Confirm password" required>
              <PasswordInput
                required
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </Field>
            {error && (
              <p
                role="alert"
                className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700"
              >
                {error}
              </p>
            )}
            <Button
              type="submit"
              size="lg"
              className="w-full"
              loading={loading}
            >
              Activate account and sign in
            </Button>
          </form>
        </>
      )}
      <Link
        href="/login"
        className="mt-7 inline-flex text-sm font-medium text-brand-600"
      >
        Already set up? Sign in
      </Link>
    </div>
  );
}

export default function AcceptInvitePage() {
  return (
    <Suspense>
      <AcceptInviteForm />
    </Suspense>
  );
}
