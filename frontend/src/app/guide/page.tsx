import { Header, Footer } from "@/components/Shell";
import { ScanLine, Fingerprint, ShieldCheck, Network } from "lucide-react";
export default function Guide() {
  return (
    <>
      <Header guide />
      <main className="guide wrap">
        <span className="kicker">
          <span className="rule" /> SYSTEM GUIDE
        </span>
        <h1>Inside the verifier.</h1>
        <p className="lede">
          Follow a document from upload to the evidence behind its verdict.
        </p>
        <section id="method">
          <h2>Verification method</h2>
          {[
            {
              Icon: ScanLine,
              t: "Rectify the page",
              p: "Four ArUco corner markers align the photograph to the issuer’s layout. A missing marker or unreadable QR returns recapture guidance.",
            },
            {
              Icon: ShieldCheck,
              t: "Check the issuer and signature",
              p: "The QR carries the original field values. The verifier checks its Ed25519 signature against the configured issuer registry before inspecting any text.",
            },
            {
              Icon: Fingerprint,
              t: "Compare the physical evidence",
              p: "OCR compares printed text with the signed values. Aligned ink masks reveal added strokes, missing ink and colored edits. Select a field to inspect all three images.",
            },
          ].map(({ Icon, t, p }) => (
            <article key={t}>
              <Icon />
              <div>
                <h3>{t}</h3>
                <p>{p}</p>
              </div>
            </article>
          ))}
        </section>
        <section>
          <h2>Serving a scan</h2>
          <div className="flow">
            <span>Browser</span>
            <span aria-hidden="true">→</span>
            <span>Same-origin gateway</span>
            <span aria-hidden="true">→</span>
            <span>FastAPI worker</span>
          </div>
          <article>
            <Network />
            <div>
              <h3>Small and replicated deployments</h3>
              <p>
                A local installation uses one web process and one verifier. The
                included container configuration adds an ingress proxy, rate
                limiting, and independent web and verifier replicas. Each
                verifier accepts one active scan and reads the same layout and
                public keys.
              </p>
            </div>
          </article>
        </section>
        <section>
          <h2>Upload validation</h2>
          <p>
            The browser checks file size and format signatures before upload.
            The server enforces its own limits and decodes the file. Reports are
            validated before display and held in page memory. Refreshing the
            page clears the current result.
          </p>
        </section>
      </main>
      <Footer />
    </>
  );
}
