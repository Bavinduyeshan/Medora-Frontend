"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CameraOff, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/Button";

type ScannerState =
  | "idle"
  | "starting"
  | "scanning"
  | "denied"
  | "no-camera"
  | "busy"
  | "insecure"
  | "unsupported"
  | "error";

const MESSAGES: Partial<Record<ScannerState, string>> = {
  denied:
    "Camera access was blocked. Allow camera access in your browser settings, or type the code below.",
  "no-camera":
    "No camera was found on this device. Type the code below instead.",
  busy: "The camera is being used by another app. Close it and try again.",
  insecure:
    "The camera needs a secure (HTTPS) connection. Type the code below instead.",
  unsupported:
    "This browser can’t use the camera for scanning. Type the code below instead.",
  error: "The camera couldn’t start. Try again or type the code below.",
};

const SCAN_INTERVAL_MS = 140;
const MAX_FRAME_WIDTH = 720;

/**
 * Camera QR reader: getUserMedia + jsQR on a throttled canvas loop. The camera
 * is released on detection, on "Stop", and whenever the component unmounts
 * (e.g. when its dialog closes).
 */
export function QrCameraScanner({
  onDetected,
  disabled,
}: {
  onDetected: (text: string) => void;
  disabled?: boolean;
}) {
  const [state, setState] = useState<ScannerState>("idle");
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const frameRef = useRef<number | null>(null);
  const runningRef = useRef(false);
  const detectedRef = useRef(onDetected);
  useEffect(() => {
    detectedRef.current = onDetected;
  }, [onDetected]);

  const stop = useCallback(() => {
    runningRef.current = false;
    if (frameRef.current != null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  useEffect(() => stop, [stop]);

  const start = useCallback(async () => {
    if (typeof window === "undefined") return;
    if (!window.isSecureContext) {
      setState("insecure");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setState("unsupported");
      return;
    }
    setState("starting");
    try {
      const [{ default: jsQR }, stream] = await Promise.all([
        import("jsqr"),
        navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        }),
      ]);
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        stop();
        return;
      }
      video.srcObject = stream;
      await video.play().catch(() => undefined);
      runningRef.current = true;
      setState("scanning");
      const canvas = (canvasRef.current ??= document.createElement("canvas"));
      const context = canvas.getContext("2d", { willReadFrequently: true });
      let last = 0;
      const tick = (now: number) => {
        if (!runningRef.current) return;
        frameRef.current = requestAnimationFrame(tick);
        if (now - last < SCAN_INTERVAL_MS) return;
        last = now;
        if (!context || video.readyState < video.HAVE_CURRENT_DATA) return;
        const scale = Math.min(1, MAX_FRAME_WIDTH / (video.videoWidth || 1));
        const width = Math.max(1, Math.floor(video.videoWidth * scale));
        const height = Math.max(1, Math.floor(video.videoHeight * scale));
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
        context.drawImage(video, 0, 0, width, height);
        const image = context.getImageData(0, 0, width, height);
        const code = jsQR(image.data, width, height, {
          inversionAttempts: "dontInvert",
        });
        if (code?.data) {
          stop();
          setState("idle");
          detectedRef.current(code.data);
        }
      };
      frameRef.current = requestAnimationFrame(tick);
    } catch (error) {
      stop();
      const name = (error as { name?: string })?.name;
      setState(
        name === "NotAllowedError" || name === "SecurityError"
          ? "denied"
          : name === "NotFoundError" || name === "OverconstrainedError"
            ? "no-camera"
            : name === "NotReadableError"
              ? "busy"
              : "error",
      );
    }
  }, [stop]);

  const active = state === "starting" || state === "scanning";
  const message = MESSAGES[state];

  return (
    <div className="space-y-3">
      <div
        className={
          active ? "relative overflow-hidden rounded-2xl bg-ink-950" : "hidden"
        }
      >
        <video
          ref={videoRef}
          className="aspect-[4/3] w-full object-cover"
          playsInline
          muted
          aria-label="Camera preview for QR scanning"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[14%] rounded-2xl border-2 border-white/80 shadow-[0_0_0_9999px_rgba(5,9,20,0.35)]"
        />
        {state === "starting" && (
          <div className="absolute inset-0 flex items-center justify-center text-white">
            <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
            <span className="sr-only">Starting camera…</span>
          </div>
        )}
        <p
          role="status"
          className="absolute inset-x-0 bottom-0 bg-ink-950/70 px-3 py-2 text-center text-sm text-white"
        >
          {state === "scanning"
            ? "Point the camera at the QR code on the card"
            : "Starting camera…"}
        </p>
        <button
          type="button"
          onClick={() => {
            stop();
            setState("idle");
          }}
          aria-label="Stop camera"
          className="absolute right-2 top-2 flex h-10 w-10 items-center justify-center rounded-full bg-ink-950/70 text-white hover:bg-ink-950"
        >
          <X size={18} />
        </button>
      </div>
      {!active && (
        <Button
          type="button"
          variant="outline"
          className="w-full"
          disabled={disabled}
          icon={<Camera className="h-4 w-4" />}
          onClick={start}
        >
          {state === "idle" ? "Scan with camera" : "Try the camera again"}
        </Button>
      )}
      {message && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800"
        >
          <CameraOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {message}
        </p>
      )}
    </div>
  );
}
