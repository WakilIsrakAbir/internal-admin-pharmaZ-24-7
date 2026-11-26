import { describe, expect, it } from "vitest";
import {
  chamberCreateSchema,
  doctorRegisterSchema,
  emptyAvailabilitySession,
  emptyChamberCreate,
  emptyDoctorRegister,
  parseChamber,
  parseDoctorProfile,
  toChamberPayload,
  toDoctorFormData,
  type ChamberCreateValues,
  type DoctorRegisterValues,
} from "./schemas";

describe("doctor onboarding schemas", () => {
  const validDoctor: DoctorRegisterValues = {
    ...emptyDoctorRegister,
    fullName: "Dr. Md. Rahim Uddin",
    bmdcRegNo: "A-12345",
    primarySpeciality: "Cardiology",
    additionalSpecialities: "Echocardiography, Medicine",
    attachedHospital: "Square Hospital",
    phone: "017-1234 5678",
    email: "rahim@example.com",
    password: "Password1",
  };

  it("validates required doctor fields, BMDC format, and 72-char password limit", () => {
    expect(doctorRegisterSchema.safeParse(validDoctor).success).toBe(true);
    expect(doctorRegisterSchema.safeParse({ ...validDoctor, bmdcRegNo: "TOO-LONG-BMDC" }).success).toBe(false);
    expect(doctorRegisterSchema.safeParse({ ...validDoctor, password: "x".repeat(73) }).success).toBe(false);
    expect(doctorRegisterSchema.safeParse({ ...validDoctor, email: "" }).success).toBe(true);
  });

  it("builds multipart FormData with a JSON doctor blob and optional photo", async () => {
    const photo = new File(["img"], "avatar.png", { type: "image/png" });
    const fd = toDoctorFormData({ ...validDoctor, attachedHospital: "", email: "" }, photo);
    const doctorPart = fd.get("doctor") as Blob;
    expect(doctorPart).toBeInstanceOf(Blob);
    expect(doctorPart.type).toBe("application/json");
    const parsed = JSON.parse(await doctorPart.text()) as Record<string, unknown>;
    expect(parsed).toMatchObject({
      fullName: "Dr. Md. Rahim Uddin",
      bmdcRegNo: "A-12345",
      primarySpeciality: "Cardiology",
      additionalSpecialities: ["Echocardiography", "Medicine"],
      phone: "01712345678",
      password: "Password1",
    });
    expect(parsed.attachedHospital).toBeUndefined();
    expect(parsed.email).toBeUndefined();
    expect(fd.get("photo")).toBe(photo);
  });
});

describe("chamber creation schemas", () => {
  const validChamber: ChamberCreateValues = {
    ...emptyChamberCreate,
    name: "Dhanmondi Evening Chamber",
    postalCode: "1209",
    phone: "017-1111 2222",
    feeFirstVisit: "800",
    availability: [
      {
        ...emptyAvailabilitySession(),
        sessionName: "Evening",
        scheduleMode: "days",
        daysOfWeek: ["SATURDAY", "MONDAY"],
        sessionStart: "17:00",
        sessionEnd: "21:00",
      },
    ],
  };

  it("validates chamber name letters, paired coordinates, and session time order", () => {
    expect(chamberCreateSchema.safeParse(validChamber).success).toBe(true);
    expect(chamberCreateSchema.safeParse({ ...validChamber, name: "12345" }).success).toBe(false);
    expect(chamberCreateSchema.safeParse({ ...validChamber, gpsLat: "23.7", gpsLng: "" }).success).toBe(false);
    const badTime = chamberCreateSchema.safeParse({
      ...validChamber,
      availability: [{ ...validChamber.availability[0], sessionStart: "21:00", sessionEnd: "17:00" }],
    });
    expect(badTime.success).toBe(false);
  });

  it("serializes numeric fees, optional fields, and availability sessions", () => {
    const payload = toChamberPayload(validChamber);
    expect(payload).toMatchObject({
      name: "Dhanmondi Evening Chamber",
      postalCode: "1209",
      phone: "01711112222",
      avgConsultationTime: 15,
      feeFirstVisit: 800,
      consultationType: "IN_PERSON",
      practiceType: "PRIVATE",
      availability: [
        {
          sessionName: "Evening",
          daysOfWeek: ["SATURDAY", "MONDAY"],
          sessionStart: "17:00",
          sessionEnd: "21:00",
          consultationTypes: ["IN_PERSON"],
        },
      ],
    });
    expect(payload.gpsLat).toBeUndefined();
    expect(payload.feeReportView).toBeUndefined();
  });

  it("maps DoctorProfileResponse.chambers (chamberId) and ChamberResponse (id)", () => {
    const profile = parseDoctorProfile({
      doctorId: "d1",
      fullName: "Dr. Ayesha",
      verified: true,
      active: true,
      chambers: [{ chamberId: "c1", name: "Main Chamber" }],
    });
    expect(profile.chambers).toEqual([expect.objectContaining({ id: "c1", name: "Main Chamber" })]);

    const chamber = parseChamber({ id: "c2", name: "Branch Chamber", sessions: [{ id: "s1" }, { id: "s2" }] });
    expect(chamber).toMatchObject({ id: "c2", name: "Branch Chamber", sessionCount: 2 });
  });
});
