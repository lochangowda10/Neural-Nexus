export type VerdictType =
  | "VERIFIED"
  | "ALTERED"
  | "UNTRUSTED_ISSUER"
  | "INVALID_SIGNATURE"
  | "UNREADABLE";

export type FieldStatusType = "PASS" | "TAMPERED";

export type ExplanationSourceType = "template" | "llm" | "template_fallback";

export interface SignedPayload {
  id: string;
  n: string;
  u: string;
  p: string;
  g: string;
  d: string;
}

export interface CryptoResult {
  qr_detected: boolean;
  token_version: string | null;
  issuer_id: string | null;
  issuer_name: string | null;
  issuer_trusted: boolean;
  signature_valid: boolean;
  raw_token: string | null;
  signed_payload: SignedPayload | null;
}

export interface GeometryResult {
  aruco_detected_ids: number[];
  blur_score: number | null;
  warped_image_b64: string | null;
}

export interface FieldVerificationResult {
  key: string;
  label: string;
  status: FieldStatusType;
  bbox_norm: [number, number, number, number];
  expected_value: string;
  observed_ocr: string;
  ocr_match: boolean;
  foreign_ink_score: number;
  missing_ink_score: number;
  pen_color_detected: boolean;
  reason: string;
  crop_captured_b64: string;
  crop_expected_b64: string;
  crop_diff_b64: string;
}

export interface ExplanationResult {
  source: ExplanationSourceType;
  summary: string;
  recommended_action: string;
}

export interface VerifyResponse {
  verdict: VerdictType;
  verdict_code: string;
  confidence_notes: string;
  timing_ms: number;
  crypto: CryptoResult;
  geometry: GeometryResult;
  fields: FieldVerificationResult[];
  explanation: ExplanationResult;
}
