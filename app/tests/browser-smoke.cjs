/* eslint-disable @typescript-eslint/no-require-imports -- Node browser integration runner. */
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const artifacts =
  process.env.MEDORA_TEST_ARTIFACTS || require("node:os").tmpdir();
fs.mkdirSync(artifacts, { recursive: true });
const base = process.env.MEDORA_PREVIEW_BASE || "http://127.0.0.1:3116";
const stamp = "2026-11-06T09:00:00Z";
const ids = {
  user: "10000000-0000-4000-8000-000000000001",
  patient: "20000000-0000-4000-8000-000000000001",
  doctor: "30000000-0000-4000-8000-000000000001",
  tenant: "40000000-0000-4000-8000-000000000001",
  record: "50000000-0000-4000-8000-000000000001",
  appointment: "60000000-0000-4000-8000-000000000001",
};
const tenant = {
  tenantId: ids.tenant,
  name: "Demo Care Hospital",
  type: "HOSPITAL",
  status: "APPROVED",
  address: "100 Sample Road",
  city: "Colombo",
  province: "Western",
  postalCode: "00100",
  country: "Sri Lanka",
  phone: "+94000000000",
  email: "facility@example.com",
  registrationNumber: "DEMO-001",
  createdAt: stamp,
};
const patient = {
  patientId: ids.patient,
  userId: ids.user,
  firstName: "Sample",
  lastName: "Patient",
  dateOfBirth: "1998-05-16",
  gender: "PREFER_NOT_TO_SAY",
  bloodGroup: "O_POSITIVE",
  nationalId: "DEMO-ID",
  email: "patient@example.com",
  phone: "+94000000000",
  emergencyContactName: "Sample Contact",
  emergencyContactPhone: "+94000000001",
  address: "10 Example Lane",
  city: "Colombo",
  province: "Western",
  allergies: "Example allergy",
  chronicConditions: "None recorded",
  createdAt: stamp,
};
const doctor = {
  doctorId: ids.doctor,
  userId: ids.user,
  firstName: "Sample",
  lastName: "Doctor",
  email: "doctor@example.com",
  phone: "+94000000000",
  slmcNumber: "DEMO-REG",
  specialization: "General Medicine",
  experienceYears: 5,
  isActive: true,
  createdAt: stamp,
};
const affiliation = {
  affiliationId: "aff-1",
  doctorId: ids.doctor,
  tenantId: ids.tenant,
  tenantName: tenant.name,
  roleAtTenant: "Consultant",
  status: "ACTIVE",
  createdAt: stamp,
};
const record = {
  recordId: ids.record,
  patientId: ids.patient,
  doctorId: ids.doctor,
  doctorName: "Dr. Sample Doctor",
  tenantId: ids.tenant,
  chiefComplaint: "Example consultation",
  diagnosis: "Sample care record",
  treatments: "Example follow-up notes",
  status: "FINAL",
  visibility: "ALL_DOCTORS",
  createdAt: stamp,
  bloodPressure: "120/80",
  pulseRate: 72,
};
const appointment = {
  appointmentId: ids.appointment,
  patientId: ids.patient,
  doctorId: ids.doctor,
  tenantId: ids.tenant,
  appointmentStart: "2026-12-10T10:00:00Z",
  appointmentEnd: "2026-12-10T10:30:00Z",
  reason: "Sample follow-up",
  status: "SCHEDULED",
  createdAt: stamp,
};
const prescription = {
  prescriptionId: "rx-1",
  recordId: ids.record,
  patientId: ids.patient,
  notes: "Example prescription",
  items: [
    {
      itemId: "item-1",
      medicineName: "Example medication",
      dosage: "Example dosage",
      frequency: "As recorded",
      duration: "Example duration",
      route: "ORAL",
      quantity: 1,
    },
  ],
  dateIssued: stamp,
};
const lab = {
  labReportId: "lab-1",
  recordId: ids.record,
  patientId: ids.patient,
  tenantId: ids.tenant,
  reportFilename: "Example lab results",
  reportType: "Blood Test",
  reportUrl: "https://storage.example.com/result.pdf",
  notes: "Sample diagnostic summary",
  testDate: "2026-11-01",
  uploadedAt: stamp,
};
const schedule = {
  scheduleId: "schedule-1",
  doctorId: ids.doctor,
  tenantId: ids.tenant,
  dayOfWeek: 1,
  startTime: "09:00:00",
  endTime: "17:00:00",
  slotDurationMins: 15,
  maxPatients: 20,
  isAvailable: true,
};
const report = {
  reportId: "report-1",
  reportType: "TENANT_ACTIVITY",
  status: "COMPLETED",
  tenantId: ids.tenant,
  requestedBy: ids.user,
  resultSummary: "Generated facility activity report",
  payload: { appointments: [appointment], auditLogs: { totalElements: 1 } },
  createdAt: stamp,
  completedAt: stamp,
};
const card = {
  cardId: "card-1",
  patientId: ids.patient,
  publicCode: "7Gk2PqX9aLm3Ns8T",
  cardUrl: "http://127.0.0.1:3116/e/7Gk2PqX9aLm3Ns8T",
  status: "ACTIVE",
  printStatus: "ORDERED",
  issuedAt: stamp,
  scanCount: 2,
  lastScannedAt: stamp,
};
const printData = {
  card,
  fullName: "Sample Patient",
  patientRef: "MED-0001-2345",
  bloodGroup: "O_POSITIVE",
  allergyAlert: "Example allergy",
  dateOfBirth: "1998-05-16",
  photoUrl: null,
  cardUrl: card.cardUrl,
  primaryContactPhone: "+94000000001",
};
const contact = {
  contactId: "contact-1",
  name: "Sample Contact",
  relationship: "Parent",
  phone: "+94000000001",
  altPhone: null,
  address: "10 Example Lane",
  primary: true,
  notifyOnScan: true,
  sortOrder: 0,
};
const settings = {
  consentGiven: true,
  consentGivenAt: stamp,
  consentVersion: "2026-11",
  showFullName: true,
  showPhoto: true,
  showAge: true,
  showBloodGroup: true,
  showAllergies: true,
  showConditions: true,
  showMedications: true,
  showContacts: true,
  showContactAddress: false,
  showNicLast4: false,
  showCity: false,
  criticalMedications: "Example medication",
  emergencyNotes: "",
  organDonor: false,
};
const slotDay = (date) => ({
  date,
  slots: [
    { start: `${date}T03:30:00Z`, end: `${date}T03:45:00Z`, available: false },
    { start: `${date}T03:45:00Z`, end: `${date}T04:00:00Z`, available: true },
    { start: `${date}T04:00:00Z`, end: `${date}T04:15:00Z`, available: true },
  ],
});
const paged = (content) => ({
  content,
  totalElements: content.length,
  totalPages: 1,
  page: 0,
  size: 20,
  last: true,
});
(async () => {
  const browser = await chromium.launch({
    ...(process.env.MEDORA_BROWSER_PATH
      ? { executablePath: process.env.MEDORA_BROWSER_PATH }
      : {}),
    headless: true,
  });
  const result = { routes: [], flows: [], failures: [] };
  try {
    for (const role of [
      "PATIENT",
      "DOCTOR",
      "HOSPITAL_ADMIN",
      "RECEPTIONIST",
      "LAB_TECHNICIAN",
      "ADMIN",
    ]) {
      const ctx = await browser.newContext({
        viewport: { width: 1440, height: 1000 },
      });
      await ctx.addCookies(
        ["hp_at", "hp_rt", "hp_role", "hp_uid"].map((name, i) => ({
          name,
          value: ["mock-access", "mock-refresh", role, ids.user][i],
          url: base,
        })),
      );
      const user = {
        userId: ids.user,
        username: "Sample User",
        email: "sample@example.com",
        role,
        tenantId: ["HOSPITAL_ADMIN", "RECEPTIONIST", "LAB_TECHNICIAN"].includes(
          role,
        )
          ? ids.tenant
          : null,
        status: "ACTIVE",
        emailVerified: true,
        createdAt: stamp,
      };
      const requests = [];
      const unknown = [];
      await ctx.route("**/api/**", async (route) => {
        const req = route.request(),
          p = new URL(req.url()).pathname,
          m = req.method();
        const headers = {
          "access-control-allow-origin": base,
          "access-control-allow-credentials": "true",
          "access-control-allow-headers": "*",
          "access-control-allow-methods": "GET,POST,PUT,DELETE,OPTIONS",
        };
        if (m === "OPTIONS") return route.fulfill({ status: 204, headers });
        const body = req.postDataJSON();
        requests.push({ path: p, method: m, body, headers: req.headers() });
        let data;
        if (p.endsWith("/export") && p.startsWith("/api/reports/"))
          return route.fulfill({
            status: 200,
            headers: {
              ...headers,
              "access-control-expose-headers": "content-disposition",
              "content-disposition": 'attachment; filename="facility-report.json"',
            },
            contentType: "application/json",
            body: JSON.stringify(report.payload),
          });
        if (p === "/api/auth/sessions")
          data = [
            {
              sessionId: "sess-1",
              deviceName: null,
              userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/130",
              ipAddress: "127.0.0.1",
              createdAt: stamp,
              lastUsedAt: stamp,
              current: true,
            },
            {
              sessionId: "sess-2",
              deviceName: "Medora app · Pixel",
              ipAddress: "10.0.0.2",
              createdAt: stamp,
              lastUsedAt: stamp,
              current: false,
            },
          ];
        else if (p.startsWith("/api/auth/sessions/") && m === "DELETE")
          data = null;
        else if (p === "/api/appointments/availability")
          data = [slotDay("2026-12-11"), slotDay("2026-12-12")];
        else if (p.endsWith("/emergency-card/print-data")) data = printData;
        else if (p.endsWith("/emergency-card/scans"))
          data = paged([
            { scanId: "cs-1", kind: "PUBLIC", scannedAt: stamp },
            {
              scanId: "cs-2",
              kind: "CLINICAL",
              scannedAt: stamp,
              tenantId: ids.tenant,
              tenantName: tenant.name,
            },
          ]);
        else if (p.endsWith("/emergency-card")) data = card;
        else if (p.endsWith("/access-grants"))
          data = [
            {
              grantId: "grant-1",
              patientId: ids.patient,
              doctorUserId: ids.user,
              reason: "Unconscious patient in emergency unit",
              createdAt: stamp,
              expiresAt: "2026-11-07T09:00:00Z",
            },
          ];
        else if (p.endsWith("/emergency-contacts"))
          data = m === "POST" ? { ...contact, ...body, contactId: "contact-2" } : [contact];
        else if (p.endsWith("/emergency-settings"))
          data = m === "PUT" ? { ...settings, ...body } : settings;
        else if (p === "/api/patients/emergency-cards/print-queue")
          data = paged([{ card, fullName: "Sample Patient", patientRef: "MED-0001-2345" }]);
        else if (p.includes("/schedule-exceptions"))
          data =
            m === "POST"
              ? { exceptionId: "exc-1", doctorId: ids.doctor, createdAt: stamp, ...body }
              : [
                  {
                    exceptionId: "exc-0",
                    doctorId: ids.doctor,
                    tenantId: null,
                    date: "2026-12-25",
                    startTime: null,
                    endTime: null,
                    reason: "Holiday",
                    createdAt: stamp,
                  },
                ];
        else if (p.endsWith("/amendments")) data = [];
        else if (p === "/api/users/me") data = user;
        else if (p === "/api/users/admin/create")
          data = {
            ...user,
            userId: "staff-account",
            status: "PENDING_VERIFICATION",
            invitePending: !body.password,
          };
        else if (p === "/api/users")
          data = [
            user,
            {
              ...user,
              userId: "staff-account",
              role: "RECEPTIONIST",
              tenantId: ids.tenant,
              username: "Reception User",
            },
          ];
        else if (p.startsWith("/api/users/") && m === "PUT") data = null;
        else if (p === "/api/notifications/unread-count")
          data = { unreadCount: 1 };
        else if (p === "/api/notifications/my")
          data = paged([
            {
              notificationId: "n-1",
              userId: ids.user,
              type: "IN_APP",
              title: "Example update",
              body: "Your results are ready",
              status: "SENT",
              createdAt: stamp,
            },
          ]);
        else if (
          p === `/api/patients/user/${ids.user}` ||
          p === `/api/patients/${ids.patient}`
        )
          data = { ...patient, ...(body || {}) };
        else if (p === `/api/patients/${ids.patient}/qr`)
          data = {
            qrId: "qr-1",
            patientId: ids.patient,
            qrToken: "example-qr",
            isActive: true,
            createdAt: stamp,
          };
        else if (p.includes("/scan-history"))
          data = paged([
            {
              scanId: "scan-1",
              tenantId: ids.tenant,
              scannedBy: ids.user,
              scannedAt: stamp,
              purpose: "CONSULTATION",
            },
          ]);
        else if (p === "/api/patients/qr/scan")
          data = {
            scanId: "scan-1",
            patientId: ids.patient,
            qrId: "qr-1",
            patientName: "Sample Patient",
            scannedAt: stamp,
          };
        else if (
          p === `/api/doctors/user/${ids.user}` ||
          p === `/api/doctors/${ids.doctor}`
        )
          data = { ...doctor, ...(body || {}) };
        else if (
          p === "/api/doctors" ||
          p === `/api/doctors/tenant/${ids.tenant}` ||
          p === "/api/doctors/search"
        )
          data = [{ ...doctor, slmcVerified: true, slmcVerifiedAt: stamp }];
        else if (p.includes("/affiliations")) data = [affiliation];
        else if (p.includes("/schedules"))
          data = m === "POST" ? { ...schedule, ...body } : [schedule];
        else if (p === "/api/records" && m === "POST")
          data = { ...record, ...body };
        else if (p === `/api/records/${ids.record}`) data = record;
        else if (
          p.includes("/records/patient/") ||
          p.includes("/records/tenant/")
        )
          data = [record];
        else if (p.includes("/prescriptions") && m === "POST")
          data = { ...prescription, ...body };
        else if (p.includes("/prescriptions")) data = [prescription];
        else if (p === "/api/lab-reports" && m === "POST")
          data = { ...lab, ...body };
        else if (p.startsWith("/api/lab-reports/")) data = [lab];
        else if (p === "/api/appointments" && m === "POST")
          data = { ...appointment, ...body };
        else if (p.startsWith("/api/appointments/") && m === "PUT")
          data = { ...appointment, ...body };
        else if (p.startsWith("/api/appointments/")) data = [appointment];
        else if (p === "/api/tenants") data = paged([tenant]);
        else if (p === "/api/tenants/pending")
          data = paged([{ ...tenant, status: "PENDING" }]);
        else if (p === `/api/tenants/${ids.tenant}`) data = tenant;
        else if (p.endsWith("/departments"))
          data = [
            {
              departmentId: "dep-1",
              tenantId: ids.tenant,
              name: "General Medicine",
              description: "Sample department",
            },
          ];
        else if (p.endsWith("/schedule"))
          data =
            m === "PUT"
              ? body.schedule
              : [
                  {
                    dayOfWeek: 1,
                    openTime: "09:00:00",
                    closeTime: "17:00:00",
                    isClosed: false,
                  },
                ];
        else if (p === "/api/reports" && m === "POST") data = report;
        else if (p === "/api/reports/report-1") data = report;
        else if (p.startsWith("/api/reports/")) data = [report];
        else if (p === "/api/audit/logs")
          data = paged([
            {
              auditId: "audit-1",
              action: "USER_REGISTERED",
              actorUserId: ids.user,
              actorRole: "ADMIN",
              description: "Sample activity",
              occurredAt: stamp,
            },
          ]);
        else if (p === "/api/diseases") data = [];
        else {
          unknown.push(`${m} ${p}`);
          data = null;
        }
        await route.fulfill({
          status: 200,
          headers,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            message: "Mock response",
            data,
            timestamp: stamp,
          }),
        });
      });
      const page = await ctx.newPage();
      page.on("pageerror", (e) =>
        result.failures.push(`${role}: ${e.message}`),
      );
      const paths =
        role === "PATIENT"
          ? [
              "/patient",
              "/patient/records",
              `/patient/records/${ids.record}`,
              "/patient/prescriptions",
              "/patient/appointments",
              "/patient/qr",
              "/patient/lab-reports",
              "/patient/profile",
              "/patient/emergency",
              "/patient/emergency-card",
              "/patient/security",
            ]
          : role === "DOCTOR"
            ? [
                "/doctor",
                "/doctor/appointments",
                "/doctor/affiliations",
                "/doctor/schedules",
                "/doctor/profile",
                "/doctor/security",
                `/doctor/patients/${ids.patient}`,
              ]
            : role === "HOSPITAL_ADMIN"
              ? [
                  "/hospital",
                  "/hospital/appointments",
                  "/hospital/departments",
                  "/hospital/affiliations",
                  "/hospital/reports",
                  "/hospital/hours",
                  "/hospital/security",
                ]
              : role === "ADMIN"
                ? [
                    "/admin",
                    "/admin/tenants",
                    "/admin/users",
                    "/admin/doctors",
                    "/admin/print-queue",
                    "/admin/audit",
                    "/admin/security",
                  ]
                : role === "RECEPTIONIST"
                  ? ["/hospital", "/hospital/appointments", "/hospital/security"]
                  : ["/hospital", "/hospital/lab-reports", "/hospital/security"];
      for (const path of paths) {
        await page.goto(base + path, { waitUntil: "networkidle" });
        await page.locator("#portal-main-content h1").first().waitFor();
        for (const width of [390, 768, 1440]) {
          await page.setViewportSize({ width, height: 1000 });
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth > innerWidth + 1,
          );
          if (overflow)
            result.failures.push(
              `${role} ${path}: horizontal overflow at ${width}`,
            );
        }
        result.routes.push(`${role} ${path}`);
      }
      if (role === "PATIENT") {
        await page.goto(base + "/patient/appointments", {
          waitUntil: "networkidle",
        });
        await page
          .getByRole("button", { name: "Book appointment", exact: true })
          .click();
        const modal = page.getByRole("dialog");
        await modal
          .getByLabel("Doctor", { exact: false })
          .selectOption(ids.doctor);
        await modal
          .getByLabel("Facility", { exact: false })
          .selectOption(ids.tenant);
        assert.equal(
          await modal.getByLabel("Start time").count(),
          0,
          "patients must not type a free time",
        );
        await modal
          .getByRole("group", { name: /^Times on/ })
          .locator("button:not([disabled])")
          .first()
          .click();
        await modal.getByRole("button", { name: "Confirm booking" }).click();
        await modal.waitFor({ state: "hidden" });
        const booking = requests.find(
          (r) => r.path === "/api/appointments" && r.method === "POST",
        );
        assert(booking && booking.body.patientId === ids.patient);
        assert.equal(booking.body.appointmentStart, "2026-12-11T03:45:00Z");
        assert.match(booking.headers["idempotency-key"] || "", /^[0-9a-f-]{36}$/);
        assert(
          requests.some(
            (r) =>
              r.path === "/api/doctors" &&
              r.method === "GET",
          ),
        );
        result.flows.push("Patient books an available slot with an Idempotency-Key");
        await page
          .getByRole("button", { name: "Reschedule", exact: true })
          .first()
          .click();
        await page
          .getByRole("dialog")
          .getByRole("group", { name: /^Times on/ })
          .locator("button:not([disabled])")
          .first()
          .click();
        await page.getByRole("button", { name: "Save new time" }).click();
        await page.getByRole("dialog").waitFor({ state: "hidden" });
        assert(
          requests.some(
            (r) => r.path.endsWith("/reschedule") && r.method === "PUT",
          ),
        );
        result.flows.push("Patient reschedules appointment");
      }
      if (role === "DOCTOR") {
        await page.goto(base + "/doctor/schedules", {
          waitUntil: "networkidle",
        });
        await page
          .getByLabel("Facility", { exact: false })
          .first()
          .selectOption(ids.tenant);
        await page.getByRole("button", { name: "Save schedule" }).click();
        await page.getByText("Availability saved.", { exact: true }).waitFor();
        assert(
          requests.some(
            (r) => r.path.endsWith("/schedules") && r.method === "POST",
          ),
        );
        result.flows.push("Doctor saves availability");
        await page.goto(base + "/doctor", { waitUntil: "networkidle" });
        await page
          .getByRole("button", { name: tenant.name, exact: true })
          .click();
        await page.goto(base + `/doctor/patients/${ids.patient}`, {
          waitUntil: "networkidle",
        });
        await page.getByRole("button", { name: "Add Care Note" }).click();
        await page
          .getByRole("textbox", { name: "Diagnosis", exact: true })
          .fill("Example consultation");
        await page
          .getByLabel("Chief complaint", { exact: false })
          .fill("Example checkup");
        const save = page
          .getByRole("dialog")
          .getByRole("button", {
            name: /Save.*record|Save.*note|Save.*diagnosis/i,
          })
          .first();
        await save.click();
        await page.getByRole("button", { name: /Skip.*finish/ }).waitFor();
        assert(
          requests.some(
            (r) =>
              r.path === "/api/records" &&
              r.method === "POST" &&
              r.headers["x-workspace-tenant-id"] === ids.tenant,
          ),
        );
        result.flows.push("Doctor clinical write carries selected facility");
        await page.keyboard.press("Escape");
      }
      if (role === "HOSPITAL_ADMIN") {
        await page.goto(base + "/hospital/reports", {
          waitUntil: "networkidle",
        });
        await page
          .getByText("Generated facility activity report", { exact: true })
          .waitFor();
        const download = page.waitForEvent("download");
        await page
          .getByRole("button", { name: "Download JSON", exact: true })
          .click();
        assert.equal((await download).suggestedFilename(), "facility-report.json");
        result.flows.push("Facility downloads a report export");
        await page.goto(base + "/hospital/hours", { waitUntil: "networkidle" });
        await page.getByRole("button", { name: "Save opening hours" }).click();
        await page
          .getByText("Facility hours saved.", { exact: true })
          .waitFor();
        assert(
          requests.some(
            (r) =>
              r.path.endsWith("/schedule") &&
              r.method === "PUT" &&
              r.body.schedule.length === 7,
          ),
        );
        result.flows.push("Facility saves opening hours");
      }
      if (role === "ADMIN") {
        await page.goto(base + "/admin/users", { waitUntil: "networkidle" });
        await page
          .getByRole("button", { name: "Create staff account", exact: true })
          .click();
        const modal = page.getByRole("dialog");
        await modal.getByLabel("Username", { exact: false }).fill("newstaff");
        await modal
          .getByRole("textbox", { name: "Email" })
          .fill("staff@example.com");
        assert.equal(
          await modal.locator('input[type="password"]').count(),
          0,
          "invite mode is the default",
        );
        await modal
          .getByLabel("Approved facility ID", { exact: false })
          .fill(ids.tenant);
        await modal
          .getByRole("button", {
            name: "Create account and send invite",
            exact: true,
          })
          .click();
        await modal.waitFor({ state: "hidden" });
        const created = requests.find(
          (r) => r.path === "/api/users/admin/create" && r.method === "POST",
        );
        assert(created && !("password" in created.body));
        assert.equal(
          (await ctx.cookies()).find((c) => c.name === "hp_at").value,
          "mock-access",
        );
        result.flows.push(
          "Admin invites a linked staff account and retains own session",
        );
      }
      if (role === "RECEPTIONIST" || role === "LAB_TECHNICIAN") {
        await page.goto(base + "/hospital/affiliations", {
          waitUntil: "networkidle",
        });
        await page
          .getByText("This page requires a facility administrator account.", {
            exact: true,
          })
          .waitFor();
        assert(!requests.some((r) => r.path.includes("/affiliations/tenant/")));
        result.flows.push(`${role} cannot load administrator controls`);
      }
      if (role === "LAB_TECHNICIAN") {
        await page.goto(base + "/hospital/lab-reports", {
          waitUntil: "networkidle",
        });
        await page
          .getByLabel("Card code, card link or QR token", { exact: false })
          .fill("https://medora.example/e/7Gk2PqX9aLm3Ns8T");
        await page
          .getByRole("button", { name: "Identify patient", exact: true })
          .click();
        await page.getByRole("status").filter({ hasText: "Patient identified" }).waitFor();
        const scan = requests.find((r) => r.path === "/api/patients/qr/scan");
        assert.equal(scan.body.cardCode, "7Gk2PqX9aLm3Ns8T");
        assert.equal(scan.body.qrToken, undefined);
        assert.equal(scan.body.tenantId, ids.tenant);
        await page
          .getByRole("button", { name: "Link a hosted file", exact: true })
          .click();
        await page
          .getByLabel("Report title", { exact: false })
          .fill("Blood results");
        await page
          .getByLabel("Secure document URL", { exact: false })
          .fill("https://storage.example.com/new.pdf");
        await page
          .getByRole("button", { name: "Save report", exact: true })
          .click();
        await page.waitForTimeout(150);
        assert(
          requests.some(
            (r) =>
              r.path === "/api/lab-reports" &&
              r.method === "POST" &&
              r.body.patientId === ids.patient,
          ),
        );
        result.flows.push(
          "Lab staff links hosted report to identified patient",
        );
      }
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.goto(base + paths[0], { waitUntil: "networkidle" });
      await page.screenshot({
        path: path.join(artifacts, `medora-wired-${role.toLowerCase()}.png`),
        fullPage: true,
      });
      if (unknown.length)
        result.failures.push(`${role}: unmatched routes ${unknown.join(", ")}`);
      await ctx.close();
    }
    const publicContext = await browser.newContext();
    const publicCalls = [];
    await publicContext.route("**/api/**", async (route) => {
      const request = route.request();
      publicCalls.push({
        path: new URL(request.url()).pathname,
        method: request.method(),
        body: request.postDataJSON(),
      });
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: {
          "access-control-allow-origin": base,
          "access-control-allow-headers": "*",
          "access-control-allow-methods": "GET,POST,OPTIONS",
        },
        body: JSON.stringify({
          success: true,
          message: "Completed",
          data: null,
        }),
      });
    });
    const publicPage = await publicContext.newPage();
    publicPage.on("pageerror", (error) =>
      result.failures.push(`Public: ${error.message}`),
    );
    await publicPage.goto(base + "/verify-email?token=example-verification", {
      waitUntil: "networkidle",
    });
    await publicPage
      .getByRole("button", { name: "Verify email address" })
      .click();
    await publicPage
      .getByRole("heading", { name: "Email verified." })
      .waitFor();
    assert(
      publicCalls.some(
        (c) => c.path === "/api/auth/verify-email" && c.method === "GET",
      ),
    );
    result.routes.push("PUBLIC /verify-email");
    result.flows.push("Email verification completes using token from URL");
    await publicPage.goto(base + "/reset-password?token=example-reset", {
      waitUntil: "networkidle",
    });
    await publicPage
      .getByLabel("New password", { exact: false })
      .first()
      .fill("Example123");
    await publicPage
      .getByLabel("Confirm new password", { exact: false })
      .fill("Example123");
    await publicPage
      .getByRole("button", { name: "Reset password", exact: true })
      .click();
    await publicPage
      .getByRole("heading", { name: "Password updated." })
      .waitFor();
    assert(
      publicCalls.some(
        (c) =>
          c.path === "/api/auth/reset-password" &&
          c.method === "POST" &&
          c.body.token === "example-reset" &&
          c.body.newPassword === "Example123",
      ),
    );
    result.routes.push("PUBLIC /reset-password");
    result.flows.push(
      "Password recovery submits the token and validated password",
    );
    const emergencyCalls = [];
    const emergencyContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    await emergencyContext.route("**/api/**", async (route) => {
      const request = route.request();
      const p = new URL(request.url()).pathname;
      emergencyCalls.push({ path: p, headers: request.headers() });
      const code = p.split("/").pop();
      const status = code === "UnknownCode00000" ? 404 : 200;
      const data =
        code === "LostCode00000000"
          ? { status: "LOST", ambulanceNumber: "1990" }
          : code === "NoConsent0000000"
            ? { status: "ACTIVE", consentGiven: false, ambulanceNumber: "1990" }
            : {
                status: "ACTIVE",
                consentGiven: true,
                displayName: "Sample P.",
                age: 28,
                bloodGroup: "O_POSITIVE",
                allergies: "Penicillin",
                conditions: "Asthma",
                criticalMedications: "Salbutamol inhaler",
                contacts: [
                  { name: "Sample Contact", relationship: "Parent", phone: "+94000000001" },
                ],
                ambulanceNumber: "1990",
                issuer: "Medora",
              };
      await route.fulfill({
        status,
        contentType: "application/json",
        headers: { "access-control-allow-origin": "*" },
        body: JSON.stringify({ success: status === 200, data: status === 200 ? data : null }),
      });
    });
    const emergencyPage = await emergencyContext.newPage();
    emergencyPage.on("pageerror", (error) =>
      result.failures.push(`Emergency: ${error.message}`),
    );
    const res = await emergencyPage.goto(base + "/e/7Gk2PqX9aLm3Ns8T", {
      waitUntil: "networkidle",
    });
    assert.match(res.headers()["cache-control"] || "", /no-store/);
    assert.match(res.headers()["x-robots-tag"] || "", /noindex/);
    await emergencyPage.getByRole("heading", { name: "Sample P." }).waitFor();
    assert.equal(await emergencyPage.title(), "Medora emergency card");
    assert.match(
      (await emergencyPage.locator('meta[name="robots"]').getAttribute("content")) || "",
      /noindex/,
    );
    assert.equal(
      await emergencyPage.locator('a[href="tel:+94000000001"]').count(),
      1,
    );
    assert(
      (await emergencyPage.locator('a[href="tel:1990"]').count()) >= 1,
    );
    assert(!emergencyCalls.some((c) => c.headers.authorization));
    for (const width of [390, 768, 1440]) {
      await emergencyPage.setViewportSize({ width, height: 900 });
      if (await emergencyPage.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1))
        result.failures.push(`Emergency page: horizontal overflow at ${width}`);
    }
    await emergencyPage.screenshot({
      path: path.join(artifacts, "medora-emergency-public.png"),
      fullPage: true,
    });
    await emergencyPage.goto(base + "/e/LostCode00000000", { waitUntil: "networkidle" });
    await emergencyPage.getByRole("heading", { name: "This card has been reported lost" }).waitFor();
    await emergencyPage.goto(base + "/e/NoConsent0000000", { waitUntil: "networkidle" });
    await emergencyPage
      .getByText("This person carries a Medora card but has not shared emergency details. Call 1990.")
      .waitFor();
    await emergencyPage.goto(base + "/e/UnknownCode00000", { waitUntil: "networkidle" });
    await emergencyPage.getByRole("heading", { name: "Card not found" }).waitFor();
    result.routes.push("PUBLIC /e/[code]");
    result.flows.push("Public emergency page: profile, lost, no-consent and unknown states without credentials");
    await emergencyContext.close();

    await publicPage.goto(base + "/accept-invite?token=example-invite", {
      waitUntil: "networkidle",
    });
    await publicPage.getByRole("heading", { name: "Set up your Medora account." }).waitFor();
    result.routes.push("PUBLIC /accept-invite");
    await publicContext.close();
    console.log(JSON.stringify(result, null, 2));
    fs.writeFileSync(
      path.join(artifacts, "medora-wiring-browser-results.json"),
      JSON.stringify(result, null, 2),
    );
    if (result.failures.length) process.exitCode = 1;
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
