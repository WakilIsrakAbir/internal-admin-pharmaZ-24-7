import { describe, expect, it } from "vitest";
import type { ModuleItem } from "@/features/modules/schemas";
import {
  DEFAULT_ONBOARDING_MODULES,
  grantedKeyOf,
  nextModuleSet,
  ONBOARDING_MODULES,
  resolveOnboardingModules,
  toServerModuleKeys,
} from "./onboarding-modules";

const item = (key: string, label: string, active = true): ModuleItem => ({ key, label, category: "X", sortOrder: 0, active });

describe("onboarding modules", () => {
  it("offers exactly the web admin's 13 modules, in order, with Sales/Inventory/Purchase/POS pre-ticked", () => {
    expect(ONBOARDING_MODULES.map((m) => m.label)).toEqual([
      "Sales",
      "Inventory",
      "Purchase",
      "POS",
      "Accounts",
      "Appointment",
      "Portal",
      "Master Data",
      "Customer Portal",
      "Notifications",
      "User Management",
      "Setup",
      "Reports",
    ]);
    expect(DEFAULT_ONBOARDING_MODULES).toEqual(["SALES", "INVENTORY", "PURCHASE", "POS"]);
  });

  it("uses the preferred keys when there is no catalog", () => {
    expect(resolveOnboardingModules(undefined).every((m) => m.serverKey === m.id)).toBe(true);
    expect(toServerModuleKeys(["SALES", "USER_MGMT"], undefined)).toEqual(["SALES", "USER_MGMT"]);
  });

  it("matches the catalog by key, then by label, and marks the rest unavailable", () => {
    const catalog = [
      item("SALES", "Sales"),
      item("USER_MANAGEMENT", "Users & Roles"), // alternative key
      item("CUST_PORTAL", "Customer Portal"), // unknown key, same label
      item("NOTIFICATION", "Alerts"), // alternative key
      item("REPORTS", "Reports", false), // inactive in the catalog
      item("ECOMMERCE", "eCommerce"), // not offered at onboarding
    ];
    const byId = Object.fromEntries(resolveOnboardingModules(catalog).map((m) => [m.id, m.serverKey]));
    expect(byId).toMatchObject({
      SALES: "SALES",
      USER_MGMT: "USER_MANAGEMENT",
      CUSTOMER_PORTAL: "CUST_PORTAL",
      NOTIFICATIONS: "NOTIFICATION",
      REPORTS: null,
      INVENTORY: null,
    });
    expect(Object.values(byId)).not.toContain("ECOMMERCE");
    expect(toServerModuleKeys(["SALES", "INVENTORY", "CUSTOMER_PORTAL", "USER_MGMT"], catalog)).toEqual([
      "SALES",
      "CUST_PORTAL",
      "USER_MANAGEMENT",
    ]);
  });
});

describe("company module switches", () => {
  const catalog = [item("SALES", "Sales"), item("USER_MANAGEMENT", "User Management"), item("ECOMMERCE", "eCommerce")];
  const modules = Object.fromEntries(resolveOnboardingModules(catalog).map((m) => [m.id, m]));

  it("finds a subscription under the server key or any candidate key", () => {
    expect(grantedKeyOf(modules.USER_MGMT, ["USER_MANAGEMENT"])).toBe("USER_MANAGEMENT");
    expect(grantedKeyOf(modules.USER_MGMT, ["USER_MGMT"])).toBe("USER_MGMT");
    expect(grantedKeyOf(modules.SALES, ["POS"])).toBeNull();
  });

  it("switches one module and keeps everything else the company holds", () => {
    expect(nextModuleSet(["SALES", "ECOMMERCE"], modules.USER_MGMT, true)).toEqual(["SALES", "ECOMMERCE", "USER_MANAGEMENT"]);
    expect(nextModuleSet(["SALES", "USER_MGMT", "ECOMMERCE"], modules.USER_MGMT, false)).toEqual(["SALES", "ECOMMERCE"]);
    expect(nextModuleSet(["SALES"], modules.SALES, true)).toEqual(["SALES"]);
  });
});
