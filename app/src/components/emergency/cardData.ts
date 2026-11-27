import type { EmergencyCardPrintDataDto } from "@/types/api";
import type { CardFaceData } from "./EmergencyCardFaces";

export function faceDataFromPrint(
  print: EmergencyCardPrintDataDto,
): CardFaceData {
  return {
    fullName: print.fullName,
    patientRef: print.patientRef,
    bloodGroup: print.bloodGroup ?? null,
    allergyAlert: print.allergyAlert ?? null,
    photoUrl: print.photoUrl ?? null,
    cardUrl: print.cardUrl || print.card.cardUrl,
    publicCode: print.card.publicCode,
  };
}

export const PRINT_STATUS_LABEL: Record<string, string> = {
  NOT_REQUESTED: "Not requested",
  ORDERED: "Ordered",
  PRINTED: "Printed",
  DELIVERED: "Delivered",
};
