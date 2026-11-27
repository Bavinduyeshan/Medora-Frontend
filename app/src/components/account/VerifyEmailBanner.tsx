"use client";

import { useState } from "react";
import { MailWarning } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { authApi } from "@/lib/api/auth";
import { Button } from "@/components/ui/Button";

/** Shown inside the portal while the signed-in account's email is unverified. */
export function VerifyEmailBanner() {
  const { user } = useAuth();
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">(
    "idle",
  );
  if (!user || user.emailVerified !== false) return null;
  return (
    <div
      role="status"
      className="mb-6 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="flex items-start gap-2">
        <MailWarning className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <span>
          Please verify your email address ({user.email}).{" "}
          {state === "sent"
            ? "If it still needs verification, a new link is on its way."
            : state === "error"
              ? "We couldn’t send a link just now. Try again in a minute."
              : "Check your inbox for the link, or send a new one."}
        </span>
      </p>
      {state !== "sent" && (
        <Button
          size="sm"
          variant="outline"
          className="shrink-0"
          loading={state === "sending"}
          onClick={async () => {
            setState("sending");
            try {
              await authApi.resendVerification(user.email);
              setState("sent");
            } catch {
              setState("error");
            }
          }}
        >
          Resend verification link
        </Button>
      )}
    </div>
  );
}
