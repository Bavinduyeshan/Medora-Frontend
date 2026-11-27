import {
  AlertTriangle,
  Ambulance,
  HeartPulse,
  Phone,
  Pill,
  ShieldAlert,
  Stethoscope,
  UserRound,
} from "lucide-react";
import type { PublicEmergencyProfile } from "@/types/api";
import { formatBloodGroup } from "@/lib/utils";
import { telHref } from "@/lib/qr";
import { relationshipLabel } from "@/lib/utils";
import { MedoraMark } from "@/components/ui/BrandMark";

function AmbulanceButton({
  number,
  sticky,
}: {
  number: string;
  sticky?: boolean;
}) {
  const href = telHref(number) ?? "tel:1990";
  return (
    <a
      href={href}
      className={
        sticky
          ? "flex h-16 w-full items-center justify-center gap-3 rounded-2xl bg-[#b3132b] text-xl font-extrabold text-white shadow-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#b3132b]/40 active:bg-[#8f0f22]"
          : "flex h-16 w-full items-center justify-center gap-3 rounded-2xl bg-[#b3132b] text-xl font-extrabold text-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#b3132b]/40 active:bg-[#8f0f22]"
      }
    >
      <Ambulance className="h-7 w-7" aria-hidden="true" />
      Call {number} ambulance
    </a>
  );
}

function Block({
  icon: Icon,
  title,
  children,
  tone = "plain",
}: {
  icon: typeof AlertTriangle;
  title: string;
  children: React.ReactNode;
  tone?: "alert" | "plain";
}) {
  return (
    <section
      className={
        tone === "alert"
          ? "rounded-2xl border-[3px] border-[#b3132b] bg-[#fff4f5] p-4"
          : "rounded-2xl border-2 border-[#d9e1ed] bg-white p-4"
      }
    >
      <h2
        className={`flex items-center gap-2 text-base font-extrabold uppercase tracking-wide ${tone === "alert" ? "text-[#b3132b]" : "text-[#2f3a4c]"}`}
      >
        <Icon className="h-5 w-5 shrink-0" aria-hidden="true" /> {title}
      </h2>
      <div className="mt-2 whitespace-pre-wrap text-xl font-semibold leading-snug text-[#0b1220]">
        {children}
      </div>
    </section>
  );
}

function Shell({
  children,
  preview,
}: {
  children: React.ReactNode;
  preview?: boolean;
}) {
  return (
    <div className="bg-white text-[#0b1220]">
      <div className="flex items-center justify-between bg-[#b3132b] px-4 py-3 text-white">
        <p className="text-sm font-extrabold uppercase tracking-[0.12em]">
          Medical emergency info
        </p>
        <p className="flex items-center gap-1.5 text-lg font-bold tracking-tight">
          <MedoraMark className="h-6 w-6" title={null} />
          medora
        </p>
      </div>
      <div
        className={
          preview ? "space-y-4 p-4" : "mx-auto max-w-xl space-y-4 p-4 pb-28"
        }
      >
        {children}
      </div>
    </div>
  );
}

/** Consent-off, LOST and REVOKED all render the same safe minimum. */
export function EmergencyMessage({
  title,
  body,
  ambulanceNumber = "1990",
  preview,
  action,
}: {
  title: string;
  body: string;
  ambulanceNumber?: string;
  preview?: boolean;
  action?: React.ReactNode;
}) {
  return (
    <Shell preview={preview}>
      <div className="rounded-2xl border-2 border-[#d9e1ed] p-5">
        <ShieldAlert className="h-9 w-9 text-[#b3132b]" aria-hidden="true" />
        <h1 className="mt-3 text-2xl font-extrabold leading-tight">{title}</h1>
        <p className="mt-2 text-lg leading-relaxed text-[#2f3a4c]">{body}</p>
      </div>
      {action}
      <AmbulanceButton number={ambulanceNumber} />
    </Shell>
  );
}

export function EmergencyProfileView({
  profile,
  preview = false,
}: {
  profile: PublicEmergencyProfile;
  preview?: boolean;
}) {
  const ambulance = profile.ambulanceNumber || "1990";
  if (profile.status === "LOST" || profile.status === "REVOKED")
    return (
      <EmergencyMessage
        preview={preview}
        ambulanceNumber={ambulance}
        title={
          profile.status === "LOST"
            ? "This card has been reported lost"
            : "This card is no longer valid"
        }
        body="The details on this card are not available. If someone needs help, call an ambulance now."
      />
    );
  if (profile.consentGiven === false)
    return (
      <EmergencyMessage
        preview={preview}
        ambulanceNumber={ambulance}
        title="No emergency details shared"
        body={`This person carries a Medora card but has not shared emergency details. Call ${ambulance}.`}
      />
    );

  const facts = [
    profile.age != null ? `${profile.age} years` : null,
    profile.city,
    profile.nicLast4 ? `NIC ••••${profile.nicLast4}` : null,
  ].filter(Boolean);
  const contacts = profile.contacts ?? [];

  return (
    <Shell preview={preview}>
      <header className="flex items-center gap-4">
        {profile.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- signed, short-lived URL
          <img
            src={profile.photoUrl}
            alt="Photo of the card holder"
            className="h-20 w-20 shrink-0 rounded-2xl border-2 border-[#d9e1ed] object-cover"
          />
        ) : (
          <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-[#eef2f7]">
            <UserRound className="h-9 w-9 text-[#5f6f85]" aria-hidden="true" />
          </span>
        )}
        <div className="min-w-0">
          <h1 className="text-3xl font-extrabold leading-tight [overflow-wrap:anywhere]">
            {profile.displayName || "Medora card holder"}
          </h1>
          {facts.length > 0 && (
            <p className="mt-1 text-lg font-semibold text-[#2f3a4c]">
              {facts.join(" · ")}
            </p>
          )}
        </div>
      </header>

      {profile.allergies != null && (
        <Block
          icon={AlertTriangle}
          title="Allergies"
          tone={profile.allergies.trim() ? "alert" : "plain"}
        >
          {profile.allergies.trim() || "No known allergies recorded"}
        </Block>
      )}
      {profile.bloodGroup && (
        <section className="flex items-center justify-between rounded-2xl border-2 border-[#d9e1ed] p-4">
          <h2 className="flex items-center gap-2 text-base font-extrabold uppercase tracking-wide text-[#2f3a4c]">
            <HeartPulse className="h-5 w-5" aria-hidden="true" /> Blood group
          </h2>
          <p className="rounded-xl bg-[#b3132b] px-4 py-1 text-3xl font-extrabold text-white">
            {formatBloodGroup(profile.bloodGroup)}
          </p>
        </section>
      )}
      {!!profile.conditions?.trim() && (
        <Block icon={Stethoscope} title="Medical conditions">
          {profile.conditions}
        </Block>
      )}
      {!!profile.criticalMedications?.trim() && (
        <Block icon={Pill} title="Critical medications" tone="alert">
          {profile.criticalMedications}
        </Block>
      )}
      {!!profile.emergencyNotes?.trim() && (
        <Block icon={ShieldAlert} title="Notes for responders">
          {profile.emergencyNotes}
        </Block>
      )}
      {profile.organDonor === true && (
        <p className="rounded-2xl bg-[#eef2f7] p-4 text-lg font-bold">
          Registered organ donor
        </p>
      )}

      {contacts.length > 0 && (
        <section aria-labelledby="guardians-heading" className="space-y-3">
          <h2
            id="guardians-heading"
            className="text-base font-extrabold uppercase tracking-wide text-[#2f3a4c]"
          >
            Call a guardian
          </h2>
          {contacts.map((contact, index) => {
            const main = telHref(contact.phone);
            const alt = telHref(contact.altPhone);
            return (
              <div
                key={`${contact.name}-${index}`}
                className="rounded-2xl border-2 border-[#d9e1ed] p-3"
              >
                <p className="px-1 text-lg font-bold leading-tight">
                  {contact.name}
                  {contact.relationship && (
                    <span className="font-semibold text-[#445166]">
                      {" "}
                      · {relationshipLabel(contact.relationship)}
                    </span>
                  )}
                </p>
                {contact.address && (
                  <p className="px-1 text-base text-[#445166]">
                    {contact.address}
                  </p>
                )}
                <div className="mt-2 grid gap-2">
                  {main && (
                    <a
                      href={main}
                      className="flex min-h-14 items-center justify-center gap-3 rounded-xl bg-[#0b1220] px-4 text-lg font-bold text-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#235edc]/50 active:bg-[#2f3a4c]"
                    >
                      <Phone className="h-5 w-5" aria-hidden="true" />
                      Call {contact.name.split(" ")[0]} · {contact.phone}
                    </a>
                  )}
                  {alt && (
                    <a
                      href={alt}
                      className="flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-[#0b1220] px-4 text-base font-bold focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#235edc]/50"
                    >
                      <Phone className="h-4 w-4" aria-hidden="true" /> Other
                      number · {contact.altPhone}
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      )}

      <AmbulanceButton number={ambulance} />
      <p className="text-sm leading-relaxed text-[#445166]">
        Shared by the card holder through {profile.issuer || "Medora"}. Details
        are self-reported — confirm with medical staff where possible.
      </p>
      {!preview && (
        <div className="fixed inset-x-0 bottom-0 z-10 border-t border-[#d9e1ed] bg-white/95 p-3 backdrop-blur">
          <div className="mx-auto max-w-xl">
            <AmbulanceButton number={ambulance} sticky />
          </div>
        </div>
      )}
    </Shell>
  );
}
