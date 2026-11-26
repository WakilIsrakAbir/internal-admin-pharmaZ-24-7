import { z } from "zod";
import { extractArray, isRecord, pick, readActive, readNumber, readString, type Json } from "@/lib/http/normalize";

// ---------------------------------------------------------------------------
// Shared validation helpers
// ---------------------------------------------------------------------------

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BD_MOBILE = /^(?:\+?88)?01[3-9]\d{8}$/;
const BMDC_RE = /^[A-Za-z0-9,-]{1,10}$/;
const POSTAL_RE = /^\d{4}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const HAS_LETTER_RE = /\p{L}/u;

export const cleanPhone = (value: string) => value.replace(/[\s-]/g, "");
const optional = (value: string) => (value.trim() === "" ? undefined : value.trim());
const maxMsg = (n: number) => `Keep it under ${n} characters.`;
const text = (n: number) => z.string().trim().max(n, maxMsg(n));
const required = (label: string, n: number) => z.string().trim().min(1, `${label} is required.`).max(n, maxMsg(n));
const optionalEmail = z.union([z.literal(""), z.email("Enter a valid email address.")]);

function optionalInt(label: string, min: number, max: number) {
  return z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) >= min && Number(v) <= max), `Enter a whole number between ${min} and ${max} for ${label}.`);
}

function optionalFee(label: string) {
  return z
    .string()
    .trim()
    .refine(
      (v) => v === "" || (Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= 99_999_999.99),
      `Enter a valid non-negative amount for ${label}.`,
    );
}

function optionalCoordinate(label: string, limit: number) {
  return z
    .string()
    .trim()
    .refine(
      (v) => v === "" || (Number.isFinite(Number(v)) && Math.abs(Number(v)) <= limit),
      `Enter a ${label.toLowerCase()} between -${limit} and ${limit}.`,
    );
}

// ---------------------------------------------------------------------------
// Constants (Chamber & Availability enums from the OpenAPI spec)
// ---------------------------------------------------------------------------

export const CONSULTATION_TYPES = [
  { value: "IN_PERSON", label: "In-person" },
  { value: "TELECONSULTATION", label: "Teleconsultation" },
  { value: "BOTH", label: "Both (In-person & Teleconsultation)" },
] as const;

export const PRACTICE_TYPES = [
  { value: "PRIVATE", label: "Private (appointment booking)" },
  { value: "QUEUE", label: "Queue (walk-in numbered slip)" },
] as const;

export const DAYS_OF_WEEK = [
  { value: "SATURDAY", label: "Sat" },
  { value: "SUNDAY", label: "Sun" },
  { value: "MONDAY", label: "Mon" },
  { value: "TUESDAY", label: "Tue" },
  { value: "WEDNESDAY", label: "Wed" },
  { value: "THURSDAY", label: "Thu" },
  { value: "FRIDAY", label: "Fri" },
] as const;

export const SESSION_CONSULTATION_TYPES = [
  { value: "IN_PERSON", label: "In-person" },
  { value: "TELECONSULTATION", label: "Teleconsultation" },
  { value: "FOLLOW_UP", label: "Follow-up" },
  { value: "PICKUP", label: "Pickup" },
] as const;

// ---------------------------------------------------------------------------
// 1. Doctor onboarding: POST /api/v1/platform/doctors (DoctorRegisterRequest)
// ---------------------------------------------------------------------------

export function parseAdditionalSpecialities(raw: string): string[] {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export const doctorRegisterSchema = z.object({
  fullName: required("Full name", 255),
  bmdcRegNo: z
    .string()
    .trim()
    .min(1, "BMDC registration number is required.")
    .max(10, "Keep BMDC registration number up to 10 characters.")
    .regex(BMDC_RE, "Use up to 10 letters, numbers, dashes or commas."),
  primarySpeciality: required("Primary speciality", 1000),
  additionalSpecialities: text(2000).refine(
    (v) => parseAdditionalSpecialities(v).length <= 20,
    "List at most 20 additional specialities.",
  ),
  attachedHospital: text(1000),
  phone: z
    .string()
    .trim()
    .min(1, "Mobile number is required.")
    .refine((v) => BD_MOBILE.test(cleanPhone(v)), "Enter an 11-digit mobile number, e.g. 01712345678."),
  email: optionalEmail,
  password: z.string().min(8, "Use at least 8 characters.").max(72, "Use at most 72 characters."),
});

export type DoctorRegisterValues = z.infer<typeof doctorRegisterSchema>;

export const emptyDoctorRegister: DoctorRegisterValues = {
  fullName: "",
  bmdcRegNo: "",
  primarySpeciality: "",
  additionalSpecialities: "",
  attachedHospital: "",
  phone: "",
  email: "",
  password: "",
};

export const doctorRegisterFields = Object.keys(emptyDoctorRegister) as (keyof DoctorRegisterValues)[];

/** Builds the `DoctorRegisterRequest` JSON part inside `multipart/form-data`. */
export function toDoctorRegisterPayload(v: DoctorRegisterValues): Json {
  const extra = parseAdditionalSpecialities(v.additionalSpecialities);
  return {
    fullName: v.fullName.trim(),
    bmdcRegNo: v.bmdcRegNo.trim(),
    primarySpeciality: v.primarySpeciality.trim(),
    additionalSpecialities: extra.length > 0 ? extra : undefined,
    attachedHospital: optional(v.attachedHospital),
    phone: cleanPhone(v.phone),
    email: optional(v.email),
    password: v.password,
  };
}

/** Wraps `doctor` (application/json Blob) and optional `photo` into a FormData body. */
export function toDoctorFormData(v: DoctorRegisterValues, photo?: File | null): FormData {
  const formData = new FormData();
  const doctor = toDoctorRegisterPayload(v);
  formData.append("doctor", new Blob([JSON.stringify(doctor)], { type: "application/json" }));
  if (photo) formData.append("photo", photo);
  return formData;
}

// ---------------------------------------------------------------------------
// 2. Chamber creation: POST /api/v1/platform/doctors/{id}/chambers
// ---------------------------------------------------------------------------

export const availabilitySessionSchema = z
  .object({
    sessionName: required("Session name", 100),
    scheduleMode: z.enum(["days", "date"]),
    daysOfWeek: z.array(z.string()).max(7, "Select at most 7 days."),
    specificDate: z.string().trim(),
    sessionStart: z.string().trim().regex(TIME_RE, "Enter start time as HH:MM (24-hour)."),
    sessionEnd: z.string().trim().regex(TIME_RE, "Enter end time as HH:MM (24-hour)."),
    avgConsultationTime: optionalInt("session consultation minutes", 1, 60),
    consultationTypes: z.array(z.string()),
  })
  .superRefine((v, ctx) => {
    if (v.scheduleMode === "days" && v.daysOfWeek.length === 0) {
      ctx.addIssue({ code: "custom", path: ["daysOfWeek"], message: "Pick at least one day of the week." });
    }
    if (v.scheduleMode === "date" && !DATE_RE.test(v.specificDate)) {
      ctx.addIssue({ code: "custom", path: ["specificDate"], message: "Pick a valid date (YYYY-MM-DD)." });
    }
    if (TIME_RE.test(v.sessionStart) && TIME_RE.test(v.sessionEnd) && v.sessionEnd <= v.sessionStart) {
      ctx.addIssue({ code: "custom", path: ["sessionEnd"], message: "End time must be after start time." });
    }
  });

export type AvailabilitySessionValues = z.infer<typeof availabilitySessionSchema>;

export const emptyAvailabilitySession = (): AvailabilitySessionValues => ({
  sessionName: "",
  scheduleMode: "days",
  daysOfWeek: ["SATURDAY", "MONDAY", "WEDNESDAY"],
  specificDate: "",
  sessionStart: "17:00",
  sessionEnd: "21:00",
  avgConsultationTime: "",
  consultationTypes: ["IN_PERSON"],
});

export const chamberCreateSchema = z
  .object({
    name: required("Chamber name", 255).refine(
      (v) => HAS_LETTER_RE.test(v),
      "Chamber name must contain at least one letter.",
    ),
    address: text(2000),
    postalCode: z
      .string()
      .trim()
      .refine((v) => v === "" || POSTAL_RE.test(v), "Postal code must be 4 digits."),
    phone: text(30),
    divisionId: z.string().trim(),
    districtId: z.string().trim(),
    cityId: z.string().trim(),
    gpsLat: optionalCoordinate("Latitude", 90),
    gpsLng: optionalCoordinate("Longitude", 180),
    avgConsultationTime: optionalInt("average consultation time", 1, 60),
    lift: optionalInt("lift floor", 0, 200),
    room: text(100),
    notes: text(2000),
    scheduleEffectiveFrom: z
      .string()
      .trim()
      .refine((v) => v === "" || DATE_RE.test(v), "Enter a valid date (YYYY-MM-DD)."),
    consultationType: z.enum(["IN_PERSON", "TELECONSULTATION", "BOTH"]),
    practiceType: z.enum(["PRIVATE", "QUEUE"]),
    feeFirstVisit: optionalFee("first visit fee"),
    feeReportView: optionalFee("report view fee"),
    feeSecondVisitWithinMonth: optionalFee("second visit (within month) fee"),
    feeSecondVisitAfterMonth: optionalFee("second visit (after month) fee"),
    availability: z.array(availabilitySessionSchema).max(20, "Add at most 20 availability sessions."),
  })
  .superRefine((v, ctx) => {
    const hasLat = v.gpsLat.trim() !== "";
    const hasLng = v.gpsLng.trim() !== "";
    if (hasLat !== hasLng) {
      ctx.addIssue({
        code: "custom",
        path: [hasLat ? "gpsLng" : "gpsLat"],
        message: "Provide both latitude and longitude, or leave both empty.",
      });
    }
  });

export type ChamberCreateValues = z.infer<typeof chamberCreateSchema>;

export const emptyChamberCreate: ChamberCreateValues = {
  name: "",
  address: "",
  postalCode: "",
  phone: "",
  divisionId: "",
  districtId: "",
  cityId: "",
  gpsLat: "",
  gpsLng: "",
  avgConsultationTime: "15",
  lift: "",
  room: "",
  notes: "",
  scheduleEffectiveFrom: "",
  consultationType: "IN_PERSON",
  practiceType: "PRIVATE",
  feeFirstVisit: "",
  feeReportView: "",
  feeSecondVisitWithinMonth: "",
  feeSecondVisitAfterMonth: "",
  availability: [],
};

export const chamberCreateFields = Object.keys(emptyChamberCreate) as (keyof ChamberCreateValues)[];

const optionalIntVal = (raw: string) => (raw.trim() === "" ? undefined : Number(raw.trim()));
const optionalNumberVal = (raw: string) => (raw.trim() === "" ? undefined : Number(raw.trim()));

export function toChamberPayload(v: ChamberCreateValues): Json {
  const hasGeoCoords = v.gpsLat.trim() !== "" && v.gpsLng.trim() !== "";
  return {
    name: v.name.trim(),
    address: optional(v.address),
    postalCode: optional(v.postalCode),
    phone: optional(v.phone) ? cleanPhone(v.phone.trim()) : undefined,
    divisionId: optional(v.divisionId),
    districtId: optional(v.districtId),
    cityId: optional(v.cityId),
    gpsLat: hasGeoCoords ? Number(v.gpsLat.trim()) : undefined,
    gpsLng: hasGeoCoords ? Number(v.gpsLng.trim()) : undefined,
    avgConsultationTime: optionalIntVal(v.avgConsultationTime),
    lift: optionalIntVal(v.lift),
    room: optional(v.room),
    notes: optional(v.notes),
    scheduleEffectiveFrom: optional(v.scheduleEffectiveFrom),
    consultationType: v.consultationType,
    practiceType: v.practiceType,
    feeFirstVisit: optionalNumberVal(v.feeFirstVisit),
    feeReportView: optionalNumberVal(v.feeReportView),
    feeSecondVisitWithinMonth: optionalNumberVal(v.feeSecondVisitWithinMonth),
    feeSecondVisitAfterMonth: optionalNumberVal(v.feeSecondVisitAfterMonth),
    availability:
      v.availability.length > 0
        ? v.availability.map((s) => ({
            sessionName: s.sessionName.trim(),
            daysOfWeek: s.scheduleMode === "days" ? s.daysOfWeek : undefined,
            specificDate: s.scheduleMode === "date" ? s.specificDate.trim() : undefined,
            sessionStart: s.sessionStart.trim(),
            sessionEnd: s.sessionEnd.trim(),
            avgConsultationTime: optionalIntVal(s.avgConsultationTime),
            consultationTypes: s.consultationTypes.length > 0 ? s.consultationTypes : undefined,
          }))
        : undefined,
  };
}

// ---------------------------------------------------------------------------
// Response mappers
// ---------------------------------------------------------------------------

export interface DoctorRegisterResult {
  accountId?: string;
  doctorId: string;
  displayCode?: string;
  email?: string;
  phone?: string;
  status?: string;
}

export interface DoctorChamber {
  id: string;
  name: string;
  address?: string;
  postalCode?: string;
  phone?: string;
  room?: string;
  lift?: number;
  avgConsultationTime?: number;
  consultationType?: string;
  practiceType?: string;
  feeFirstVisit?: number;
  feeReportView?: number;
  feeSecondVisitWithinMonth?: number;
  feeSecondVisitAfterMonth?: number;
  sessionCount?: number;
  active: boolean;
  createdAt?: string;
}

export interface DoctorListParams {
  page: number;
  size: number;
  search?: string;
  bmdcRegNo?: string;
  specialisation?: string;
  verified?: "all" | "verified" | "unverified";
  active?: "all" | "active" | "inactive";
}

export interface DoctorProfile {
  doctorId: string;
  accountId?: string;
  displayCode?: string;
  fullName: string;
  bmdcRegNo?: string;
  primarySpeciality?: string;
  additionalSpecialities: string[];
  designation?: string;
  formerPosition?: string;
  degrees?: string;
  qualifications: string[];
  attachedHospital?: string;
  phone?: string;
  email?: string;
  address?: string;
  gpsLat?: number;
  gpsLng?: number;
  notes?: string;
  photoUrl?: string;
  experienceYears?: number;
  feeFirstVisit?: number;
  feeSecondVisit?: number;
  feeReportView?: number;
  feeAfterOneMonth?: number;
  verified: boolean;
  active: boolean;
  chambers: DoctorChamber[];
  createdAt?: string;
  updatedAt?: string;
}

export function parseDoctorRegister(raw: unknown): DoctorRegisterResult {
  const r: Json = isRecord(raw) ? raw : {};
  const doctorId = readString(r, ["doctorId", "id"]) ?? "";
  if (!doctorId) throw new Error("The server did not return a doctorId.");
  return {
    accountId: readString(r, ["accountId"]),
    doctorId,
    displayCode: readString(r, ["displayCode"]),
    email: readString(r, ["email"]),
    phone: readString(r, ["phone"]),
    status: readString(r, ["status"]),
  };
}

export function parseChamber(raw: unknown): DoctorChamber {
  const r: Json = isRecord(raw) ? raw : {};
  const sessions = extractArray(pick(r, ["sessions"]));
  return {
    id: readString(r, ["id", "chamberId"]) ?? "",
    name: readString(r, ["name"]) ?? "Chamber",
    address: readString(r, ["address"]),
    postalCode: readString(r, ["postalCode"]),
    phone: readString(r, ["phone"]),
    room: readString(r, ["room"]),
    lift: readNumber(r, ["lift"]),
    avgConsultationTime: readNumber(r, ["avgConsultationTime"]),
    consultationType: readString(r, ["consultationType"]),
    practiceType: readString(r, ["practiceType"]),
    feeFirstVisit: readNumber(r, ["feeFirstVisit"]),
    feeReportView: readNumber(r, ["feeReportView"]),
    feeSecondVisitWithinMonth: readNumber(r, ["feeSecondVisitWithinMonth"]),
    feeSecondVisitAfterMonth: readNumber(r, ["feeSecondVisitAfterMonth"]),
    sessionCount: sessions?.length,
    active: readActive(r, true),
    createdAt: readString(r, ["createdAt"]),
  };
}

function readStringArray(r: Json, key: string): string[] {
  const value = pick<unknown>(r, [key]);
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string" && v.trim() !== "") : [];
}

export function parseDoctorProfile(raw: unknown): DoctorProfile {
  const r: Json = isRecord(raw) ? raw : {};
  const doctorId = readString(r, ["doctorId", "id"]) ?? "";
  const chambersRaw = extractArray(pick(r, ["chambers"])) ?? [];
  const first = readString(r, ["firstName"]);
  const last = readString(r, ["lastName"]);
  const fullName =
    readString(r, ["fullName", "name"]) ||
    [first, last].filter(Boolean).join(" ") ||
    readString(r, ["email"]) ||
    "Doctor";
  return {
    doctorId,
    accountId: readString(r, ["accountId"]),
    displayCode: readString(r, ["displayCode"]),
    fullName,
    bmdcRegNo: readString(r, ["bmdcRegNo"]),
    primarySpeciality: readString(r, ["primarySpeciality"]),
    additionalSpecialities: readStringArray(r, "additionalSpecialities"),
    designation: readString(r, ["designation"]),
    formerPosition: readString(r, ["formerPosition"]),
    degrees: readString(r, ["degrees"]),
    qualifications: readStringArray(r, "qualifications"),
    attachedHospital: readString(r, ["attachedHospital"]),
    phone: readString(r, ["phone"]),
    email: readString(r, ["email"]),
    address: readString(r, ["address"]),
    gpsLat: readNumber(r, ["gpsLat"]),
    gpsLng: readNumber(r, ["gpsLng"]),
    notes: readString(r, ["notes"]),
    photoUrl: readString(r, ["photoUrl"]),
    experienceYears: readNumber(r, ["experienceYears"]),
    feeFirstVisit: readNumber(r, ["feeFirstVisit"]),
    feeSecondVisit: readNumber(r, ["feeSecondVisit"]),
    feeReportView: readNumber(r, ["feeReportView"]),
    feeAfterOneMonth: readNumber(r, ["feeAfterOneMonth"]),
    verified: Boolean(pick(r, ["verified"])),
    active: readActive(r, true),
    chambers: chambersRaw.filter(isRecord).map(parseChamber),
    createdAt: readString(r, ["createdAt"]),
    updatedAt: readString(r, ["updatedAt"]),
  };
}
