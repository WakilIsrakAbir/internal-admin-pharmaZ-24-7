import { toast } from "sonner";
import { errorMessage } from "@/lib/http/errors";

/** Toast helpers so every success / failure message looks the same. */
export const notify = {
  success(title: string, description?: string) {
    toast.success(title, { description });
  },
  error(error: unknown, title = "Something went wrong") {
    toast.error(title, { description: errorMessage(error) });
  },
  info(title: string, description?: string) {
    toast.info(title, { description });
  },
};
