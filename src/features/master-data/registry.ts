import { dosageFormsResource, labTestsResource, manufacturersResource, unitsResource } from "./resources";
import type { MasterResource } from "./types";

export const masterResources = {
  manufacturers: manufacturersResource,
  "lab-tests": labTestsResource,
  "dosage-forms": dosageFormsResource,
  units: unitsResource,
} satisfies Record<string, MasterResource>;

/** Route files pass this key (a string) because a server page can't pass the icon component to a client view. */
export type MasterResourceKey = keyof typeof masterResources;
