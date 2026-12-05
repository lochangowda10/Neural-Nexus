import verifiedMock from "@/mocks/verified.json";
import alteredMock from "@/mocks/altered.json";
import untrustedMock from "@/mocks/untrusted.json";
import unreadableMock from "@/mocks/unreadable.json";
import type { DemoScenarioId, Verdict, VerifyResponse } from "@/types/api";
import { parseVerifyResponse } from "@/types/api";

export interface DemoSampleConfig {
  id: DemoScenarioId;
  label: string;
  shortDesc: string;
  expectedVerdict: Verdict;
  filename: string;
  /**
   * Optional static path under `public/samples/*` for real sample files.
   * When `NEXT_PUBLIC_USE_MOCK !== "true"` and `realFileUrl` is set, the frontend
   * fetches that file and posts it to `/api/v1/verify`.
   */
  realFileUrl?: string;
  previewSrc: string;
}

const UNREADABLE_PREVIEW_SVG = `data:image/svg+xml;base64,${
  typeof window === "undefined"
    ? Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 620 877" width="620" height="877"><rect width="620" height="877" fill="#181C21"/><g transform="translate(310,438) rotate(-7) translate(-270,-380)" opacity="0.72"><rect width="540" height="760" fill="#DDD4C0"/><rect x="28" y="28" width="44" height="44" fill="#111"/><rect x="468" y="28" width="44" height="44" fill="#111"/><rect x="28" y="688" width="44" height="44" fill="#111"/><text x="270" y="120" text-anchor="middle" font-family="Georgia,serif" font-size="18" fill="#333">B.M.S. COLLEGE OF ENGINEERING</text><rect x="80" y="240" width="380" height="24" fill="#888" opacity="0.45"/><rect x="80" y="290" width="280" height="24" fill="#888" opacity="0.45"/><rect x="80" y="340" width="340" height="24" fill="#888" opacity="0.45"/><path d="M440 650 L560 770" stroke="#FF4D4F" stroke-width="4" stroke-dasharray="8 6"/></g><text x="310" y="832" text-anchor="middle" font-family="monospace" font-size="14" fill="#8B97A6">CLIPPED CORNER + MOTION BLUR</text></svg>`
      ).toString("base64")
    : btoa(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 620 877" width="620" height="877"><rect width="620" height="877" fill="#181C21"/><g transform="translate(310,438) rotate(-7) translate(-270,-380)" opacity="0.72"><rect width="540" height="760" fill="#DDD4C0"/><rect x="28" y="28" width="44" height="44" fill="#111"/><rect x="468" y="28" width="44" height="44" fill="#111"/><rect x="28" y="688" width="44" height="44" fill="#111"/><text x="270" y="120" text-anchor="middle" font-family="Georgia,serif" font-size="18" fill="#333">B.M.S. COLLEGE OF ENGINEERING</text><rect x="80" y="240" width="380" height="24" fill="#888" opacity="0.45"/><rect x="80" y="290" width="280" height="24" fill="#888" opacity="0.45"/><rect x="80" y="340" width="340" height="24" fill="#888" opacity="0.45"/></g><text x="310" y="832" text-anchor="middle" font-family="monospace" font-size="14" fill="#8B97A6">CLIPPED CORNER + MOTION BLUR</text></svg>`
      )
}`;

export const DEMO_SAMPLES: DemoSampleConfig[] = [
  {
    id: "verified",
    label: "Genuine",
    shortDesc: "Signed BMSCE certificate, clean ink",
    expectedVerdict: "VERIFIED",
    filename: "bmsce_genuine_BMS26-041.jpg",
    // realFileUrl: "/samples/genuine.jpg",
    previewSrc: verifiedMock.geometry.warped_image_b64,
  },
  {
    id: "altered",
    label: "Altered CGPA",
    shortDesc: "Valid QR, 8.14 overwritten to 9.14",
    expectedVerdict: "ALTERED",
    filename: "bmsce_altered_cgpa_BMS26-041.jpg",
    // realFileUrl: "/samples/altered_cgpa.jpg",
    previewSrc: alteredMock.geometry.warped_image_b64,
  },
  {
    id: "untrusted",
    label: "Rogue Issuer",
    shortDesc: "Unregistered signing key SS1",
    expectedVerdict: "UNTRUSTED",
    filename: "rogue_issuer_sample.jpg",
    // realFileUrl: "/samples/rogue_issuer.jpg",
    previewSrc: untrustedMock.geometry.warped_image_b64,
  },
  {
    id: "unreadable",
    label: "Bad Photo",
    shortDesc: "Missing ArUco #3 & motion blur",
    expectedVerdict: "UNREADABLE",
    filename: "blurry_clipped_capture.jpg",
    // realFileUrl: "/samples/bad_photo.jpg",
    previewSrc: UNREADABLE_PREVIEW_SVG,
  },
];

export function getMockResponse(scenario: DemoScenarioId): VerifyResponse {
  switch (scenario) {
    case "verified":
      return parseVerifyResponse(verifiedMock);
    case "altered":
      return parseVerifyResponse(alteredMock);
    case "untrusted":
      return parseVerifyResponse(untrustedMock);
    case "unreadable":
      return parseVerifyResponse(unreadableMock);
  }
}

export function inferScenarioFromFilename(name: string): DemoScenarioId {
  const lower = name.toLowerCase();
  if (lower.includes("alter") || lower.includes("tamper") || lower.includes("cgpa")) {
    return "altered";
  }
  if (lower.includes("rogue") || lower.includes("untrust") || lower.includes("fake")) {
    return "untrusted";
  }
  if (lower.includes("blur") || lower.includes("bad") || lower.includes("unread")) {
    return "unreadable";
  }
  return "verified";
}
