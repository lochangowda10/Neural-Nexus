import test from "node:test";
import assert from "node:assert/strict";
import { MAX_FILE_BYTES, validateFile } from "../src/lib/upload.ts";
import { reportSchema } from "../src/lib/contract.ts";

const png = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);
test("camera files with an empty MIME type are labeled from their bytes", async () => {
  const file = await validateFile(new File([png], "camera.png"));
  assert.equal(file.type, "image/png");
});
test("empty files, misleading types, and oversized inputs are rejected", async () => {
  await assert.rejects(validateFile(new File([], "empty.png")), /empty/);
  await assert.rejects(
    validateFile(new File([png], "wrong.pdf", { type: "application/pdf" })),
    /format/,
  );
  await assert.rejects(
    validateFile(new File([new Uint8Array(MAX_FILE_BYTES + 1)], "big.png")),
    /16 MiB/,
  );
});
test("HEIC files are mapped to a supported media type", async () => {
  const file = await validateFile(
    new File(["\0\0\0\u001cftypheic"], "camera.heic", { type: "image/heic" }),
  );
  assert.equal(file.type, "image/heif");
});
test("a partial success response cannot become an on-screen verdict", () => {
  assert.equal(reportSchema.safeParse({ verdict: "VERIFIED" }).success, false);
});
