import { http } from "@/lib/http/client";
import { endpoints } from "@/lib/http/endpoints";
import { errorMessage } from "@/lib/http/errors";
import { getPlatformApiKey } from "@/features/platform-key/platform-key";
import { toNotificationPayload, type NotificationFormValues } from "./schemas";

export interface BroadcastResult {
  sent: { id: string; name: string }[];
  failed: { id: string; name: string; error: string }[];
}

/** PlatformNotificationController */
export const notificationsApi = {
  /**
   * POST /api/v1/platform/notifications, once per selected company (the API takes one
   * companyId per request). Accepts the platform API key or a SYSTEM_ADMIN JWT: the key is
   * used when saved, otherwise the signed-in admin's token.
   */
  async broadcast(values: NotificationFormValues): Promise<BroadcastResult> {
    const auth = (await getPlatformApiKey()) ? "apiKey" : "bearer";
    const result: BroadcastResult = { sent: [], failed: [] };
    for (const company of values.companies) {
      try {
        await http.post(endpoints.notifications.broadcast, toNotificationPayload(values, company.id), { auth });
        result.sent.push(company);
      } catch (error) {
        result.failed.push({ ...company, error: errorMessage(error) });
      }
    }
    if (result.sent.length === 0 && result.failed.length > 0) throw new Error(result.failed[0].error);
    return result;
  },
};
