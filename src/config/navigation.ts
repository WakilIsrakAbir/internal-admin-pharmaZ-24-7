import {
  ActivityIcon,
  BadgeCheckIcon,
  BoxesIcon,
  Building2Icon,
  FactoryIcon,
  FlaskConicalIcon,
  LayoutDashboardIcon,
  MapIcon,
  MegaphoneIcon,
  PillIcon,
  RulerIcon,
  Settings2Icon,
  ShieldUserIcon,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  description: string;
  keywords?: string[];
  /** Roles (from GET /me) allowed to see this item. Omit to show to every admin. */
  roles?: string[];
  /** Small label next to the item, e.g. "Soon" for sections that are not available yet. */
  badge?: string;
}

export interface NavGroup {
  label: string | null;
  items: NavItem[];
}

/** Single source for the sidebar, command menu and top-bar breadcrumbs. */
export const navigation: NavGroup[] = [
  {
    label: null,
    items: [
      {
        title: "Overview",
        href: "/overview",
        icon: LayoutDashboardIcon,
        description: "Platform at a glance",
        keywords: ["dashboard", "home"],
      },
    ],
  },
  {
    label: "Tenants",
    items: [
      {
        title: "Companies",
        href: "/companies",
        icon: Building2Icon,
        description: "Onboard and manage tenant companies",
        keywords: ["tenants", "pharmacy", "onboard"],
      },
      {
        title: "Module Catalog",
        href: "/modules",
        icon: BoxesIcon,
        description: "Modules available to companies",
        keywords: ["add-ons", "features", "subscription"],
        badge: "Soon",
      },
    ],
  },
  {
    label: "Master Data",
    items: [
      {
        title: "Manufacturers",
        href: "/master-data/manufacturers",
        icon: FactoryIcon,
        description: "Drug manufacturers",
        keywords: ["pharma", "brand"],
      },
      {
        title: "Lab Tests",
        href: "/master-data/lab-tests",
        icon: FlaskConicalIcon,
        description: "Diagnostic lab tests",
        keywords: ["diagnostics", "pathology"],
      },
      {
        title: "Dosage Forms",
        href: "/master-data/dosage-forms",
        icon: PillIcon,
        description: "Tablet, syrup, injection…",
        keywords: ["lookup", "forms"],
      },
      {
        title: "Units",
        href: "/master-data/units",
        icon: RulerIcon,
        description: "Units of measure",
        keywords: ["lookup", "uom", "measure"],
      },
      {
        title: "BD Geography",
        href: "/master-data/geography",
        icon: MapIcon,
        description: "Divisions, districts and cities",
        keywords: ["bangladesh", "division", "district", "city", "location"],
      },
    ],
  },
  {
    label: "Operations",
    items: [
      {
        title: "POS Events",
        href: "/pos-events",
        icon: ActivityIcon,
        description: "Offline events uploaded by POS terminals",
        keywords: ["pos", "offline", "sync", "terminal", "sell", "refund", "register", "events"],
      },
      {
        title: "Doctor Verification",
        href: "/doctors",
        icon: BadgeCheckIcon,
        description: "Verify or unverify doctor profiles",
        keywords: ["doctor", "verify"],
        badge: "Soon",
      },
      {
        title: "Notifications",
        href: "/notifications",
        icon: MegaphoneIcon,
        description: "Broadcast system notifications",
        keywords: ["broadcast", "announce", "message"],
      },
    ],
  },
  {
    label: "Administration",
    items: [
      {
        title: "Platform Admins",
        href: "/admins",
        icon: ShieldUserIcon,
        description: "Who can use this console",
        keywords: ["users", "accounts", "team"],
      },
    ],
  },
];

export const preferencesItem: NavItem = {
  title: "Preferences",
  href: "/preferences",
  icon: Settings2Icon,
  description: "Theme, table density and session",
  keywords: ["settings", "theme", "dark mode"],
};

export function canSee(item: NavItem, roles: string[] | undefined) {
  if (!item.roles?.length) return true;
  return item.roles.some((role) => roles?.includes(role));
}

/** Finds the navigation entry for a pathname (longest matching prefix). */
export function findNavEntry(pathname: string): { group: NavGroup; item: NavItem } | null {
  let best: { group: NavGroup; item: NavItem } | null = null;
  const groups = [...navigation, { label: null, items: [preferencesItem] }];
  for (const group of groups) {
    for (const item of group.items) {
      if (pathname === item.href || pathname.startsWith(`${item.href}/`)) {
        if (!best || item.href.length > best.item.href.length) best = { group, item };
      }
    }
  }
  return best;
}
