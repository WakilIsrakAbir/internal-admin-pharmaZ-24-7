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
