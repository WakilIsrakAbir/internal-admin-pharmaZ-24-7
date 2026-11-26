import { http } from "@/lib/http/client";
import { endpoints } from "@/lib/http/endpoints";
import { API_PAGE_BASE, normalizePage } from "@/lib/http/normalize";
import type { Page } from "@/types/api";
import {
  parseChamber,
  parseDoctorProfile,
  parseDoctorRegister,
  toChamberPayload,
  toDoctorFormData,
  type ChamberCreateValues,
  type DoctorChamber,
  type DoctorListParams,
  type DoctorProfile,
  type DoctorRegisterResult,
  type DoctorRegisterValues,
} from "./schemas";

/**
 * Platform — Doctors, Onboarding & Verification.
 * All five endpoints authenticate with the platform admin Bearer JWT (SYSTEM_ADMIN).
 */
export const doctorsApi = {
  /** GET /api/v1/platform/doctors?search&bmdcRegNo&specialisation&active&verified&page&size */
  async list(params: DoctorListParams, signal?: AbortSignal): Promise<Page<DoctorProfile>> {
    const verified =
      params.verified === "verified" ? true : params.verified === "unverified" ? false : undefined;
    const active =
      params.active === "active" ? true : params.active === "inactive" ? false : undefined;
    const raw = await http.get(endpoints.doctors.collection, {
      signal,
      query: {
        search: params.search?.trim() || undefined,
        bmdcRegNo: params.bmdcRegNo?.trim() || undefined,
        specialisation: params.specialisation?.trim() || undefined,
        verified,
        active,
        page: params.page - 1 + API_PAGE_BASE,
        size: params.size,
      },
    });
    return normalizePage(raw, parseDoctorProfile, { page: params.page, size: params.size });
  },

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
