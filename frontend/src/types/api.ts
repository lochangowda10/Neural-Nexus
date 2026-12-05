import { z } from "zod";

export const VerdictSchema = z
  .enum([
    "VERIFIED",
    "ALTERED",
    "UNTRUSTED",
    "UNTRUSTED_ISSUER",
    "INVALID_SIGNATURE",
    "UNREADABLE",
  ])
  .transform((val): "VERIFIED" | "ALTERED" | "UNTRUSTED" | "UNREADABLE" => {
    if (val === "UNTRUSTED_ISSUER" || val === "INVALID_SIGNATURE") {
      return "UNTRUSTED";
    }
    return val;
  });

export type Verdict = "VERIFIED" | "ALTERED" | "UNTRUSTED" | "UNREADABLE";

export const FieldStatusSchema = z
  .string()
  .transform((val): "OK" | "TAMPERED" | "REVIEW" => {
    const upper = val.toUpperCase();
    if (upper === "OK" || upper === "PASS" || upper === "MATCH") return "OK";
    if (upper === "TAMPERED") return "TAMPERED";
    return "REVIEW";
  });

export type FieldStatus = "OK" | "TAMPERED" | "REVIEW";

export const SignedPayloadSchema = z
  .object({
    id: z.string().optional(),
    n: z.string().optional(),
    u: z.string().optional(),
    p: z.string().optional(),
    g: z.string().optional(),
    d: z.string().optional(),
  })
  .catchall(z.unknown());

export type SignedPayload = z.infer<typeof SignedPayloadSchema>;

export const CryptoInfoSchema = z.object({
  qr_detected: z.boolean().optional().default(false),
  token_version: z.string().nullable().optional(),
  raw_token: z.string().nullable().optional(),
  issuer_id: z.string().nullable().optional(),
  issuer_name: z.string().nullable().optional(),
  issuer_trusted: z.boolean().nullable().optional(),
  signature_valid: z.boolean().nullable().optional(),
  signed_payload: SignedPayloadSchema.nullable().optional(),
});

export type CryptoInfo = z.infer<typeof CryptoInfoSchema>;

export const GeometryInfoSchema = z.object({
  aruco_detected_ids: z.array(z.number()).nullable().optional(),
  blur_score: z.number().nullable().optional(),
  warped_image_b64: z.string().nullable().optional(),
});

export type GeometryInfo = z.infer<typeof GeometryInfoSchema>;

export const FieldEvidenceSchema = z.object({
  key: z.string(),
  label: z.string(),
  status: FieldStatusSchema,
  bbox_norm: z
    .tuple([z.number(), z.number(), z.number(), z.number()])
    .nullable()
    .optional(),
  expected_value: z.string().nullable().optional(),
  observed_ocr: z.string().nullable().optional(),
  ocr_match: z.boolean().nullable().optional(),
  foreign_ink_score: z.number().nullable().optional(),
  missing_ink_score: z.number().nullable().optional(),
  pen_color_detected: z.boolean().nullable().optional(),
  reason: z.string().nullable().optional(),
  crop_captured_b64: z.string().nullable().optional(),
  crop_expected_b64: z.string().nullable().optional(),
  crop_diff_b64: z.string().nullable().optional(),
});

export type FieldEvidence = z.infer<typeof FieldEvidenceSchema>;

export const ExplanationInfoSchema = z.object({
  source: z
    .string()
    .optional()
    .transform((s): "llm" | "template" =>
      s === "llm" ? "llm" : "template"
    ),
  summary: z.string().nullable().optional(),
  recommended_action: z.string().nullable().optional(),
});

export type ExplanationInfo = z.infer<typeof ExplanationInfoSchema>;

export const VerifyResponseSchema = z.object({
  verdict: VerdictSchema,
  verdict_code: z.string().optional().default("UNKNOWN"),
  confidence_notes: z.string().nullable().optional(),
  timing_ms: z.number().nullable().optional(),
  crypto: CryptoInfoSchema.nullable().optional(),
  geometry: GeometryInfoSchema.nullable().optional(),
  fields: z.array(FieldEvidenceSchema).nullable().optional(),
  explanation: ExplanationInfoSchema.nullable().optional(),
});

export type VerifyResponse = z.infer<typeof VerifyResponseSchema>;

export type DemoScenarioId =
  | "verified"
  | "altered"
  | "untrusted"
  | "unreadable";

/**
 * Safely parse an unknown API payload into a normalized VerifyResponse.
 * Falls back gracefully if fields are partially malformed while still throwing
 * on completely unparseable envelopes so the caller can show an error card.
 */
export function parseVerifyResponse(raw: unknown): VerifyResponse {
  const parsed = VerifyResponseSchema.safeParse(raw);
  if (parsed.success) {
    return parsed.data;
  }
  throw new Error(
    `Malformed verification response: ${parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ")}`
  );
}
