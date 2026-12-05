import { MAX_FILE_BYTES } from "@/lib/upload";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
const fail = (detail: string, status: number) =>
  Response.json({ detail }, { status, headers });
export async function POST(request: Request) {
  const type = request.headers.get("content-type") ?? "";
  if (!/^multipart\/form-data\s*;/i.test(type))
    return fail("Send a multipart upload.", 415);
  const limit = MAX_FILE_BYTES + 65536;
  const length = request.headers.get("content-length");
  if (length && (!/^\d+$/.test(length) || Number(length) > limit))
    return fail("Upload exceeds 16 MiB.", 413);
  if (!request.body) return fail("Choose a certificate to upload.", 400);
  const deadline = AbortSignal.timeout(45000);
  let size = 0;
  const body = request.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        size += chunk.byteLength;
        if (size > limit) throw new Error("Upload limit reached");
        controller.enqueue(chunk);
      },
    }),
  );
  try {
    const upstream = await fetch(
      new URL(
        "/api/v1/verify",
        process.env.VERIFIER_URL || "http://127.0.0.1:8000",
      ),
      {
        method: "POST",
        headers: { "Content-Type": type },
        body,
        duplex: "half",
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.any([request.signal, deadline]),
      } as RequestInit & { duplex: "half" },
    );
    const reply = new Headers(headers);
    reply.set(
      "Content-Type",
      upstream.headers.get("content-type") || "application/json",
    );
    const retry = upstream.headers.get("retry-after");
    if (retry) reply.set("Retry-After", retry);
    return new Response(upstream.body, {
      status: upstream.status,
      headers: reply,
    });
  } catch {
    if (size > limit) return fail("Upload exceeds 16 MiB.", 413);
    return fail(
      deadline.aborted
        ? "The verifier timed out. Please retry."
        : "The verifier is unavailable. Check that FastAPI is running.",
      deadline.aborted ? 504 : 502,
    );
  }
}
