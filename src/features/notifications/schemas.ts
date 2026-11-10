import { z } from "zod";
import type { Json } from "@/lib/http/normalize";

export const SEVERITIES = [
  { value: "INFO", label: "Information" },
  { value: "WARNING", label: "Warning" },
  { value: "CRITICAL", label: "Critical" },
] as const;

export type Severity = (typeof SEVERITIES)[number]["value"];

export const TITLE_MAX = 200;
export const BODY_MAX = 2000;

/** CreateNotificationRequest: title (≤200), body (≤2000), severity, actionUrl (≤500); one company per request. */
export const notificationFormSchema = z.object({
  title: z.string().trim().min(3, "Give the notification a short title.").max(TITLE_MAX),
  body: z.string().trim().min(5, "Write the message.").max(BODY_MAX),
  severity: z.enum(["INFO", "WARNING", "CRITICAL"]),
  actionUrl: z.string().trim().max(500, "Keep it under 500 characters."),
  companies: z.array(z.object({ id: z.string(), name: z.string() })).min(1, "Choose at least one company."),
});

export type NotificationFormValues = z.infer<typeof notificationFormSchema>;

export const emptyNotification: NotificationFormValues = {
  title: "",
  body: "",
  severity: "INFO",
  actionUrl: "",
  companies: [],
};

/** Body for one company. `type` GENERAL is the enum value for an admin-written message. */
export function toNotificationPayload(values: NotificationFormValues, companyId: string): Json {
  return {
    companyId,
    type: "GENERAL",
    title: values.title.trim(),
    body: values.body.trim(),
    severity: values.severity,
    actionUrl: values.actionUrl.trim() || undefined,
  };
}
