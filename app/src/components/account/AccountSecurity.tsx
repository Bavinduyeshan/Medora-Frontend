"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, LogOut, MonitorSmartphone, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { authApi } from "@/lib/api/auth";
import { ApiError } from "@/lib/http";
import { passwordProblem } from "@/lib/password";
import { formatDateTime, timeAgo } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Modal } from "@/components/ui/Modal";
import {
  EmptyState,
  ErrorState,
  PageHeader,
  Spinner,
} from "@/components/ui/Feedback";
import type { AuthSessionDto } from "@/types/api";

export function describeDevice(
  session: Pick<AuthSessionDto, "deviceName" | "userAgent">,
) {
  if (session.deviceName?.trim()) return session.deviceName.trim();
  const ua = session.userAgent ?? "";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Chrome\//.test(ua)
        ? "Chrome"
        : /Firefox\//.test(ua)
          ? "Firefox"
          : /Safari\//.test(ua)
            ? "Safari"
            : /okhttp|Dart/i.test(ua)
              ? "Medora app"
              : null;
  const os = /iPhone|iPad/.test(ua)
    ? "iOS"
    : /Android/.test(ua)
      ? "Android"
      : /Mac OS X/.test(ua)
        ? "macOS"
        : /Windows/.test(ua)
          ? "Windows"
          : /Linux/.test(ua)
            ? "Linux"
            : null;
  return [browser, os].filter(Boolean).join(" on ") || "Unknown device";
}

function ChangePassword() {
  const { replaceTokens } = useAuth();
  const qc = useQueryClient();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const problem = passwordProblem(next);
    if (problem) return setError(problem);
    if (next !== confirm) return setError("The new passwords don’t match.");
    if (next === current)
      return setError("Choose a password you haven’t used here.");
    setBusy(true);
    try {
      const tokens = await authApi.changePassword({
        currentPassword: current,
        newPassword: next,
      });
      replaceTokens(tokens);
      setCurrent("");
      setNext("");
      setConfirm("");
      toast.success("Password changed. Your other devices were signed out.");
      await qc.invalidateQueries({ queryKey: ["auth-sessions"] });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not change your password.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardContent>
        <h2 className="flex items-center gap-2 text-lg font-semibold text-ink-950">
          <KeyRound className="h-5 w-5 text-brand-600" aria-hidden="true" />{" "}
          Change password
        </h2>
        <p className="mt-1 text-sm text-ink-500">
          Changing your password signs you out on every other device.
        </p>
        <form onSubmit={submit} className="mt-5 space-y-4">
          <Field label="Current password" required>
            <PasswordInput
              required
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
            />
          </Field>
          <Field
            label="New password"
            required
            hint="8+ characters with uppercase, lowercase, and a number."
          >
            <PasswordInput
              required
              minLength={8}
              autoComplete="new-password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
            />
          </Field>
          <Field label="Confirm new password" required>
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
              className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700"
            >
              {error}
            </p>
          )}
          <Button type="submit" loading={busy}>
            Update password
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function Sessions() {
  const { logout } = useAuth();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);
  const [allBusy, setAllBusy] = useState(false);
  const query = useQuery({
    queryKey: ["auth-sessions"],
    queryFn: () => authApi.sessions(),
  });
  const sessions = [...(query.data ?? [])].sort(
    (a, b) => Number(b.current) - Number(a.current),
  );

  async function revoke(session: AuthSessionDto) {
    setBusyId(session.id);
    try {
      await authApi.revokeSession(session.sessionId);
      if (session.current) {
        await logout();
        return;
      }
      toast.success("That device was signed out.");
      await query.refetch();
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Could not sign out that device.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function signOutEverywhere() {
    setAllBusy(true);
    try {
      await authApi.logoutAll();
      toast.success("Signed out on every device.");
      await logout();
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Could not sign out everywhere.",
      );
      setAllBusy(false);
    }
  }

  return (
    <Card>
      <CardContent>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-ink-950">
              <MonitorSmartphone
                className="h-5 w-5 text-brand-600"
                aria-hidden="true"
              />{" "}
              Where you’re signed in
            </h2>
            <p className="mt-1 text-sm text-ink-500">
              Sign out any device you don’t recognise.
            </p>
          </div>
          <Button
            variant="danger"
            size="sm"
            icon={<LogOut className="h-4 w-4" />}
            onClick={() => setConfirmAll(true)}
            disabled={!sessions.length}
          >
            Sign out everywhere
          </Button>
        </div>
        <div className="mt-5 space-y-3">
          {query.isLoading && (
            <div className="flex justify-center py-8">
              <Spinner />
            </div>
          )}
          {query.error && (
            <ErrorState
              message={query.error.message}
              onRetry={() => query.refetch()}
            />
          )}
          {query.data && !sessions.length && (
            <EmptyState icon={ShieldCheck} title="No active sessions" />
          )}
          {sessions.map((s) => (
            <div
              key={s.id}
              className="flex flex-col gap-3 rounded-xl border border-ink-100 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink-900">
                  {describeDevice(s)}
                  {s.current && <Badge tone="success">This device</Badge>}
                </p>
                <p className="mt-1 text-xs text-ink-500">
                  {[
                    s.ipAddress,
                    `Signed in ${formatDateTime(s.createdAt)}`,
                    s.lastUsedAt ? `active ${timeAgo(s.lastUsedAt)}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <Button
                size="sm"
                variant={s.current ? "outline" : "ghost"}
                loading={busyId === s.id}
                disabled={!!busyId}
                onClick={() => revoke(s)}
              >
                {s.current ? "Sign out here" : "Sign out"}
              </Button>
            </div>
          ))}
        </div>
      </CardContent>
      <Modal
        isOpen={confirmAll}
        onClose={() => !allBusy && setConfirmAll(false)}
        title="Sign out everywhere?"
        description="Every device, including this one, will be signed out. You’ll need your password to sign in again."
        size="sm"
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setConfirmAll(false)}
              disabled={allBusy}
            >
              Keep me signed in
            </Button>
            <Button
              variant="danger"
              loading={allBusy}
              onClick={signOutEverywhere}
            >
              Sign out everywhere
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-600">
          Use this if you’ve lost a device or think someone else knows your
          password.
        </p>
      </Modal>
    </Card>
  );
}

export function AccountSecurity() {
  const { user } = useAuth();
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account"
        title="Account security"
        description={`Manage the password and signed-in devices for ${user?.email ?? "your account"}.`}
      />
      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <ChangePassword />
        <Sessions />
      </div>
    </div>
  );
}
