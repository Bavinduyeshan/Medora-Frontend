"use client";

import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import { AlertTriangle, Phone, Plus } from "lucide-react";
import { formatBloodGroup } from "@/lib/utils";
import { groupCode } from "@/lib/qr";
import { MedoraMark } from "@/components/ui/BrandMark";

/** Everything printed on a CR80 Medora emergency card. */
export interface CardFaceData {
  fullName: string;
  patientRef: string;
  bloodGroup?: string | null;
  /** true / allergy text → alert shown; false / empty → "none recorded". */
  allergyAlert?: boolean | string | null;
  photoUrl?: string | null;
  cardUrl: string;
  publicCode: string;
}

/** Size in card millimetres; `--u` is 1mm in print and scales on screen. */
const u = (mm: number) => `calc(var(--u) * ${mm})`;
const RED = "#b3132b";
const INK = "#0b1220";

function initialsOf(name: string) {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "M"
  );
}

export function CardFront({ data }: { data: CardFaceData }) {
  const blood = data.bloodGroup ? formatBloodGroup(data.bloodGroup) : "—";
  // The backend sends a boolean flag; tolerate text for older data.
  const alertValue = data.allergyAlert;
  const allergy =
    typeof alertValue === "string"
      ? alertValue.trim()
      : alertValue === true
        ? "ALERT"
        : "";
  return (
    <div
      className="cr80-face relative flex flex-col overflow-hidden bg-white"
      style={{
        width: u(85.6),
        height: u(54),
        borderRadius: u(3.18),
        color: INK,
      }}
      aria-label="Emergency card, front"
    >
      <div
        className="flex items-center justify-between text-white"
        style={{ background: RED, height: u(9), padding: `0 ${u(4)}` }}
      >
        <span
          className="flex items-center font-bold"
          style={{ gap: u(1.6), fontSize: u(2.7), letterSpacing: "0.06em" }}
        >
          <span
            className="flex items-center justify-center bg-white"
            style={{
              width: u(5),
              height: u(5),
              borderRadius: u(1.2),
              color: RED,
            }}
          >
            <Plus
              style={{ width: u(4), height: u(4) }}
              strokeWidth={3.2}
              aria-hidden="true"
            />
          </span>
          EMERGENCY CARD
        </span>
        <span
          className="flex items-center font-bold"
          style={{ fontSize: u(3), letterSpacing: "-0.03em", gap: u(0.8) }}
        >
          <span
            style={{ width: u(3.6), height: u(3.6), display: "inline-flex" }}
          >
            <MedoraMark title={null} className="h-full w-full" />
          </span>
          medora
        </span>
      </div>
      <div
        className="flex flex-1"
        style={{ gap: u(3.4), padding: `${u(3.2)} ${u(4)} 0` }}
      >
        <div
          className="shrink-0 overflow-hidden bg-[#eef2f7]"
          style={{
            width: u(19),
            height: u(23.5),
            borderRadius: u(1.6),
            border: `${u(0.3)} solid #d9e1ed`,
          }}
        >
          {data.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL; must print as-is
            <img
              src={data.photoUrl}
              alt=""
              className="h-full w-full object-cover"
            />
          ) : (
            <span
              className="flex h-full w-full items-center justify-center font-semibold text-[#5f6f85]"
              style={{ fontSize: u(6) }}
            >
              {initialsOf(data.fullName)}
            </span>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <span
            className="font-semibold uppercase text-[#5f6f85]"
            style={{ fontSize: u(1.9), letterSpacing: "0.08em" }}
          >
            Name
          </span>
          <span
            className="font-bold"
            style={{
              fontSize: u(4),
              lineHeight: 1.1,
              marginTop: u(0.4),
              overflowWrap: "anywhere",
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
          >
            {data.fullName}
          </span>
          <span
            className="font-semibold uppercase text-[#5f6f85]"
            style={{
              fontSize: u(1.9),
              letterSpacing: "0.08em",
              marginTop: u(2.2),
            }}
          >
            Medora ref
          </span>
          <span
            className="font-mono font-semibold"
            style={{ fontSize: u(3), marginTop: u(0.3) }}
          >
            {data.patientRef}
          </span>
        </div>
        <div
          className="flex shrink-0 flex-col items-center justify-center text-white"
          style={{
            background: RED,
            width: u(15),
            height: u(15),
            borderRadius: u(2),
          }}
        >
          <span
            className="font-semibold uppercase"
            style={{ fontSize: u(1.7), letterSpacing: "0.06em" }}
          >
            Blood
          </span>
          <span
            className="font-extrabold"
            style={{ fontSize: u(blood.length > 3 ? 4 : 6), lineHeight: 1 }}
          >
            {blood}
          </span>
        </div>
      </div>
      <div
        className="flex items-center font-bold"
        style={{
          margin: `${u(2.4)} ${u(4)} ${u(3.2)}`,
          padding: `${u(1.4)} ${u(2.4)}`,
          gap: u(1.6),
          borderRadius: u(1.4),
          fontSize: u(2.5),
          lineHeight: 1.2,
          background: allergy ? "#fff1c2" : "#eef2f7",
          border: `${u(0.35)} solid ${allergy ? "#b45309" : "#d9e1ed"}`,
          color: allergy ? "#7a2e00" : "#445166",
        }}
      >
        <AlertTriangle
          style={{ width: u(3.4), height: u(3.4), flexShrink: 0 }}
          aria-hidden="true"
        />
        <span
          style={{
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {!allergy
            ? "No known allergies recorded"
            : allergy === "ALERT"
              ? "ALLERGY ALERT · scan for details"
              : `ALLERGY: ${allergy}`}
        </span>
      </div>
    </div>
  );
}

export function CardBack({ data }: { data: CardFaceData }) {
  const shortUrl = data.cardUrl.replace(/^https?:\/\//i, "");
  return (
    <div
      className="cr80-face relative flex overflow-hidden bg-white"
      style={{
        width: u(85.6),
        height: u(54),
        borderRadius: u(3.18),
        color: INK,
        padding: u(3.4),
        gap: u(3),
      }}
      aria-label="Emergency card, back"
    >
      <div
        className="shrink-0 bg-white"
        style={{
          width: u(40),
          height: u(40),
          marginTop: u(3.4),
          padding: u(1.4),
          border: `${u(0.3)} solid #d9e1ed`,
          borderRadius: u(1.6),
        }}
      >
        <QRCodeSVG
          value={data.cardUrl}
          level="H"
          size={512}
          marginSize={0}
          bgColor="#ffffff"
          fgColor="#000000"
          title="Medora emergency card QR code"
          style={{ width: "100%", height: "100%", display: "block" }}
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <span
          className="font-extrabold"
          style={{ fontSize: u(3.1), lineHeight: 1.12, color: RED }}
        >
          IN AN EMERGENCY SCAN WITH ANY PHONE CAMERA
        </span>
        <span
          className="text-[#445166]"
          style={{ fontSize: u(2), marginTop: u(2.2), lineHeight: 1.3 }}
        >
          No app needed. Or open:
        </span>
        <span
          className="font-mono font-semibold"
          style={{
            fontSize: u(1.85),
            overflowWrap: "anywhere",
            lineHeight: 1.25,
          }}
        >
          {shortUrl}
        </span>
        <span
          className="font-semibold uppercase text-[#5f6f85]"
          style={{
            fontSize: u(1.7),
            letterSpacing: "0.08em",
            marginTop: u(1.8),
          }}
        >
          Card code
        </span>
        <span
          className="font-mono font-bold"
          style={{ fontSize: u(2.45), lineHeight: 1.2, whiteSpace: "nowrap" }}
        >
          {groupCode(data.publicCode)}
        </span>
        <span
          className="mt-auto flex items-center justify-center text-white"
          style={{
            background: RED,
            borderRadius: u(1.6),
            height: u(8.6),
            gap: u(2),
          }}
        >
          <Phone
            style={{ width: u(4), height: u(4), flexShrink: 0 }}
            aria-hidden="true"
          />
          <span className="flex flex-col items-start" style={{ lineHeight: 1 }}>
            <span
              className="font-bold"
              style={{ fontSize: u(1.8), letterSpacing: "0.1em" }}
            >
              AMBULANCE
            </span>
            <span
              className="font-extrabold"
              style={{ fontSize: u(4.4), letterSpacing: "0.02em" }}
            >
              1990
            </span>
          </span>
        </span>
      </div>
    </div>
  );
}

/** Responsive on-screen preview of both faces. */
export function EmergencyCardFaces({
  data,
  invalidLabel,
}: {
  data: CardFaceData;
  invalidLabel?: string;
}) {
  return (
    <div
      className="grid gap-5 md:grid-cols-2"
      style={{ containerType: "inline-size" }}
    >
      {[
        { label: "Front", face: <CardFront data={data} /> },
        { label: "Back", face: <CardBack data={data} /> },
      ].map(({ label, face }) => (
        <figure
          key={label}
          className="min-w-0"
          style={{ containerType: "inline-size" }}
        >
          <div
            className="relative w-fit rounded-[14px] shadow-[0_18px_40px_-18px_rgba(11,18,32,0.45)] ring-1 ring-ink-200"
            style={{ ["--u" as string]: "min(5.2px, calc(100cqw / 85.6))" }}
          >
            {face}
            {invalidLabel && (
              <div className="absolute inset-0 flex items-center justify-center rounded-[14px] bg-white/80">
                <span className="-rotate-6 rounded-lg border-4 border-rose-700 px-4 py-1 text-xl font-extrabold uppercase tracking-wider text-rose-700">
                  {invalidLabel}
                </span>
              </div>
            )}
          </div>
          <figcaption className="mt-2 text-xs font-semibold uppercase tracking-wider text-ink-500">
            {label}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

const subscribe = () => () => {};

/**
 * Print-only sheet appended to <body>: front and back on separate CR80
 * (85.6 × 54 mm) pages. See `.cr80-print-root` in globals.css.
 */
export function EmergencyCardPrintSheet({ data }: { data: CardFaceData }) {
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  if (!mounted) return null;
  return createPortal(
    <div className="cr80-print-root" aria-hidden="true">
      <div className="cr80-page">
        <CardFront data={data} />
      </div>
      <div className="cr80-page">
        <CardBack data={data} />
      </div>
    </div>,
    document.body,
  );
}
