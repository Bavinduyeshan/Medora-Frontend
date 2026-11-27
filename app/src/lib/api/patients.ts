import { adapters } from "./adapters";
import { http, unwrap } from "../http";
import type {
  AccessGrantDto,
  CardPrintStatus,
  CardScanDto,
  EmergencyCardDto,
  EmergencyCardPrintDataDto,
  EmergencyContactDto,
  EmergencyContactPayload,
  EmergencySettingsDto,
  PageResponse,
  PatientCreatePayload,
  PatientDto,
  PatientQrDto,
  PrintQueueItemDto,
  QrScanPayload,
  QrScanResultDto,
  ScanHistoryEntryDto,
} from "../../types/api";

const multipart = { headers: { "Content-Type": "multipart/form-data" } };

export const patientsApi = {
  create: (payload: PatientCreatePayload) =>
    unwrap<PatientDto>(http.post("/api/patients", payload), adapters.patient),

  list: (page = 0, size = 20) =>
    unwrap<PageResponse<PatientDto>>(
      http.get("/api/patients", { params: { page, size } }),
      adapters.patient,
    ),

  getById: (patientId: string) =>
    unwrap<PatientDto>(
      http.get(`/api/patients/${patientId}`),
      adapters.patient,
    ),

  getByUserId: (userId: string) =>
    unwrap<PatientDto>(
      http.get(`/api/patients/user/${userId}`),
      adapters.patient,
    ),

  update: (patientId: string, payload: Partial<PatientCreatePayload>) =>
    unwrap<PatientDto>(
      http.put(`/api/patients/${patientId}`, payload),
      adapters.patient,
    ),

  getQr: (patientId: string) =>
    unwrap<PatientQrDto>(
      http.get(`/api/patients/${patientId}/qr`),
      adapters.qr,
    ),

  regenerateQr: (patientId: string) =>
    unwrap<PatientQrDto>(
      http.post(`/api/patients/${patientId}/qr/regenerate`),
      adapters.qr,
    ),

  /** v2 §5.6 — send exactly one of qrToken (legacy JWT) or cardCode. */
  scanQr: (payload: QrScanPayload) => {
    const hasToken = !!payload.qrToken?.trim();
    const hasCode = !!payload.cardCode?.trim();
    if (hasToken === hasCode)
      throw new Error("Provide either a card code or a legacy QR token.");
    const body: QrScanPayload = {
      tenantId: payload.tenantId,
      purpose: payload.purpose,
      ...(hasToken
        ? { qrToken: payload.qrToken!.trim() }
        : { cardCode: payload.cardCode!.trim() }),
    };
    return unwrap<QrScanResultDto>(http.post("/api/patients/qr/scan", body));
  },

  resolveQr: (token: string) =>
    unwrap<PatientDto>(http.get(`/api/patients/qr/${token}`), adapters.patient),

  scanHistory: (patientId: string, page = 0, size = 20) =>
    unwrap<PageResponse<ScanHistoryEntryDto>>(
      http.get(`/api/patients/${patientId}/scan-history`, {
        params: { page, size },
      }),
      adapters.scan,
    ),

  // ---- v2 §5.1 profile photo ------------------------------------------------
  uploadPhoto: (patientId: string, file: File | Blob) => {
    const form = new FormData();
    form.append("file", file);
    return unwrap<PatientDto>(
      http.post(`/api/patients/${patientId}/photo`, form, multipart),
      adapters.patient,
    );
  },
  deletePhoto: (patientId: string) =>
    unwrap<void>(http.delete(`/api/patients/${patientId}/photo`)),

  // ---- v2 §5.2 emergency contacts ---------------------------------------------
  emergencyContacts: (patientId: string) =>
    unwrap<EmergencyContactDto[]>(
      http.get(`/api/patients/${patientId}/emergency-contacts`),
      adapters.emergencyContact,
    ),
  addEmergencyContact: (patientId: string, payload: EmergencyContactPayload) =>
    unwrap<EmergencyContactDto>(
      http.post(`/api/patients/${patientId}/emergency-contacts`, payload),
      adapters.emergencyContact,
    ),
  updateEmergencyContact: (
    patientId: string,
    contactId: string,
    payload: EmergencyContactPayload,
  ) =>
    unwrap<EmergencyContactDto>(
      http.put(
        `/api/patients/${patientId}/emergency-contacts/${contactId}`,
        payload,
      ),
      adapters.emergencyContact,
    ),
  removeEmergencyContact: (patientId: string, contactId: string) =>
    unwrap<void>(
      http.delete(`/api/patients/${patientId}/emergency-contacts/${contactId}`),
    ),

  // ---- v2 §5.3 emergency settings ---------------------------------------------
  emergencySettings: (patientId: string) =>
    unwrap<EmergencySettingsDto>(
      http.get(`/api/patients/${patientId}/emergency-settings`),
    ),
  updateEmergencySettings: (
    patientId: string,
    payload: Partial<EmergencySettingsDto>,
  ) => {
    // Server-stamped fields are never sent back.
    const body: Partial<EmergencySettingsDto> = { ...payload };
    delete body.consentGivenAt;
    return unwrap<EmergencySettingsDto>(
      http.put(`/api/patients/${patientId}/emergency-settings`, body),
    );
  },

  // ---- v2 §5.4 emergency card -------------------------------------------------
  emergencyCard: (patientId: string) =>
    unwrap<EmergencyCardDto>(
      http.get(`/api/patients/${patientId}/emergency-card`),
      adapters.emergencyCard,
    ),
  reportCardLost: (patientId: string, reason?: string) =>
    unwrap<EmergencyCardDto>(
      http.post(`/api/patients/${patientId}/emergency-card/report-lost`, {
        reason: reason?.trim() || undefined,
      }),
      adapters.emergencyCard,
    ),
  orderCardPrint: (patientId: string) =>
    unwrap<EmergencyCardDto>(
      http.post(`/api/patients/${patientId}/emergency-card/order-print`),
      adapters.emergencyCard,
    ),
  cardPrintData: (patientId: string) =>
    unwrap<EmergencyCardPrintDataDto>(
      http.get(`/api/patients/${patientId}/emergency-card/print-data`),
      adapters.printData,
    ),
  printQueue: (page = 0, size = 20) =>
    unwrap<PageResponse<PrintQueueItemDto>>(
      http.get("/api/patients/emergency-cards/print-queue", {
        params: { page, size },
      }),
      adapters.printQueueItem,
    ),
  updatePrintStatus: (cardId: string, printStatus: CardPrintStatus) =>
    unwrap<EmergencyCardDto | null>(
      http.put(`/api/patients/emergency-cards/${cardId}/print-status`, {
        printStatus,
      }),
      (value) => (value ? adapters.emergencyCard(value) : value),
    ),
  cardScans: (patientId: string, page = 0, size = 20) =>
    unwrap<PageResponse<CardScanDto>>(
      http.get(`/api/patients/${patientId}/emergency-card/scans`, {
        params: { page, size },
      }),
      adapters.cardScan,
    ),

  // ---- v2 §5.7 break-glass ----------------------------------------------------
  breakGlass: (patientId: string, reason: string, tenantId?: string | null) => {
    const trimmed = reason.trim();
    if (trimmed.length < 10 || trimmed.length > 500)
      throw new Error("Give a reason between 10 and 500 characters.");
    return unwrap<AccessGrantDto>(
      http.post(`/api/patients/${patientId}/break-glass`, {
        reason: trimmed,
        tenantId: tenantId || undefined,
      }),
      adapters.accessGrant,
    );
  },
  accessGrants: (patientId: string) =>
    unwrap<AccessGrantDto[]>(
      http.get(`/api/patients/${patientId}/access-grants`),
      adapters.accessGrant,
    ),
};
