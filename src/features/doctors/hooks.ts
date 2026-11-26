"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notify } from "@/lib/notify";
import { queryKeys } from "@/lib/query/keys";
import type { Page } from "@/types/api";
import { doctorsApi } from "./api";
import { useDoctorsStore } from "./doctors-store";
import { UUID_RE, type ChamberCreateValues, type DoctorListParams, type DoctorProfile, type DoctorRegisterValues } from "./schemas";

export function useDoctors(params: DoctorListParams, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.doctors.list(params),
    queryFn: ({ signal }) => doctorsApi.list(params, signal),
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  });
}

/**
 * Resolves a single doctor by UUID using the live list endpoint (checking existing query
 * cache first, then paging through GET /api/v1/platform/doctors when opened directly).
 */
export function useDoctorById(id: string | null) {
  const queryClient = useQueryClient();
  const valid = Boolean(id && UUID_RE.test(id));
  return useQuery({
    queryKey: [...queryKeys.doctors.all, "by-id", id],
    enabled: valid,
    queryFn: async ({ signal }) => {
      const targetId = id!;
      const cached = queryClient.getQueriesData<Page<DoctorProfile>>({ queryKey: queryKeys.doctors.all });
      for (const [, page] of cached) {
        const hit = page?.items?.find((d) => d.doctorId === targetId);
        if (hit) return hit;
      }
      const size = 100;
      const first = await doctorsApi.list({ page: 1, size, verified: "all", active: "all" }, signal);
      const hit1 = first.items.find((d) => d.doctorId === targetId);
      if (hit1) return hit1;
      const pages = Math.min(first.totalPages ?? 1, 10);
      for (let p = 2; p <= pages; p++) {
        const next = await doctorsApi.list({ page: p, size, verified: "all", active: "all" }, signal);
        const hit = next.items.find((d) => d.doctorId === targetId);
        if (hit) return hit;
      }
      return null;
    },
  });
}

export function useCreateDoctor() {
  const queryClient = useQueryClient();
  const recordCreated = useDoctorsStore((state) => state.recordCreated);
  return useMutation({
    mutationFn: ({ values, photo }: { values: DoctorRegisterValues; photo?: File | null }) =>
      doctorsApi.create(values, photo),
    onSuccess: (res, { values }) => {
      recordCreated(values, res);
      void queryClient.invalidateQueries({ queryKey: queryKeys.doctors.all });
      notify.success(
        "Doctor created (unverified)",
        `${values.fullName.trim()}${res.displayCode ? ` (${res.displayCode})` : ""} — verify BMDC before creating chambers.`,
      );
    },
  });
}

export function useVerifyDoctor() {
  const queryClient = useQueryClient();
  const recordProfile = useDoctorsStore((state) => state.recordProfile);
  return useMutation({
    mutationFn: (id: string) => doctorsApi.verify(id),
    onSuccess: (profile) => {
      recordProfile(profile);
      void queryClient.invalidateQueries({ queryKey: queryKeys.doctors.all });
      notify.success("Doctor verified", `${profile.fullName} is now BMDC verified and ready for chambers.`);
    },
    onError: (error) => notify.error(error, "Couldn't verify the doctor"),
  });
}

export function useUnverifyDoctor() {
  const queryClient = useQueryClient();
  const recordProfile = useDoctorsStore((state) => state.recordProfile);
  return useMutation({
    mutationFn: (id: string) => doctorsApi.unverify(id),
    onSuccess: (profile) => {
      recordProfile(profile);
      void queryClient.invalidateQueries({ queryKey: queryKeys.doctors.all });
      notify.success("Verification withdrawn", `${profile.fullName} is now marked unverified.`);
    },
    onError: (error) => notify.error(error, "Couldn't withdraw verification"),
  });
}

export function useCreateChamber() {
  const queryClient = useQueryClient();
  const recordChamber = useDoctorsStore((state) => state.recordChamber);
  return useMutation({
    mutationFn: ({ doctorId, values }: { doctorId: string; values: ChamberCreateValues }) =>
      doctorsApi.createChamber(doctorId, values),
    onSuccess: (chamber, { doctorId }) => {
      recordChamber(doctorId, chamber);
      void queryClient.invalidateQueries({ queryKey: queryKeys.doctors.all });
      notify.success("Chamber created", `${chamber.name} has been added.`);
    },
  });
}
