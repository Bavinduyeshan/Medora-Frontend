/* eslint-disable @typescript-eslint/no-require-imports -- Isolated Node CommonJS test harness. */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const axios = require("axios");
const root = path.resolve(__dirname, "..");
function load(file, modules = {}, globals = {}) {
  const source = fs.readFileSync(path.join(root, file), "utf8");
  const js = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;
  const hostModule = { exports: {} };
  vm.runInNewContext(
    js,
    {
      module: hostModule,
      exports: hostModule.exports,
      require(name) {
        if (name in modules) return modules[name];
        throw new Error(`Unexpected import: ${name}`);
      },
      crypto: require("node:crypto").webcrypto,
      Date,
      Map,
      Set,
      Promise,
      Error,
      console,
      URL,
      FormData,
      Blob,
      setTimeout,
      ...globals,
    },
    { filename: file },
  );
  return hostModule.exports;
}
const { adapters } = load("src/lib/api/adapters.ts");
function setup() {
  const cookies = {
    accessToken: "access-0",
    refreshToken: "refresh-0",
    role: "DOCTOR",
    userId: "account-1",
    setTokens(v) {
      Object.assign(this, v);
    },
    setAccessToken(v) {
      this.accessToken = v;
    },
    clear() {
      this.accessToken = null;
      this.refreshToken = null;
      this.cleared = true;
    },
  };
  const mockAxios = {
    create: axios.create.bind(axios),
    post: async () => {
      throw new Error("Unexpected refresh");
    },
  };
  const transport = load("src/lib/http.ts", {
    axios: mockAxios,
    "../config/env": {
      env: { apiBaseUrl: "http://unused.invalid", apiTimeoutMs: 1000 },
    },
    "./sessionCookies": { sessionCookies: cookies },
  });
  const requests = [];
  transport.http.defaults.adapter = async (config) => {
    requests.push(config);
    return response(config, {});
  };
  return { cookies, mockAxios, transport, requests };
}
function response(config, data) {
  return {
    status: 200,
    statusText: "OK",
    headers: {},
    config,
    data: { success: true, data },
  };
}
function expired(config) {
  return new axios.AxiosError(
    "Expired",
    "ERR_BAD_REQUEST",
    config,
    {},
    {
      status: 401,
      statusText: "Unauthorized",
      headers: {},
      config,
      data: { message: "Expired" },
    },
  );
}

test("DTO adapters use primary IDs when relationship UUIDs are present", () => {
  const fixtures = [
    ["user", { userId: "account", tenantId: "facility" }, "account"],
    ["patient", { patientId: "patient", userId: "account" }, "patient"],
    ["doctor", { doctorId: "doctor", userId: "account" }, "doctor"],
    [
      "prescription",
      {
        prescriptionId: "prescription",
        recordId: "record",
        patientId: "patient",
        items: [{ itemId: "item", prescriptionId: "prescription" }],
      },
      "prescription",
    ],
    [
      "lab",
      {
        labReportId: "lab",
        recordId: "record",
        patientId: "patient",
        tenantId: "facility",
      },
      "lab",
    ],
    [
      "scan",
      { scanId: "scan", tenantId: "facility", scannedBy: "account" },
      "scan",
    ],
    [
      "record",
      {
        recordId: "record",
        patientId: "patient",
        doctorId: "doctor",
        tenantId: "facility",
      },
      "record",
    ],
    [
      "appointment",
      {
        appointmentId: "visit",
        patientId: "patient",
        doctorId: "doctor",
        tenantId: "facility",
      },
      "visit",
    ],
    [
      "affiliation",
      {
        affiliationId: "affiliation",
        doctorId: "doctor",
        tenantId: "facility",
      },
      "affiliation",
    ],
    [
      "schedule",
      { scheduleId: "schedule", doctorId: "doctor", tenantId: "facility" },
      "schedule",
    ],
    [
      "report",
      { reportId: "report", tenantId: "facility", requestedBy: "account" },
      "report",
    ],
    [
      "notification",
      { notificationId: "notification", userId: "account" },
      "notification",
    ],
    ["qr", { qrId: "qr", patientId: "patient", isActive: true }, "qr"],
  ];
  for (const [kind, fixture, id] of fixtures)
    assert.equal(adapters[kind](fixture).id, id, kind);
  assert.equal(adapters.prescription(fixtures[3][1]).items[0].id, "item");
  assert.equal(adapters.qr(fixtures[12][1]).active, true);
});
test("backend pagination, lab metadata and report results survive adaptation", () => {
  const page = adapters.lab({
    page: 1,
    size: 20,
    totalElements: 21,
    content: [
      {
        labReportId: "lab",
        recordId: "record",
        reportUrl: "https://storage.example/report.pdf",
        reportFilename: "Results",
        notes: "Reviewed",
        uploadedAt: "2026-01-01",
      },
    ],
  });
  assert.equal(page.number, 1);
  assert.equal(page.first, false);
  assert.equal(page.content[0].fileUrl, "https://storage.example/report.pdf");
  assert.equal(page.content[0].resultsSummary, "Reviewed");
  const report = adapters.report({
    reportId: "r",
    requestedBy: "account",
    payload: { appointments: [] },
    resultSummary: "Ready",
    failureReason: null,
  });
  assert.equal(report.requestedByUserId, "account");
  assert.equal(report.resultSummary, "Ready");
  assert.ok(report.payload.appointments);
});
test("prescription item badges reflect the backend prescription dispensing state", () => {
  const prescription = adapters.prescription({
    prescriptionId: "rx",
    recordId: "r",
    isDispensed: true,
    items: [{ itemId: "item", medicineName: "Example" }],
  });
  assert.equal(prescription.items[0].dispensed, true);
});
test("flat staff auth responses retain account ID and facility relationship", () => {
  const auth = adapters.auth({
    accessToken: "a",
    refreshToken: "r",
    userId: "account",
    tenantId: "facility",
    role: "HOSPITAL_ADMIN",
  });
  assert.equal(auth.user.id, "account");
  assert.equal(auth.user.tenantId, "facility");
  assert.equal(auth.user.accessToken, undefined);
  assert.equal(auth.user.refreshToken, undefined);
});
test("two consecutive expirations use each rotated refresh token", async () => {
  const { cookies, mockAxios, transport } = setup();
  const refreshes = [];
  mockAxios.post = async (_, body) => {
    refreshes.push(body.refreshToken);
    const n = refreshes.length;
    return {
      data: {
        success: true,
        data: { accessToken: `access-${n}`, refreshToken: `refresh-${n}` },
      },
    };
  };
  let expiredToken = "access-0";
  transport.http.defaults.adapter = async (config) => {
    if (config.headers.Authorization === `Bearer ${expiredToken}`)
      throw expired(config);
    return response(config, { userId: "account" });
  };
  await transport.http.get("/api/users/me");
  expiredToken = cookies.accessToken;
  await transport.http.get("/api/users/me");
  assert.deepEqual(refreshes, ["refresh-0", "refresh-1"]);
  assert.equal(cookies.refreshToken, "refresh-2");
  assert.equal(cookies.cleared, undefined);
});
test("concurrent expired requests share one refresh and retry with the new token", async () => {
  const { cookies, mockAxios, transport } = setup();
  let count = 0;
  mockAxios.post = async () => {
    count++;
    await new Promise((resolve) => setTimeout(resolve, 20));
    return {
      data: { data: { accessToken: "access-1", refreshToken: "refresh-1" } },
    };
  };
  transport.http.defaults.adapter = async (config) => {
    if (config.headers.Authorization === "Bearer access-0")
      throw expired(config);
    assert.equal(config.headers.Authorization, "Bearer access-1");
    return response(config, {});
  };
  await Promise.all(
    Array.from({ length: 5 }, () => transport.http.get("/api/records")),
  );
  assert.equal(count, 1);
  assert.equal(cookies.refreshToken, "refresh-1");
});
test("failed refresh clears the session and notifies the auth provider", async () => {
  const { cookies, transport } = setup();
  let expiredCalls = 0;
  transport.registerSessionExpiredHandler(() => expiredCalls++);
  transport.http.defaults.adapter = async (config) => {
    throw expired(config);
  };
  await assert.rejects(transport.http.get("/api/users/me"));
  assert.equal(cookies.cleared, true);
  assert.equal(expiredCalls, 1);
});
test("unsuccessful API envelopes are rejected even with HTTP 200", async () => {
  const { transport } = setup();
  await assert.rejects(
    transport.unwrap(
      Promise.resolve({
        data: { success: false, message: "Not permitted", data: null },
      }),
    ),
    /Not permitted/,
  );
});
test("clinical writes carry only the selected account-scoped facility hint", async () => {
  const { cookies, transport, requests } = setup();
  const workspace = { activeTenantId: "facility-1", ownerUserId: "account-1" };
  const { medicalApi } = load("src/lib/api/medical.ts", {
    "../http": transport,
    "./adapters": { adapters },
    "../sessionCookies": { sessionCookies: cookies },
    "@/hooks/useActiveWorkspace": {
      useActiveWorkspace: { getState: () => workspace },
    },
  });
  await medicalApi.createRecord({
    patientId: "patient",
    diagnosis: "Checkup",
    followUpDate: "",
    status: "FINAL",
    visibility: "ALL_DOCTORS",
  });
  await medicalApi.createPrescription("record", {
    items: [{ medicineName: "Example" }],
  });
  await medicalApi.uploadLabReport({
    patientId: "patient",
    title: "Results",
    type: "Blood Test",
    fileUrl: "https://storage.example/lab.pdf",
    testDate: "2026-01-01",
  });
  for (const request of requests) {
    assert.equal(request.headers["X-Workspace-Tenant-ID"], "facility-1");
    assert.equal(request.headers["X-Doctor-ID"], undefined);
    assert.equal(request.headers.Authorization, "Bearer access-0");
  }
  assert.equal(JSON.parse(requests[0].data).followUpDate, undefined);
  assert.equal(
    JSON.parse(requests[2].data).reportUrl,
    "https://storage.example/lab.pdf",
  );
  workspace.ownerUserId = "another-account";
  assert.throws(
    () => medicalApi.createRecord({ patientId: "patient" }),
    /Choose your active facility/,
  );
  assert.equal(requests.length, 3);
});
test("staff creation returns the new account without replacing the administrator session", async () => {
  const { cookies, transport } = setup();
  transport.http.defaults.adapter = async (config) =>
    response(config, {
      accessToken: "new-access",
      refreshToken: "new-refresh",
      userId: "new-account",
      tenantId: "facility",
      role: "HOSPITAL_ADMIN",
    });
  const { usersApi } = load("src/lib/api/users.ts", {
    "../http": transport,
    "./adapters": { adapters },
  });
  const staff = await usersApi.adminCreate({
    username: "staff",
    email: "staff@example.com",
    password: "Example123",
    role: "HOSPITAL_ADMIN",
    tenantId: "facility",
  });
  assert.equal(staff.id, "new-account");
  assert.equal(cookies.accessToken, "access-0");
});

test("appointment lists resolve each distinct doctor and facility once", async () => {
  const { transport } = setup();
  transport.http.defaults.adapter = async (config) =>
    response(config, [
      { appointmentId: "a1", doctorId: "d1", tenantId: "t1", patientId: "p1" },
      { appointmentId: "a2", doctorId: "d1", tenantId: "t1", patientId: "p1" },
    ]);
  let doctorCalls = 0,
    tenantCalls = 0;
  const { appointmentsApi } = load("src/lib/api/appointments.ts", {
    "../http": transport,
    "./adapters": { adapters },
    "./doctors": {
      doctorsApi: {
        async getById() {
          doctorCalls++;
          return { firstName: "Sample", lastName: "Doctor" };
        },
      },
    },
    "./tenants": {
      tenantsApi: {
        async getById() {
          tenantCalls++;
          return { name: "Example Clinic" };
        },
      },
    },
  });
  const visits = await appointmentsApi.byPatient("p1");
  assert.equal(doctorCalls, 1);
  assert.equal(tenantCalls, 1);
  assert.equal(visits[0].doctorName, "Dr. Sample Doctor");
  assert.equal(visits[1].tenantName, "Example Clinic");
  assert.equal(visits[1].id, "a2");
});
test("registration keeps both issued tokens and the account identity", async () => {
  const { cookies, transport } = setup();
  transport.http.defaults.adapter = async (config) =>
    response(config, {
      accessToken: "new-access",
      refreshToken: "new-refresh",
      userId: "new-patient",
      role: "PATIENT",
    });
  const { authApi } = load("src/lib/api/auth.ts", {
    "../http": transport,
    "./adapters": { adapters },
    "../sessionCookies": { sessionCookies: cookies },
  });
  const tokens = await authApi.register({
    username: "sample",
    email: "sample@example.com",
    password: "Example123",
    role: "PATIENT",
  });
  assert.equal(tokens.refreshToken, "new-refresh");
  assert.equal(tokens.accessToken, "new-access");
  assert.equal(tokens.user.id, "new-patient");
});

// ---- v2 contract (docs/API_V2_CONTRACT.md) ---------------------------------

/** VM-realm objects have foreign prototypes; compare their JSON shape. */
function same(actual, expected, message) {
  assert.deepEqual(
    actual === undefined ? actual : JSON.parse(JSON.stringify(actual)),
    expected,
    message,
  );
}
function api(file, transport, extra = {}) {
  return load(file, {
    "../http": transport,
    "./adapters": { adapters },
    ...extra,
  });
}
function body(request) {
  return typeof request.data === "string" ? JSON.parse(request.data) : request.data;
}

test("v2 DTO adapters map every new primary ID explicitly", () => {
  const fixtures = [
    ["session", { sessionId: "sess", current: true }, "sess"],
    ["emergencyContact", { contactId: "contact", primary: true }, "contact"],
    ["emergencyCard", { cardId: "card", patientId: "patient", publicCode: "C" }, "card"],
    ["cardScan", { scanId: "scan", tenantId: "facility" }, "scan"],
    ["accessGrant", { grantId: "grant", patientId: "patient", doctorUserId: "account" }, "grant"],
    ["amendment", { amendmentId: "amend", amendedBy: "account" }, "amend"],
    ["scheduleException", { exceptionId: "exc", doctorId: "doctor", tenantId: "facility" }, "exc"],
  ];
  for (const [kind, fixture, id] of fixtures)
    assert.equal(adapters[kind](fixture).id, id, kind);
  assert.equal(adapters.session({ sessionId: "s" }).current, false);
  assert.equal(adapters.emergencyCard({ cardId: "c" }).scanCount, 0);
  same(adapters.amendment({ amendmentId: "a", changes: null }).changes, {});
  const queue = adapters.printQueueItem({
    page: 0,
    content: [{ card: { cardId: "card", patientId: "patient" }, fullName: "A B", patientRef: "MED-1" }],
  });
  assert.equal(queue.content[0].id, "card");
  assert.equal(queue.content[0].card.id, "card");
  assert.equal(queue.content[0].card.patientId, "patient");
  const print = adapters.printData({ card: { cardId: "card", patientId: "patient" }, fullName: "A" });
  assert.equal(print.card.id, "card");
  assert.equal(adapters.lab({ labReportId: "lab", hasFile: true, fileName: "r.pdf" }).hasFile, true);
  assert.equal(adapters.auth({ userId: "u", invitePending: true }).user.invitePending, true);
});

test("card scans send exactly one identifier; scanned text is classified", async () => {
  const { transport, requests } = setup();
  const { patientsApi } = api("src/lib/api/patients.ts", transport);
  await patientsApi.scanQr({ cardCode: " 7Gk2PqX9aLm3Ns8T ", tenantId: "facility", purpose: "DIAGNOSIS" });
  await patientsApi.scanQr({ qrToken: "a.b.c", cardCode: "", tenantId: "facility", purpose: "LAB_TEST" });
  same(body(requests[0]), { tenantId: "facility", purpose: "DIAGNOSIS", cardCode: "7Gk2PqX9aLm3Ns8T" });
  same(body(requests[1]), { tenantId: "facility", purpose: "LAB_TEST", qrToken: "a.b.c" });
  assert.equal(requests[0].url, "/api/patients/qr/scan");
  assert.throws(() => patientsApi.scanQr({ qrToken: "x", cardCode: "y", tenantId: "t", purpose: "p" }));
  assert.throws(() => patientsApi.scanQr({ tenantId: "t", purpose: "p" }));

  const { parseScannedCode, groupCode, telHref } = load("src/lib/qr.ts");
  same(parseScannedCode("https://medora.lk/e/7Gk2PqX9aLm3Ns8T"), { kind: "card", cardCode: "7Gk2PqX9aLm3Ns8T" });
  same(parseScannedCode("medora.lk/e/7Gk2PqX9aLm3Ns8T"), { kind: "card", cardCode: "7Gk2PqX9aLm3Ns8T" });
  same(parseScannedCode("7Gk2 PqX9 aLm3 Ns8T"), { kind: "card", cardCode: "7Gk2PqX9aLm3Ns8T" });
  assert.equal(parseScannedCode("eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.sig").kind, "token");
  assert.equal(parseScannedCode("6f6f3b2e-1d2c-4f7a-9a8b-0c1d2e3f4a5b").kind, "token");
  assert.equal(parseScannedCode("   "), null);
  assert.equal(groupCode("7Gk2PqX9aLm3Ns8T"), "7Gk2 PqX9 aLm3 Ns8T");
  assert.equal(telHref("+94 77 123-4567"), "tel:+94771234567");
});

test("emergency card, contacts, settings and break-glass use the v2 paths", async () => {
  const { transport, requests } = setup();
  const { patientsApi } = api("src/lib/api/patients.ts", transport);
  await patientsApi.emergencyCard("p");
  await patientsApi.reportCardLost("p", "  ");
  await patientsApi.orderCardPrint("p");
  await patientsApi.cardPrintData("p");
  await patientsApi.printQueue(1, 10);
  await patientsApi.updatePrintStatus("card", "PRINTED");
  await patientsApi.cardScans("p", 0, 5);
  await patientsApi.emergencyContacts("p");
  await patientsApi.addEmergencyContact("p", { name: "N", relationship: "R", phone: "+94770000000", primary: true, notifyOnScan: false });
  await patientsApi.updateEmergencyContact("p", "contact", { name: "N", relationship: "R", phone: "1", primary: false, notifyOnScan: true });
  await patientsApi.removeEmergencyContact("p", "contact");
  await patientsApi.updateEmergencySettings("p", { consentGiven: true, consentGivenAt: "x", showAllergies: true });
  await patientsApi.breakGlass("p", "  Unconscious in A&E  ", "facility");
  await patientsApi.accessGrants("p");
  const calls = requests.map((r) => `${r.method.toUpperCase()} ${r.url}`);
  same(calls, [
    "GET /api/patients/p/emergency-card",
    "POST /api/patients/p/emergency-card/report-lost",
    "POST /api/patients/p/emergency-card/order-print",
    "GET /api/patients/p/emergency-card/print-data",
    "GET /api/patients/emergency-cards/print-queue",
    "PUT /api/patients/emergency-cards/card/print-status",
    "GET /api/patients/p/emergency-card/scans",
    "GET /api/patients/p/emergency-contacts",
    "POST /api/patients/p/emergency-contacts",
    "PUT /api/patients/p/emergency-contacts/contact",
    "DELETE /api/patients/p/emergency-contacts/contact",
    "PUT /api/patients/p/emergency-settings",
    "POST /api/patients/p/break-glass",
    "GET /api/patients/p/access-grants",
  ]);
  same(requests[4].params, { page: 1, size: 10 });
  same(body(requests[5]), { printStatus: "PRINTED" });
  assert.equal(body(requests[1]).reason, undefined);
  assert.equal(body(requests[8]).contactId, undefined);
  assert.equal(body(requests[11]).consentGivenAt, undefined);
  same(body(requests[12]), { reason: "Unconscious in A&E", tenantId: "facility" });
  assert.throws(() => patientsApi.breakGlass("p", "too short"), /10 and 500/);
  assert.throws(() => patientsApi.breakGlass("p", "x".repeat(501)), /10 and 500/);
});

test("photo and lab uploads are multipart, validated and keep the facility hint", async () => {
  const { cookies, transport, requests } = setup();
  const { patientsApi } = api("src/lib/api/patients.ts", transport);
  await patientsApi.uploadPhoto("p", new Blob(["x"], { type: "image/png" }));
  assert.equal(requests[0].url, "/api/patients/p/photo");
  assert.ok(requests[0].data instanceof FormData);
  assert.ok(!String(requests[0].headers["Content-Type"]).includes("json"));
  const workspace = { activeTenantId: "facility-1", ownerUserId: "account-1" };
  const { medicalApi, labFileProblem } = load("src/lib/api/medical.ts", {
    "../http": transport,
    "./adapters": { adapters },
    "../sessionCookies": { sessionCookies: cookies },
    "@/hooks/useActiveWorkspace": { useActiveWorkspace: { getState: () => workspace } },
  });
  await medicalApi.uploadLabReportFile({
    file: new Blob(["%PDF"], { type: "application/pdf" }),
    patientId: "patient",
    reportType: "Blood Test",
    testDate: "2026-11-01",
    title: "CBC",
  });
  const upload = requests[1];
  assert.equal(upload.url, "/api/lab-reports/upload");
  assert.ok(upload.data instanceof FormData);
  assert.equal(upload.data.get("patientId"), "patient");
  assert.equal(upload.data.get("reportType"), "Blood Test");
  assert.equal(upload.data.get("recordId"), null);
  assert.equal(upload.headers["X-Workspace-Tenant-ID"], "facility-1");
  assert.ok(!String(upload.headers["Content-Type"]).includes("json"));
  assert.match(labFileProblem({ size: 11 * 1024 * 1024, type: "application/pdf" }), /10 MB/);
  assert.match(labFileProblem({ size: 10, type: "text/plain", name: "a.txt" }), /PDF, PNG or JPEG/);
  assert.equal(labFileProblem({ size: 10, type: "image/jpeg" }), null);
  assert.throws(() =>
    medicalApi.uploadLabReportFile({ file: new Blob(["x"], { type: "text/html" }), patientId: "p", reportType: "t" }),
  );
  await medicalApi.labReportFileUrl("lab");
  await medicalApi.recordAmendments("rec");
  await medicalApi.updateRecord("rec", { diagnosis: "New" }, " Corrected ");
  assert.equal(requests[2].url, "/api/lab-reports/lab/file-url");
  assert.equal(requests[3].url, "/api/records/rec/amendments");
  assert.equal(body(requests[4]).amendmentReason, "Corrected");
  assert.throws(() => medicalApi.updateRecord("rec", {}, "  "), /why/);
});

test("bookings carry an Idempotency-Key and availability uses the v2 query", async () => {
  const { transport, requests } = setup();
  transport.http.defaults.adapter = async (config) => {
    requests.push(config);
    return response(config, config.url.includes("availability")
      ? [{ date: "2026-11-28", slots: [{ start: "s", end: "e", available: false }] }, { date: "2026-11-29" }]
      : { appointmentId: "visit", doctorId: "d", tenantId: "t" });
  };
  const { appointmentsApi } = api("src/lib/api/appointments.ts", transport, {
    "./doctors": { doctorsApi: {} },
    "./tenants": { tenantsApi: {} },
  });
  const days = await appointmentsApi.availability({ doctorId: "d", tenantId: "t", from: "2026-11-28", days: 90 });
  same(requests[0].params, { doctorId: "d", tenantId: "t", from: "2026-11-28", days: 31 });
  assert.equal(days[0].slots[0].available, false);
  same(days[1].slots, []);
  const visit = await appointmentsApi.create({ patientId: "p", doctorId: "d", tenantId: "t" }, "key-1");
  assert.equal(visit.id, "visit");
  assert.equal(requests[1].headers["Idempotency-Key"], "key-1");
  await appointmentsApi.checkIn("visit");
  await appointmentsApi.noShow("visit");
  assert.equal(requests[2].url, "/api/appointments/visit/check-in");
  assert.equal(requests[3].url, "/api/appointments/visit/no-show");
  assert.equal(requests[3].method, "put");
});

test("account security endpoints and token persistence follow the v2 contract", async () => {
  const { cookies, transport, requests } = setup();
  transport.http.defaults.adapter = async (config) => {
    requests.push(config);
    if (config.url === "/api/auth/sessions")
      return response(config, [{ sessionId: "s1", current: true }, { sessionId: "s2" }]);
    if (config.url === "/api/auth/change-password" || config.url === "/api/auth/accept-invite")
      return response(config, { accessToken: "a2", refreshToken: "r2", userId: "account", role: "PATIENT" });
    return response(config, null);
  };
  const { authApi } = api("src/lib/api/auth.ts", transport, {
    "../sessionCookies": { sessionCookies: cookies },
  });
  const pair = await authApi.changePassword({ currentPassword: "Old12345", newPassword: "New12345" });
  assert.equal(pair.refreshToken, "r2");
  assert.equal(pair.user.id, "account");
  const sessions = await authApi.sessions();
  same(sessions.map((s) => [s.id, s.current]), [["s1", true], ["s2", false]]);
  await authApi.revokeSession("s2");
  await authApi.logoutAll();
  await authApi.resendVerification("a@example.com");
  const invited = await authApi.acceptInvite("tok", "New12345");
  assert.equal(invited.accessToken, "a2");
  same(
    requests.map((r) => `${r.method.toUpperCase()} ${r.url}`),
    [
      "POST /api/auth/change-password",
      "GET /api/auth/sessions",
      "DELETE /api/auth/sessions/s2",
      "POST /api/auth/logout-all",
      "POST /api/auth/resend-verification",
      "POST /api/auth/accept-invite",
    ],
  );
  same(body(requests[5]), { token: "tok", newPassword: "New12345" });
});

test("session endpoints refresh on 401 but credential endpoints never do", async () => {
  const { cookies, mockAxios, transport } = setup();
  let refreshes = 0;
  mockAxios.post = async () => {
    refreshes++;
    return { data: { data: { accessToken: "access-1", refreshToken: "refresh-1" } } };
  };
  transport.http.defaults.adapter = async (config) => {
    if (config.headers.Authorization === "Bearer access-0") throw expired(config);
    return response(config, []);
  };
  await transport.http.get("/api/auth/sessions");
  assert.equal(refreshes, 1);
  assert.equal(cookies.refreshToken, "refresh-1");
  transport.http.defaults.adapter = async (config) => {
    throw expired(config);
  };
  await assert.rejects(transport.http.post("/api/auth/login", {}));
  await assert.rejects(transport.http.post("/api/auth/accept-invite", {}));
  assert.equal(refreshes, 1);
});

test("invite-mode staff creation omits the password and supports resending", async () => {
  const { transport, requests } = setup();
  transport.http.defaults.adapter = async (config) => {
    requests.push(config);
    return response(config, { userId: "staff", email: "s@example.com", invitePending: true, role: "RECEPTIONIST" });
  };
  const { usersApi } = api("src/lib/api/users.ts", transport);
  const staff = await usersApi.adminCreate({ username: "s", email: "s@example.com", password: "", role: "RECEPTIONIST", tenantId: "t" });
  assert.equal("password" in body(requests[0]), false);
  assert.equal(staff.id, "staff");
  assert.equal(staff.invitePending, true);
  await usersApi.resendInvite("staff");
  assert.equal(requests[1].url, "/api/users/staff/resend-invite");
  assert.equal(requests[1].method, "post");
});

test("doctor, tenant, report and notification v2 calls", async () => {
  const { transport, requests } = setup();
  const { doctorsApi } = api("src/lib/api/doctors.ts", transport);
  await doctorsApi.list({ verifiedOnly: true });
  await doctorsApi.list();
  await doctorsApi.setVerification("d", true, " ok ");
  await doctorsApi.acceptAffiliation("d", "t");
  await doctorsApi.declineAffiliation("d", "t");
  await doctorsApi.scheduleExceptions("d", { from: "2026-11-01", to: "2026-12-01" });
  await doctorsApi.addScheduleException("d", { date: "2026-12-25", tenantId: "", startTime: "", reason: " Holiday " });
  await doctorsApi.removeScheduleException("d", "exc");
  const { tenantsApi } = api("src/lib/api/tenants.ts", transport);
  await tenantsApi.uploadLicence(new Blob(["%PDF"], { type: "application/pdf" }));
  await tenantsApi.licenceUrl("t");
  await tenantsApi.approve("t", " looks good ");
  const { reportsApi } = api("src/lib/api/reports.ts", transport);
  await reportsApi.export("r", "csv");
  const { notificationsApi } = api("src/lib/api/notifications.ts", transport);
  transport.http.defaults.adapter = async (config) => {
    requests.push(config);
    return response(config, { updated: 3 });
  };
  assert.equal(await notificationsApi.markAllRead(), 3);
  const calls = requests.map((r) => `${r.method.toUpperCase()} ${r.url}`);
  same(calls, [
    "GET /api/doctors",
    "GET /api/doctors",
    "PUT /api/doctors/d/verification",
    "PUT /api/doctors/d/affiliations/t/accept",
    "PUT /api/doctors/d/affiliations/t/decline",
    "GET /api/doctors/d/schedule-exceptions",
    "POST /api/doctors/d/schedule-exceptions",
    "DELETE /api/doctors/d/schedule-exceptions/exc",
    "POST /api/tenants/request/licence",
    "GET /api/tenants/t/licence-url",
    "PUT /api/tenants/t/approve",
    "GET /api/reports/r/export",
    "PUT /api/notifications/read-all",
  ]);
  same(requests[0].params, { verifiedOnly: true });
  assert.equal(requests[1].params, undefined);
  same(body(requests[2]), { verified: true, note: "ok" });
  same(body(requests[6]), { tenantId: null, date: "2026-12-25", startTime: null, endTime: null, reason: "Holiday" });
  assert.ok(requests[8].data instanceof FormData);
  same(body(requests[10]), { note: "looks good" });
  same(requests[11].params, { format: "csv" });
  assert.equal(requests[11].responseType, "blob");
});

test("public emergency lookup is anonymous, uncached and maps 404/429", async () => {
  const seen = [];
  const statuses = [200, 404, 429, 500];
  const fetchImpl = async (url, init) => {
    seen.push({ url, init });
    const status = statuses[seen.length - 1];
    return {
      status,
      ok: status === 200,
      json: async () => ({ success: true, data: { status: "ACTIVE", consentGiven: true, ambulanceNumber: "" } }),
    };
  };
  const { fetchPublicEmergency } = load("src/lib/api/publicEmergency.ts", {
    "../../config/env": { env: { apiBaseUrl: "https://api.example" } },
  });
  const ok = await fetchPublicEmergency("7Gk2PqX9aLm3Ns8T", { fetchImpl });
  assert.equal(ok.kind, "ok");
  assert.equal(ok.profile.ambulanceNumber, "1990");
  assert.equal(seen[0].url, "https://api.example/api/public/emergency/7Gk2PqX9aLm3Ns8T");
  assert.equal(seen[0].init.credentials, "omit");
  assert.equal(seen[0].init.cache, "no-store");
  assert.equal(seen[0].init.headers.Authorization, undefined);
  assert.equal((await fetchPublicEmergency("7Gk2PqX9aLm3Ns8T", { fetchImpl })).kind, "not-found");
  assert.equal((await fetchPublicEmergency("7Gk2PqX9aLm3Ns8T", { fetchImpl })).kind, "rate-limited");
  assert.equal((await fetchPublicEmergency("7Gk2PqX9aLm3Ns8T", { fetchImpl })).kind, "error");
  assert.equal((await fetchPublicEmergency("../../admin", { fetchImpl })).kind, "not-found");
  assert.equal(seen.length, 4);
});
