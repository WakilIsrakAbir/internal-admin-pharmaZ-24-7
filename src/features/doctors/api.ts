import { http } from "@/lib/http/client";
import { endpoints } from "@/lib/http/endpoints";
import { isRecord, readString } from "@/lib/http/normalize";

export type VerificationAction = "verify" | "unverify";

/** The parts of DoctorProfileResponse the UI shows after a verification change. */
export interface DoctorSummary {
  name?: string;
  bmdcRegNo?: string;
  verified?: boolean;
}

/** PlatformDoctorVerifyController (Bearer platform JWT) */
export const doctorsApi = {
  /** PATCH /api/v1/platform/doctors/{id}/verify | /unverify -> DoctorProfileResponse */
  async setVerification(doctorId: string, action: VerificationAction): Promise<DoctorSummary> {
    const path = action === "verify" ? endpoints.doctors.verify(doctorId) : endpoints.doctors.unverify(doctorId);
    const raw = await http.patch(path);
    if (!isRecord(raw)) return {};
    const first = readString(raw, ["firstName"]);
    const last = readString(raw, ["lastName"]);
    return {
      name: readString(raw, ["fullName"]) ?? ([first, last].filter(Boolean).join(" ") || undefined),
      bmdcRegNo: readString(raw, ["bmdcRegNo"]),
      verified: typeof raw.verified === "boolean" ? raw.verified : undefined,
    };
  },
};
