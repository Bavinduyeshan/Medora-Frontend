import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { PublicEmergencyClient } from "./PublicEmergencyClient";

// No personal data in the title; never index, cache or leak the code onward.
export const metadata: Metadata = {
  title: "Medora emergency card",
  description: "Emergency information shared by a Medora card holder.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false, noimageindex: true },
  },
  referrer: "no-referrer",
};

export const viewport: Viewport = {
  themeColor: "#b3132b",
  width: "device-width",
  initialScale: 1,
};

export default async function EmergencyCardPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  // Render per request; the profile itself is fetched by the viewer's browser
  // so rate limiting and scan logging see the real scanner, not this server.
  await connection();
  const { code } = await params;
  return <PublicEmergencyClient code={code} />;
}
