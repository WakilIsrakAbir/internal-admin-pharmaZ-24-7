import { http } from "@/lib/http/client";
import { endpoints } from "@/lib/http/endpoints";
import { extractArray, isRecord, normalizePage, readId, readString } from "@/lib/http/normalize";
import { applyClientPaging, toListQuery } from "@/lib/http/query";
import type { ListParams, Page } from "@/types/api";
import { parseMasterItem, toCreatePayload, toUpdatePayload, type MasterFormValues } from "./schemas";
import type { MasterItem, MasterResource } from "./types";

/**
 * Shared client for PlatformLookupAdminController (dosage forms, units: keyed by code),
 * PlatformManufacturerAdminController and PlatformLabTestAdminController (keyed by id).
 * All use the platform JWT (Bearer).
 */
export const masterDataApi = {
  /** GET {collection} with the resource's own search / status / paging parameters. */
  async list(resource: MasterResource, params: ListParams, signal?: AbortSignal): Promise<Page<MasterItem>> {
    const raw = await http.get(resource.endpoint, { query: toListQuery(params, resource.listQuery), signal });
    return applyClientPaging(normalizePage(raw, (item) => parseMasterItem(resource, item), params), params, {
      matches: (item, term) => Object.values(item.values).some((v) => typeof v === "string" && v.toLowerCase().includes(term)),
      isActive: resource.status ? (item) => item.active : undefined,
      // Lookups (units, dosage forms) take no page/size: the server always returns the whole list.
      clientSide: resource.listQuery.paginated === false,
    });
  },

  /** GET {collection}/{id}: full record before editing. */
  async get(resource: MasterResource, key: string, signal?: AbortSignal): Promise<MasterItem> {
    const raw = await http.get(endpoints.masterData.item(resource.endpoint, key), { signal });
    if (!isRecord(raw)) throw new Error(`The server returned an unexpected ${resource.singular} record.`);
    return parseMasterItem(resource, raw);
  },

  /** Typeahead, e.g. GET /manufacturers/search?q= -> [{ id, name }] */
  async typeahead(resource: MasterResource, term: string, signal?: AbortSignal): Promise<{ id: string; name: string }[]> {
    if (!resource.typeahead) return [];
    const raw = await http.get(resource.typeahead.endpoint, { query: { [resource.typeahead.param]: term }, signal });
    return (extractArray(raw) ?? [])
      .filter(isRecord)
      .map((item) => ({ id: readId(item), name: readString(item, ["name"]) ?? "" }))
      .filter((item) => item.id);
  },

  /** POST {collection} */
  async create(resource: MasterResource, values: MasterFormValues) {
    await http.post(resource.endpoint, toCreatePayload(resource, values));
  },

  /** PUT {collection}/{id | code} with only the changed fields. */
  async update(resource: MasterResource, item: MasterItem, values: MasterFormValues, changed: Iterable<string>) {
    await http.put(endpoints.masterData.item(resource.endpoint, item.id), toUpdatePayload(resource, values, changed));
  },

  /** PATCH {collection}/{id}/status { isActive }, or PUT {collection}/{code} { isActive } for lookups. */
  async setStatus(resource: MasterResource, item: MasterItem, active: boolean) {
    if (resource.status?.via === "put") {
      await http.put(endpoints.masterData.item(resource.endpoint, item.id), { isActive: active });
    } else {
      await http.patch(endpoints.masterData.status(resource.endpoint, item.id), { isActive: active });
    }
  },

  /** DELETE {collection}/{id | code} (soft delete) */
  async remove(resource: MasterResource, key: string) {
    await http.delete(endpoints.masterData.item(resource.endpoint, key));
  },
};
