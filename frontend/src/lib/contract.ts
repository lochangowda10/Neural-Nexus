import { z } from "zod";
import type { VerifyResponse } from "@/types/api";

const image = z
  .string()
  .regex(/^data:image\/(png|jpeg);base64,[a-zA-Z0-9+/=]+$/);
const field = z.object({
  key: z.string(),
  label: z.string(),
  status: z.enum(["PASS", "TAMPERED"]),
  bbox_norm: z
    .tuple([z.number(), z.number(), z.number(), z.number()])
    .refine(
      ([x, y, w, h]) =>
        x >= 0 &&
        y >= 0 &&
        w > 0 &&
        h > 0 &&
        x + w <= 1.00001 &&
        y + h <= 1.00001,
    ),
  expected_value: z.string(),
  observed_ocr: z.string(),
  ocr_match: z.boolean(),
  foreign_ink_score: z.number(),
  missing_ink_score: z.number(),
  pen_color_detected: z.boolean(),
  reason: z.string(),
  crop_captured_b64: image,
  crop_expected_b64: image,
  crop_diff_b64: image,
});
export const reportSchema: z.ZodType<VerifyResponse> = z.object({
  verdict: z.enum([
    "VERIFIED",
    "ALTERED",
    "UNREADABLE",
    "INVALID_SIGNATURE",
    "UNTRUSTED_ISSUER",
  ]),
  verdict_code: z.string(),
  confidence_notes: z.string(),
  timing_ms: z.number().nonnegative(),
  crypto: z.object({
    qr_detected: z.boolean(),
    token_version: z.string().nullable(),
    issuer_id: z.string().nullable(),
    issuer_name: z.string().nullable(),
    issuer_trusted: z.boolean(),
    signature_valid: z.boolean(),
    raw_token: z.string().nullable(),
    signed_payload: z
      .object({
        id: z.string(),
        n: z.string(),
        u: z.string(),
        p: z.string(),
        g: z.string(),
        d: z.string(),
      })
      .nullable(),
  }),
  geometry: z.object({
    aruco_detected_ids: z.array(z.number()),
    blur_score: z.number().nullable(),
    warped_image_b64: image.nullable(),
  }),
  fields: z.array(field),
  explanation: z.object({
    source: z.enum(["template", "llm", "template_fallback"]),
    summary: z.string(),
    recommended_action: z.string(),
  }),
});
