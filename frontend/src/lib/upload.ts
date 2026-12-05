export const MAX_FILE_BYTES = 16 * 1024 * 1024;
const media: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  pdf: "application/pdf",
  heic: "image/heic",
  heif: "image/heif",
};
export const accept = Object.keys(media)
  .map((ext) => "." + ext)
  .join(",");
export async function validateFile(file: File): Promise<File> {
  if (!file.size)
    throw new Error("This file is empty. Choose a certificate with content.");
  if (file.size > MAX_FILE_BYTES)
    throw new Error(
      "This file exceeds 16 MiB. Resize the photo or export a smaller PDF.",
    );
  const b = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  const text = String.fromCharCode(...b);
  let mime: string | undefined;
  if (b[0] === 255 && b[1] === 216 && b[2] === 255) mime = "image/jpeg";
  else if (text.startsWith("\x89PNG\r\n\x1a\n")) mime = "image/png";
  else if (text.startsWith("%PDF-")) mime = "application/pdf";
  else if (
    text.slice(4, 8) === "ftyp" &&
    /heic|heix|hevc|hevx|mif1|msf1/.test(text.slice(8))
  )
    mime = "image/heif";
  const ext = media[file.name.split(".").pop()?.toLowerCase() ?? ""];
  const family = (type: string) =>
    type === "image/heic" ? "image/heif" : type;
  if (
    !mime ||
    (ext && family(ext) !== family(mime)) ||
    (file.type &&
      file.type !== "application/octet-stream" &&
      family(file.type) !== family(mime))
  ) {
    throw new Error(
      "The file contents do not match a supported format. Choose a JPEG, PNG, HEIC/HEIF, or PDF.",
    );
  }
  return file.type === mime
    ? file
    : new File([file], file.name, { type: mime });
}
