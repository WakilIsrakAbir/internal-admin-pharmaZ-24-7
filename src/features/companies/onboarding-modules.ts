import type { ModuleItem } from "@/features/modules/schemas";

/**
 * The modules offered when onboarding a company: the same 13, in the same order, as the
 * PharmaZ247 web admin's "Module Subscriptions" step. Anything else in the server catalog is
 * not offered here.
 *
 * `keys` are the backend module keys to look for, first one preferred. Most come from the
 * permission prefixes in the OpenAPI spec (`SALES:…`, `USER_MGMT:…`, `REPORTS:…`), which the
 * backend matches against subscribed module keys. The spec names no key for Portal, Customer
 * Portal or Notifications, so those are matched by key candidates or by label (see
 * `resolveOnboardingModules`), against GET /platform/modules.
 */
export interface OnboardingModule {
  /** Stable id kept in the form (the preferred key). */
  id: string;
  keys: string[];
  label: string;
  description: string;
}

export const ONBOARDING_MODULES: OnboardingModule[] = [
  { id: "SALES", keys: ["SALES"], label: "Sales", description: "Counter sales & invoicing" },
  { id: "INVENTORY", keys: ["INVENTORY"], label: "Inventory", description: "Batch & stock tracking" },
  { id: "PURCHASE", keys: ["PURCHASE", "PURCHASING"], label: "Purchase", description: "Purchase orders & GRN" },
  { id: "POS", keys: ["POS"], label: "POS", description: "Point-of-sale terminal" },
  { id: "ACCOUNTS", keys: ["ACCOUNTS", "ACCOUNTING"], label: "Accounts", description: "Ledgers, P&L, taxes" },
  { id: "APPOINTMENT", keys: ["APPOINTMENT", "APPOINTMENTS"], label: "Appointment", description: "Doctor scheduling" },
  { id: "PORTAL", keys: ["PORTAL", "PORTALS", "MR_PORTAL"], label: "Portal", description: "Customer & MR portals" },
  { id: "MASTER_DATA", keys: ["MASTER_DATA"], label: "Master Data", description: "Products, brands & categories" },
  { id: "CUSTOMER_PORTAL", keys: ["CUSTOMER_PORTAL"], label: "Customer Portal", description: "Customer self-service" },
  { id: "NOTIFICATIONS", keys: ["NOTIFICATIONS", "NOTIFICATION"], label: "Notifications", description: "SMS, email & push alerts" },
  { id: "USER_MGMT", keys: ["USER_MGMT", "USER_MANAGEMENT"], label: "User Management", description: "Users, roles & permissions" },
  { id: "SETUP", keys: ["SETUP"], label: "Setup", description: "System configuration" },
  { id: "REPORTS", keys: ["REPORTS", "REPORT", "REPORTING"], label: "Reports", description: "Sales, purchase & accounting reports" },
];

/** Pre-ticked for a new company. */
export const DEFAULT_ONBOARDING_MODULES = ["SALES", "INVENTORY", "PURCHASE", "POS"];

export interface ResolvedOnboardingModule extends OnboardingModule {
  /**
   * The key to send. Without a catalog (not loaded yet, or no platform key) it is the preferred
   * key; with a catalog it is the matching catalog key, or `null` when the server doesn't offer it.
   */
  serverKey: string | null;
}

const normalise = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Matches each onboarding module to the server catalog: by key first, then by label. */
export function resolveOnboardingModules(catalog: ModuleItem[] | undefined): ResolvedOnboardingModule[] {
  if (!catalog) return ONBOARDING_MODULES.map((module) => ({ ...module, serverKey: module.id }));
  const active = catalog.filter((item) => item.active);
  return ONBOARDING_MODULES.map((module) => {
    const byKey = module.keys.map((key) => active.find((item) => item.key.toUpperCase() === key)).find(Boolean);
    const byLabel = active.find((item) => normalise(item.label) === normalise(module.label));
    return { ...module, serverKey: (byKey ?? byLabel)?.key ?? null };
  });
}

const keysOf = (module: ResolvedOnboardingModule) => [...new Set([module.serverKey, ...module.keys].filter((k): k is string => Boolean(k)))];

/** The key under which the company holds this module, or null when it isn't subscribed. */
export function grantedKeyOf(module: ResolvedOnboardingModule, granted: readonly string[]): string | null {
  const held = new Set(granted.map((key) => key.toUpperCase()));
  return keysOf(module).find((key) => held.has(key.toUpperCase())) ?? null;
}

/**
 * The full subscription set to PUT after switching one module on or off. Keys outside the 13
 * (anything else the company holds) are kept as they are, so a switch never drops them.
 */
export function nextModuleSet(granted: readonly string[], module: ResolvedOnboardingModule, on: boolean): string[] {
  const own = new Set(keysOf(module).map((key) => key.toUpperCase()));
  const rest = granted.filter((key) => !own.has(key.toUpperCase()));
  return on ? [...rest, module.serverKey ?? module.id] : rest;
}

/** Form ids -> the keys to send in OnboardingRequest.modules (modules the server lacks are dropped). */
export function toServerModuleKeys(selected: string[], catalog: ModuleItem[] | undefined): string[] {
  const resolved = resolveOnboardingModules(catalog);
  return resolved.filter((module) => selected.includes(module.id) && module.serverKey).map((module) => module.serverKey!);
}
