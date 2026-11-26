import { http } from "@/lib/http/client";
import { endpoints } from "@/lib/http/endpoints";
import {
  parseChamber,
  parseDoctorProfile,
  parseDoctorRegister,
  toChamberPayload,
  toDoctorFormData,
  type ChamberCreateValues,
  type DoctorChamber,
  type DoctorProfile,
  type DoctorRegisterResult,
  type DoctorRegisterValues,
} from "./schemas";

/**
 * PlatformDoctorOnboardingController & PlatformDoctorVerifyController.
 * All four endpoints authenticate with the platform admin Bearer JWT (SYSTEM_ADMIN).
 */
export const doctorsApi = {
  /** POST /api/v1/platform/doctors (multipart/form-data: doctor JSON + optional photo) */
  async create(values: DoctorRegisterValues, photo?: File | null): Promise<DoctorRegisterResult> {
    const raw = await http.post(endpoints.doctors.collection, toDoctorFormData(values, photo));
    return parseDoctorRegister(raw);
  },

  /** PATCH /api/v1/platform/doctors/{id}/verify */
  async verify(id: string): Promise<DoctorProfile> {
    return parseDoctorProfile(await http.patch(endpoints.doctors.verify(id)));
  },

  /** PATCH /api/v1/platform/doctors/{id}/unverify */
  async unverify(id: string): Promise<DoctorProfile> {
    return parseDoctorProfile(await http.patch(endpoints.doctors.unverify(id)));
  },

  /** POST /api/v1/platform/doctors/{id}/chambers (doctor must be active & verified) */
  async createChamber(id: string, values: ChamberCreateValues): Promise<DoctorChamber> {
    return parseChamber(await http.post(endpoints.doctors.chambers(id), toChamberPayload(values)));
  },
};
