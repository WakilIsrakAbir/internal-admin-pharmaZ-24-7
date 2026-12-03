import {
  ActivityIcon,
  BadgeCheckIcon,
  BoxesIcon,
  Building2Icon,
  FactoryIcon,
  FlaskConicalIcon,
  HistoryIcon,
  LayoutDashboardIcon,
  MapIcon,
  MegaphoneIcon,
  PillIcon,
  RulerIcon,
  Settings2Icon,
  ShieldUserIcon,
  StethoscopeIcon,
  TabletsIcon,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  description: string;
  /** Roles (from GET /me) allowed to see this item. Omit to show to every admin. */
  roles?: string[];
  /** Small label next to the item, e.g. "Soon" for sections that are not available yet. */
  badge?: string;
}

export interface NavGroup {
  label: string | null;
  items: NavItem[];
}

/** Single source for the sidebar and top-bar breadcrumbs. */
export const navigation: NavGroup[] = [
  {
    label: null,
    items: [
      {
        title: "Overview",
        href: "/overview",
        icon: LayoutDashboardIcon,
        description: "Platform at a glance",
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
      },
      {
        title: "Doctors",
        href: "/doctors",
        icon: StethoscopeIcon,
        description: "Onboard doctors, verify BMDC and create chambers",
      },
      {
        title: "Medicine",
        href: "/medicines",
        icon: TabletsIcon,
        description: "National medicine master catalogue and pricing",
      },
      {
        title: "Module Catalog",
        href: "/modules",
        icon: BoxesIcon,
        description: "Modules available to companies",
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
      },
      {
        title: "Lab Tests",
        href: "/master-data/lab-tests",
        icon: FlaskConicalIcon,
        description: "Diagnostic lab tests",
      },
      {
        title: "Dosage Forms",
        href: "/master-data/dosage-forms",
        icon: PillIcon,
        description: "Tablet, syrup, injection…",
      },
      {
        title: "Units",
        href: "/master-data/units",
        icon: RulerIcon,
        description: "Units of measure",
      },
      {
        title: "BD Geography",
        href: "/master-data/geography",
        icon: MapIcon,
        description: "Divisions, districts and cities",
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
      },
      {
        title: "Doctor Verification",
        href: "/doctor-verification",
        icon: BadgeCheckIcon,
        description: "Verify or withdraw BMDC doctor registrations",
        badge: "Soon",
      },
      {
        title: "Notifications",
        href: "/notifications",
        icon: MegaphoneIcon,
        description: "Broadcast system notifications",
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
        description: "Startup-seeded console administrators",
      },
      {
        title: "Audit Log",
        href: "/audit-log",
        icon: HistoryIcon,
        description: "Company onboarding, edit and module change history",
      },
    ],
  },
];

export const preferencesItem: NavItem = {
  title: "Preferences",
  href: "/preferences",
  icon: Settings2Icon,
  description: "Theme, table density and session",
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
