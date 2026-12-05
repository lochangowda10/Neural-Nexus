import { readFile } from "node:fs/promises";
import path from "node:path";
import { sampleDirectory } from "@/lib/samples";
export const dynamic = "force-dynamic";
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ sample: string }> },
) {
  const { sample } = await params;
  if (!["genuine", "altered"].includes(sample))
    return new Response(null, { status: 404 });
  const folder = sampleDirectory();
  if (folder) {
    try {
      const buf = await readFile(path.join(folder, sample + ".png"));
      return new Response(new Uint8Array(buf), {
        headers: { "Content-Type": "image/png", "Cache-Control": "no-store" },
      });
    } catch {
      /* Sample fixtures may be disabled or have yet to be generated. */
    }
  }
  return Response.json(
    {
      detail:
        "Sample files are unavailable. Generate the local demo or upload a document.",
    },
    { status: 404 },
  );
}
