import { Toaster, toast } from "sonner";
import { errorCode } from "./error-code";

/** Where notifications appear. Rendered once, by the app root. */
export function Notifications() {
  return <Toaster position="bottom-right" richColors closeButton />;
}

/**
 * Shows the generic notification for a failure nothing else handles. The toast id is the error
 * code, so the same failure repeated doesn't stack.
 */
export function notifyFailure(error: unknown) {
  const code = errorCode(error);
  toast.error("Something went wrong.", { id: code, description: `Error code: ${code}` });
}
