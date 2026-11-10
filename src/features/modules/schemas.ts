import { readActive, readNumber, readString, type Json } from "@/lib/http/normalize";

/** ModuleResponse { key, label, description, category, sortOrder, isActive } from GET /platform/modules. */
export interface ModuleItem {
  /** Module key (e.g. SALES, INVENTORY): what company subscriptions store and PUT sends. */
  key: string;
  label: string;
  description?: string;
  category: string;
  sortOrder: number;
  active: boolean;
}

export function parseModule(item: Json): ModuleItem {
  const key = readString(item, ["key", "code", "moduleKey"]) ?? "";
  return {
    key,
    label: readString(item, ["label", "name", "displayName"]) ?? key,
    description: readString(item, ["description"]),
    category: readString(item, ["category"]) ?? "Other",
    sortOrder: readNumber(item, ["sortOrder"]) ?? 0,
    active: readActive(item, true),
  };
}

export function sortModules(modules: ModuleItem[]) {
  return [...modules].sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label));
}

/** Groups modules by category, keeping the API's sort order inside each group. */
export function groupByCategory(modules: ModuleItem[]): [string, ModuleItem[]][] {
  const groups = new Map<string, ModuleItem[]>();
  for (const item of sortModules(modules)) {
    const list = groups.get(item.category) ?? [];
    list.push(item);
    groups.set(item.category, list);
  }
  return [...groups.entries()];
}

/** Turns API keys like "HR_PAYROLL" or "hr-payroll" into "Hr Payroll" for display fallbacks. */
export function humanizeKey(key: string) {
  return key
    .toLowerCase()
    .split(/[_\-\s]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
