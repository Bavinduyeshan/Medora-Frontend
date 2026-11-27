import { useActiveWorkspace } from "@/hooks/useActiveWorkspace";
import { sessionCookies } from "../sessionCookies";
import { adapters } from "./adapters";
import { http, unwrap } from "../http";
import type {
  FileUrlDto,
  RecordAmendmentDto,
  DiseaseDto,
  LabReportDto,
  MedicalRecordCreatePayload,
  MedicalRecordDto,
  PrescriptionCreatePayload,
  PrescriptionDto,
} from "../../types/api";

function clinicalContext() {
  const workspace = useActiveWorkspace.getState();
  if (sessionCookies.role !== "DOCTOR") return {};
  if (
    !workspace.activeTenantId ||
    workspace.ownerUserId !== sessionCookies.userId
  ) {
    throw new Error(
      "Choose your active facility before adding clinical information.",
    );
  }
  return { headers: { "X-Workspace-Tenant-ID": workspace.activeTenantId } };
}

export const medicalApi = {
  // Diseases
  listDiseases: () =>
    unwrap<DiseaseDto[]>(http.get("/api/diseases"), adapters.disease),
  getDisease: (id: string) =>
    unwrap<DiseaseDto>(http.get(`/api/diseases/${id}`), adapters.disease),
  createDisease: (payload: {
    name: string;
    icdCode?: string;
    category?: string;
    description?: string;
  }) =>
    unwrap<DiseaseDto>(
      http.post("/api/diseases", { category: "GENERAL", ...payload }),
      adapters.disease,
    ),

  // Records
  createRecord: (payload: MedicalRecordCreatePayload) =>
    unwrap<MedicalRecordDto>(
      http.post(
        "/api/records",
        { ...payload, followUpDate: payload.followUpDate || undefined },
        clinicalContext(),
      ),
      adapters.record,
    ),
  getRecord: (id: string) =>
    unwrap<MedicalRecordDto>(http.get(`/api/records/${id}`), adapters.record),
  /** v2 §6.4 — every edit stores an amendment; a reason is required. */
  updateRecord: (
    id: string,
    payload: Partial<MedicalRecordCreatePayload>,
    amendmentReason: string,
  ) => {
    const reason = amendmentReason?.trim();
    if (!reason) throw new Error("Explain why this record is being changed.");
    return unwrap<MedicalRecordDto>(
      http.put(
        `/api/records/${id}`,
        {
          ...payload,
          followUpDate: payload.followUpDate || undefined,
          amendmentReason: reason,
        },
        clinicalContext(),
      ),
      adapters.record,
    );
  },
  recordAmendments: (id: string) =>
    unwrap<RecordAmendmentDto[]>(
      http.get(`/api/records/${id}/amendments`),
      adapters.amendment,
    ),
  /** v2 §6.5 — PDF export (owner patient or ADMIN). */
  exportPatientRecords: async (patientId: string) => {
    const res = await http.get<Blob>(
      `/api/records/patient/${patientId}/export`,
      { responseType: "blob", headers: { Accept: "application/pdf" } },
    );
    return {
      blob: res.data,
      disposition: res.headers?.["content-disposition"] as string | undefined,
    };
  },
  patientHistory: (patientId: string) =>
    unwrap<MedicalRecordDto[]>(
      http.get(`/api/records/patient/${patientId}`),
      adapters.record,
    ),
  patientHistoryAtTenant: (patientId: string, tenantId: string) =>
    unwrap<MedicalRecordDto[]>(
      http.get(`/api/records/patient/${patientId}/tenant/${tenantId}`),
      adapters.record,
    ),
  tenantRecords: (tenantId: string) =>
    unwrap<MedicalRecordDto[]>(
      http.get(`/api/records/tenant/${tenantId}`),
      adapters.record,
    ),

  // Prescriptions
  createPrescription: (recordId: string, payload: PrescriptionCreatePayload) =>
    unwrap<PrescriptionDto>(
      http.post(
        `/api/records/${recordId}/prescriptions`,
        payload,
        clinicalContext(),
      ),
      adapters.prescription,
    ),
  recordPrescriptions: (recordId: string) =>
    unwrap<PrescriptionDto[]>(
      http.get(`/api/records/${recordId}/prescriptions`),
      adapters.prescription,
    ),
  getPrescription: (id: string) =>
    unwrap<PrescriptionDto>(
      http.get(`/api/prescriptions/${id}`),
      adapters.prescription,
    ),
  patientPrescriptions: (patientId: string) =>
    unwrap<PrescriptionDto[]>(
      http.get(`/api/prescriptions/patient/${patientId}`),
      adapters.prescription,
    ),
  dispensePrescription: (id: string) =>
    unwrap<PrescriptionDto>(
      http.put(`/api/prescriptions/${id}/dispense`),
      adapters.prescription,
    ),

  // Lab reports
  uploadLabReport: (payload: {
    patientId: string;
    recordId?: string;
    doctorId?: string;
    title: string;
    type: string;
    fileUrl?: string;
    resultsSummary?: string;
    flagged?: boolean;
    testDate?: string;
  }) =>
    unwrap<LabReportDto>(
      http.post(
        "/api/lab-reports",
        {
          patientId: payload.patientId,
          recordId: payload.recordId,
          doctorId: payload.doctorId,
          reportUrl: payload.fileUrl,
          reportFilename: payload.title,
          reportType: payload.type,
          notes: payload.resultsSummary,
          testDate: payload.testDate ?? new Date().toISOString().slice(0, 10),
        },
        clinicalContext(),
      ),
      adapters.lab,
    ),
  patientLabReports: (patientId: string) =>
    unwrap<LabReportDto[]>(
      http.get(`/api/lab-reports/patient/${patientId}`),
      adapters.lab,
    ),
  recordLabReports: (recordId: string) =>
    unwrap<LabReportDto[]>(
      http.get(`/api/lab-reports/record/${recordId}`),
      adapters.lab,
    ),
  getLabReport: (id: string) =>
    unwrap<LabReportDto>(http.get(`/api/lab-reports/${id}`), adapters.lab),

  /** v2 §6.2 — multipart upload (PDF/PNG/JPEG ≤ 10 MB). */
  uploadLabReportFile: (
    payload: {
      file: File | Blob;
      patientId: string;
      recordId?: string;
      reportType: string;
      testDate?: string;
      notes?: string;
      title?: string;
    },
    onProgress?: (percent: number) => void,
  ) => {
    const problem = labFileProblem(payload.file);
    if (problem) throw new Error(problem);
    const form = new FormData();
    form.append("file", payload.file);
    form.append("patientId", payload.patientId);
    form.append("reportType", payload.reportType);
    if (payload.recordId) form.append("recordId", payload.recordId);
    if (payload.testDate) form.append("testDate", payload.testDate);
    if (payload.notes) form.append("notes", payload.notes);
    if (payload.title) form.append("title", payload.title);
    const context = clinicalContext() as { headers?: Record<string, string> };
    return unwrap<LabReportDto>(
      http.post("/api/lab-reports/upload", form, {
        headers: { ...context.headers, "Content-Type": "multipart/form-data" },
        timeout: 120_000,
        onUploadProgress: (event) => {
          if (onProgress && event.total)
            onProgress(Math.round((event.loaded / event.total) * 100));
        },
      }),
      adapters.lab,
    );
  },
  labReportFileUrl: (id: string) =>
    unwrap<FileUrlDto>(http.get(`/api/lab-reports/${id}/file-url`)),
};

export const LAB_FILE_MAX_BYTES = 10 * 1024 * 1024;
export const LAB_FILE_TYPES = ["application/pdf", "image/png", "image/jpeg"];

/** Client-side check mirroring the server's magic-byte validation. */
export function labFileProblem(file: {
  size: number;
  type: string;
  name?: string;
}) {
  const byName = /\.(pdf|png|jpe?g)$/i.test(file.name ?? "");
  if (!LAB_FILE_TYPES.includes(file.type) && !(file.type === "" && byName))
    return "Choose a PDF, PNG or JPEG file.";
  if (file.size > LAB_FILE_MAX_BYTES) return "Files must be 10 MB or smaller.";
  if (file.size === 0) return "This file is empty.";
  return null;
}
