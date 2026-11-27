import { adapters } from "./adapters";
import { http, unwrap } from "../http";
import type { ReportCreatePayload, ReportDto } from "../../types/api";

export const reportsApi = {
  generate: (payload: ReportCreatePayload) =>
    unwrap<ReportDto>(http.post("/api/reports", payload), adapters.report),
  getById: (id: string) =>
    unwrap<ReportDto>(http.get(`/api/reports/${id}`), adapters.report),
  byTenant: (tenantId: string) =>
    unwrap<ReportDto[]>(
      http.get(`/api/reports/tenant/${tenantId}`),
      adapters.report,
    ),
  byPatient: (patientId: string) =>
    unwrap<ReportDto[]>(
      http.get(`/api/reports/patient/${patientId}`),
      adapters.report,
    ),
  /** v2 §10 — CSV / JSON file of a COMPLETED report. */
  export: async (id: string, format: "csv" | "json") => {
    const res = await http.get<Blob>(`/api/reports/${id}/export`, {
      params: { format },
      responseType: "blob",
    });
    return {
      blob: res.data,
      disposition: res.headers?.["content-disposition"] as string | undefined,
    };
  },
  byRequester: (userId: string) =>
    unwrap<ReportDto[]>(
      http.get(`/api/reports/requested-by/${userId}`),
      adapters.report,
    ),
};
