# SatyaSeal frontend

A Next.js and TypeScript verification desk for the FastAPI service. The UI uses the team’s `src/types/api.ts` contract. The custom engraved seal adapts the pointer interaction from MotionSites’ [3D Character Studio reference](https://www.motionsites.ai/lesson/cursor-tracking-website-with-motionsites). Canvas draws its radial lettering, guilloché and shield once. CSS transforms respond to pointer movement, and reduced-motion preferences select a static view. Fonts are served locally.

## Run both services

Use Node.js 24, npm and uv with Python 3.11. From the repository’s frontend directory:

```powershell
npm.cmd ci
npm.cmd run demo
```

Open http://127.0.0.1:3000. Choose a sample or upload a document. The launcher uses a dedicated local verifier on port 8108, the test layout, and the matching local demo registry. It creates missing demo assets with the backend’s fixture generator. Stop both processes with Ctrl+C. To change ports, set `PORT` and `SATYASEAL_DEMO_PORT` before launching.

For a team-configured FastAPI instance, start it with its matching issuer registry and layout. Set `VERIFIER_URL` in the frontend process and run `npm.cmd run dev`. In development the sample picker reads `backend/.demo` by default. Set `SAMPLE_DIR` to a directory with matching `genuine.png` and `altered.png`, or point it to an empty directory to disable samples. A production web process displays samples only when `SAMPLE_DIR` points to the two files.

## Frontend behavior

| Component | Responsibility |
| --- | --- |
| Workspace | Manages upload, busy, cancellation, error and result states. File picker, mobile camera, drag-and-drop and samples all use the same validation and scan path. |
| File validation | Rejects an empty or oversized file and mismatches between its header bytes, declared media type and recognized extension. Actual file decoding, single-page PDF checks and trust decisions belong to FastAPI. |
| API route | Relays multipart bytes to a server-configured upstream, bounds upload size, imposes a 45-second deadline and propagates upstream backpressure. It returns no-store responses. |
| Report validation | Zod validates the remote result at runtime, including its verdict, normalized boxes and supported evidence image types. TypeScript uses the shared team types at compile time. |
| Evidence viewer | Draws field boxes as percentages of the rectified document. A keyboard-accessible selector and the boxes select the same field. The view pairs signed values with OCR, expected print, captured ink and red/amber differences. |
| Recovery and accessibility | The busy state prevents duplicate submissions. Cancel aborts the browser request and discards late results. A running native OCR call may finish on its worker. Alerts, progress announcements, visible focus, reduced motion and textual verdicts support different input and viewing needs. |

## Deployment and sizing

**One workstation.** The Next.js server serves the UI and streams `POST /api/v1/verify` to FastAPI over a private address. One verification request occupies one OCR worker. The browser holds the current result in memory. The application does not persist scan history.

**Replicated services.** The provided Compose stack exposes an Nginx gateway on loopback port 3000. The gateway sends ordinary web traffic to the Next.js pool and scan requests directly to the FastAPI pool. That keeps large document bodies out of the web replicas. The API pool uses least-connections balancing and Docker DNS refresh. Every API container receives the same read-only layout and issuer registry. Requests can land on any replica.

```powershell
docker compose -f deploy/compose.yaml up --build -d
docker compose -f deploy/compose.yaml up -d --scale api=3 --scale web=2
docker compose -f deploy/compose.yaml down
```

The counts above illustrate replica selection. Size the deployment with representative scans and the worker memory footprint. Each API process accepts one active scan and returns a retry hint when busy. The gateway limits scan submissions by client address and disables replay of scan POSTs. The UI leaves retry under user control. Place TLS termination before the gateway for external traffic. If another proxy fronts Nginx, configure trusted client-address forwarding for per-client rate limits.

**Larger installations.** The Compose topology runs on one host. For multi-host availability, run the same web and API containers behind redundant ingress on an orchestrator, distribute a versioned public registry and layout to every worker, and scale OCR separately from web traffic. Benchmark p95 latency, busy responses, CPU and peak memory under representative concurrent uploads. Ingress redundancy, autoscaling, centralized metrics, tenant access controls and cross-host failover are deployment work. This repository includes the single-host Compose configuration.

**Evidence handling.** Web and API replicas keep no shared user session. Evidence stays in the response and browser state. FastAPI’s multipart parser can spool uploads to a temporary file during a request. Allow sufficient temporary space, restrict access to it, and apply instance-level retention controls for sensitive deployments.

## Checks

```powershell
npm.cmd test
npm.cmd run build
docker compose -f deploy/compose.yaml config --quiet
```

The System guide page explains the verification method inside the product. Open the genuine and altered samples to exercise the actual FastAPI service and inspect the difference in the CGPA field.
