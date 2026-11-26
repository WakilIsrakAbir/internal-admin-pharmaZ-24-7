"use client";

import { useMutation } from "@tanstack/react-query";
import { notify } from "@/lib/notify";
import { doctorsApi } from "./api";
import { useDoctorsStore } from "./doctors-store";
import type { ChamberCreateValues, DoctorRegisterValues } from "./schemas";

export function useCreateDoctor() {
  const recordCreated = useDoctorsStore((state) => state.recordCreated);
  return useMutation({
    mutationFn: ({ values, photo }: { values: DoctorRegisterValues; photo?: File | null }) =>
      doctorsApi.create(values, photo),
    onSuccess: (res, { values }) => {
      recordCreated(values, res);
      notify.success(
        "Doctor created (unverified)",
        `${values.fullName.trim()}${res.displayCode ? ` (${res.displayCode})` : ""} — verify BMDC before creating chambers.`,
      );
    },
  });
}

export function useVerifyDoctor() {
  const recordProfile = useDoctorsStore((state) => state.recordProfile);
  return useMutation({
    mutationFn: (id: string) => doctorsApi.verify(id),
    onSuccess: (profile) => {
      recordProfile(profile);
      notify.success("Doctor verified", `${profile.fullName} is now BMDC verified and ready for chambers.`);
    },
    onError: (error) => notify.error(error, "Couldn't verify the doctor"),
  });
}

export function useUnverifyDoctor() {
  const recordProfile = useDoctorsStore((state) => state.recordProfile);
  return useMutation({
    mutationFn: (id: string) => doctorsApi.unverify(id),
    onSuccess: (profile) => {
      recordProfile(profile);
      notify.success("Verification withdrawn", `${profile.fullName} is now marked unverified.`);
    },
    onError: (error) => notify.error(error, "Couldn't withdraw verification"),
  });
}

export function useCreateChamber() {
  const recordChamber = useDoctorsStore((state) => state.recordChamber);
  return useMutation({
    mutationFn: ({ doctorId, values }: { doctorId: string; values: ChamberCreateValues }) =>
      doctorsApi.createChamber(doctorId, values),
    onSuccess: (chamber, { doctorId }) => {
      recordChamber(doctorId, chamber);
      notify.success("Chamber created", `${chamber.name} has been added.`);
    },
  });
}
