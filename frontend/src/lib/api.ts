import {
  getMockResponse,
  inferScenarioFromFilename,
} from "@/lib/samples";
import {
  parseVerifyResponse,
  type DemoScenarioId,
  type VerifyResponse,
} from "@/types/api";

export type VerifyErrorCode =
  | "NETWORK"
  | "TIMEOUT"
  | "SERVER"
  | "INVALID_RESPONSE"
  | "ABORTED";

export class VerifyApiError extends Error {
  public readonly code: VerifyErrorCode;
  public readonly status?: number;

  constructor(code: VerifyErrorCode, message: string, status?: number) {
    super(message);
    this.name = "VerifyApiError";
    this.code = code;
    this.status = status;
  }
}

export const IS_MOCK_MODE = process.env.NEXT_PUBLIC_USE_MOCK === "true";

const REQUEST_TIMEOUT_MS = 45_000;

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new VerifyApiError("ABORTED", "Verification cancelled."));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new VerifyApiError("ABORTED", "Verification cancelled."));
      },
      { once: true }
    );
  });
}

export async function verifyDocument(
  file: File,
  options?: {
    scenarioHint?: DemoScenarioId;
    signal?: AbortSignal;
  }
): Promise<VerifyResponse> {
  if (IS_MOCK_MODE) {
    const latency = 850 + Math.floor(Math.random() * 450);
    await sleepWithAbort(latency, options?.signal);
    const scenario =
      options?.scenarioHint ?? inferScenarioFromFilename(file.name);
    return getMockResponse(scenario);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const forwardAbort = () => controller.abort();
  options?.signal?.addEventListener("abort", forwardAbort, { once: true });

  try {
    const formData = new FormData();
    formData.append("file", file);

    const response = await fetch("/api/v1/verify", {
      method: "POST",
      body: formData,
      signal: controller.signal,
    });

    if (!response.ok) {
      let detail = `Verifier returned HTTP ${response.status}`;
      try {
        const errBody = await response.json();
        if (errBody && typeof errBody.detail === "string") {
          detail = errBody.detail;
        }
      } catch {
        // Ignore non-JSON error body
      }
      throw new VerifyApiError("SERVER", detail, response.status);
    }

    const json = await response.json();
    try {
      return parseVerifyResponse(json);
    } catch (err) {
      throw new VerifyApiError(
        "INVALID_RESPONSE",
        err instanceof Error ? err.message : "Invalid verifier payload."
      );
    }
  } catch (err) {
    if (err instanceof VerifyApiError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === "AbortError") {
      if (options?.signal?.aborted) {
        throw new VerifyApiError("ABORTED", "Verification cancelled.");
      }
      throw new VerifyApiError(
        "TIMEOUT",
        "Verification timed out after 20 seconds. Check that the backend is responsive."
      );
    }
    throw new VerifyApiError(
      "NETWORK",
      "Could not reach the SatyaSeal verifier service. Ensure the backend is running or enable mock mode."
    );
  } finally {
    clearTimeout(timeoutId);
    options?.signal?.removeEventListener("abort", forwardAbort);
  }
}
