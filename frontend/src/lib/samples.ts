import path from "node:path";
import { access } from "node:fs/promises";
export const sampleNames = ["genuine", "altered"] as const;
export function sampleDirectory() {
  return (
    process.env.SAMPLE_DIR ||
    (process.env.NODE_ENV === "development"
      ? path.resolve("../backend/.demo")
      : "")
  );
}
export async function samplesAvailable() {
  const dir = sampleDirectory();
  if (!dir) return false;
  try {
    await Promise.all(
      sampleNames.map((name) => access(path.join(dir, name + ".png"))),
    );
    return true;
  } catch {
    return false;
  }
}
