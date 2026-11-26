import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { prefsStorage } from "@/lib/tauri/prefs";
import {
  parseAdditionalSpecialities,
  type DoctorChamber,
  type DoctorProfile,
  type DoctorRegisterResult,
  type DoctorRegisterValues,
} from "./schemas";

/**
 * Non-secret local registry of doctors created or verified on this PC.
 * (No platform doctor-list API exists, and passwords are never stored here.)
 */
export interface TrackedDoctor {
  doctorId: string;
  accountId?: string;
  displayCode?: string;
  fullName: string;
  bmdcRegNo?: string;
  primarySpeciality?: string;
  additionalSpecialities: string[];
  qualifications?: string[];
  attachedHospital?: string;
  phone?: string;
  email?: string;
  photoUrl?: string;
  verified: boolean;
  active: boolean;
  chambers: DoctorChamber[];
  updatedAt: string;
}

interface DoctorsStoreState {
  doctors: TrackedDoctor[];
  recordCreated: (values: DoctorRegisterValues, res: DoctorRegisterResult) => TrackedDoctor;
  recordProfile: (profile: DoctorProfile) => TrackedDoctor;
  recordChamber: (doctorId: string, chamber: DoctorChamber) => void;
  remove: (doctorId: string) => void;
  clear: () => void;
}

function mergeChambers(existing: DoctorChamber[], incoming: DoctorChamber[]): DoctorChamber[] {
  if (incoming.length === 0) return existing;
  const byId = new Map(existing.map((c) => [c.id, c]));
  for (const c of incoming) {
    const prev = byId.get(c.id);
    byId.set(c.id, prev ? { ...prev, ...c, sessionCount: c.sessionCount ?? prev.sessionCount } : c);
  }
  return [...byId.values()];
}

const MAX_DOCTORS = 100;

export const useDoctorsStore = create<DoctorsStoreState>()(
  persist(
    (set, get) => ({
      doctors: [],

      recordCreated(values, res) {
        const now = new Date().toISOString();
        const entry: TrackedDoctor = {
          doctorId: res.doctorId,
          accountId: res.accountId,
          displayCode: res.displayCode,
          fullName: values.fullName.trim(),
          bmdcRegNo: values.bmdcRegNo.trim(),
          primarySpeciality: values.primarySpeciality.trim(),
          additionalSpecialities: parseAdditionalSpecialities(values.additionalSpecialities),
          attachedHospital: values.attachedHospital.trim() || undefined,
          phone: res.phone ?? values.phone.trim(),
          email: res.email ?? (values.email.trim() || undefined),
          verified: false,
          active: true,
          chambers: [],
          updatedAt: now,
        };
        set((state) => ({
          doctors: [entry, ...state.doctors.filter((d) => d.doctorId !== entry.doctorId)].slice(0, MAX_DOCTORS),
        }));
        return entry;
      },

      recordProfile(profile) {
        const now = new Date().toISOString();
        const prev = get().doctors.find((d) => d.doctorId === profile.doctorId);
        const entry: TrackedDoctor = {
          doctorId: profile.doctorId,
          accountId: profile.accountId ?? prev?.accountId,
          displayCode: prev?.displayCode,
          fullName: profile.fullName || prev?.fullName || "Doctor",
          bmdcRegNo: profile.bmdcRegNo ?? prev?.bmdcRegNo,
          primarySpeciality: profile.primarySpeciality ?? prev?.primarySpeciality,
          additionalSpecialities: profile.additionalSpecialities.length
            ? profile.additionalSpecialities
            : (prev?.additionalSpecialities ?? []),
          attachedHospital: profile.attachedHospital ?? prev?.attachedHospital,
          phone: profile.phone ?? prev?.phone,
          email: profile.email ?? prev?.email,
          photoUrl: profile.photoUrl ?? prev?.photoUrl,
          verified: profile.verified,
          active: profile.active,
          chambers: mergeChambers(prev?.chambers ?? [], profile.chambers),
          updatedAt: now,
        };
        set((state) => ({
          doctors: [entry, ...state.doctors.filter((d) => d.doctorId !== entry.doctorId)].slice(0, MAX_DOCTORS),
        }));
        return entry;
      },

      recordChamber(doctorId, chamber) {
        const now = new Date().toISOString();
        set((state) => {
          const prev = state.doctors.find((d) => d.doctorId === doctorId);
          const next: TrackedDoctor = prev
            ? {
                ...prev,
                verified: true,
                chambers: mergeChambers(prev.chambers, [chamber]),
                updatedAt: now,
              }
            : {
                doctorId,
                fullName: "Doctor",
                additionalSpecialities: [],
                verified: true,
                active: true,
                chambers: [chamber],
                updatedAt: now,
              };
          return {
            doctors: [next, ...state.doctors.filter((d) => d.doctorId !== doctorId)].slice(0, MAX_DOCTORS),
          };
        });
      },

      remove(doctorId) {
        set((state) => ({ doctors: state.doctors.filter((d) => d.doctorId !== doctorId) }));
      },

      clear() {
        set({ doctors: [] });
      },
    }),
    {
      name: "tracked-doctors",
      version: 1,
      storage: createJSONStorage(() => prefsStorage),
      partialize: ({ doctors }) => ({ doctors }),
    },
  ),
);
