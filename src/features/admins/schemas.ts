import { z } from "zod";
import { readActive, readId, readString, type Json } from "@/lib/http/normalize";

/** PlatformAdminResponse { id, email, firstName, lastName, isActive, createdAt } */
export interface PlatformAdmin {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  email: string;
  active: boolean;
  createdAt?: string;
}

export function parseAdmin(item: Json): PlatformAdmin {
  const email = readString(item, ["email"]) ?? "";
  const firstName = readString(item, ["firstName"]) ?? "";
  const lastName = readString(item, ["lastName"]) ?? "";
  return {
    id: readId(item),
    name: [firstName, lastName].filter(Boolean).join(" ") || email,
    firstName,
    lastName,
    email,
    active: readActive(item, true),
    createdAt: readString(item, ["createdAt"]),
  };
}

/** CreatePlatformAdminRequest: email, password (8–128), firstName (≤100), lastName (≤100), all required. */
export const adminFormSchema = z
  .object({
    firstName: z.string().trim().min(1, "Enter the first name.").max(100),
    lastName: z.string().trim().min(1, "Enter the last name.").max(100),
    email: z.email("Enter a valid email address."),
    password: z
      .string()
      .min(8, "Use at least 8 characters.")
      .max(128, "Use at most 128 characters.")
      .regex(/[A-Za-z]/, "Include at least one letter.")
      .regex(/\d/, "Include at least one number."),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords don't match.",
  });

export type AdminFormValues = z.infer<typeof adminFormSchema>;

export const adminFormFields = ["firstName", "lastName", "email", "password", "confirmPassword"] as const;

export function toAdminPayload(values: AdminFormValues): Json {
  return {
    email: values.email.trim(),
    password: values.password,
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
  };
}
