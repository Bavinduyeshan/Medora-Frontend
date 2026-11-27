"use client";

import { useId, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { patientsApi } from "@/lib/api/patients";
import { ApiError } from "@/lib/http";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import type { PatientDto } from "@/types/api";

const PHOTO_MAX = 5 * 1024 * 1024;

export function photoProblem(file: { type: string; size: number }) {
  if (!["image/png", "image/jpeg"].includes(file.type))
    return "Choose a PNG or JPEG photo.";
  if (file.size > PHOTO_MAX) return "Photos must be 5 MB or smaller.";
  return null;
}

/** Owner photo used on the emergency card and (if shared) the public page. */
export function ProfilePhoto({ patient }: { patient: PatientDto }) {
  const qc = useQueryClient();
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"upload" | "remove" | null>(null);
  const [error, setError] = useState("");

  async function upload(file: File) {
    const problem = photoProblem(file);
    if (problem) {
      setError(problem);
      return;
    }
    setError("");
    setBusy("upload");
    try {
      await patientsApi.uploadPhoto(patient.id, file);
      toast.success("Photo updated.");
      await qc.invalidateQueries({ queryKey: ["patient"] });
      await qc.invalidateQueries({ queryKey: ["card-print-data"] });
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 413
          ? "Photos must be 5 MB or smaller."
          : e instanceof ApiError && e.status === 415
            ? "Choose a PNG or JPEG photo."
            : e instanceof Error
              ? e.message
              : "Could not upload the photo.",
      );
    } finally {
      setBusy(null);
      if (input.current) input.current.value = "";
    }
  }

  async function remove() {
    setBusy("remove");
    try {
      await patientsApi.deletePhoto(patient.id);
      toast.success("Photo removed.");
      await qc.invalidateQueries({ queryKey: ["patient"] });
      await qc.invalidateQueries({ queryKey: ["card-print-data"] });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not remove the photo.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card>
      <CardContent className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="flex h-24 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-ink-200 bg-ink-50">
          {patient.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- signed short-lived URL
            <img
              src={patient.photoUrl}
              alt="Your profile photo"
              className="h-full w-full object-cover"
            />
          ) : (
            <UserRound className="h-9 w-9 text-ink-300" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold text-ink-950">
            Profile photo
          </h2>
          <p className="mt-1 text-sm text-ink-500">
            Printed on your emergency card so responders can recognise you. PNG
            or JPEG, up to 5 MB. A clear, front-facing photo works best.
          </p>
          <input
            ref={input}
            id={inputId}
            type="file"
            accept="image/png,image/jpeg"
            className="sr-only"
            aria-label="Choose a profile photo"
            tabIndex={-1}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void upload(file);
            }}
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              loading={busy === "upload"}
              disabled={!!busy}
              icon={<Camera className="h-4 w-4" />}
              onClick={() => input.current?.click()}
            >
              {patient.photoUrl ? "Change photo" : "Upload photo"}
            </Button>
            {patient.photoUrl && (
              <Button
                size="sm"
                variant="ghost"
                loading={busy === "remove"}
                disabled={!!busy}
                icon={<Trash2 className="h-4 w-4" />}
                onClick={remove}
              >
                Remove
              </Button>
            )}
          </div>
          {error && (
            <p role="alert" className="mt-2 text-sm text-rose-700">
              {error}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
