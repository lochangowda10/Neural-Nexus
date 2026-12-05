import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const frontend = fileURLToPath(new URL("../", import.meta.url));
const backend = path.resolve(frontend, "../backend");
const fixtures = path.join(backend, ".demo");
const python = path.join(
  backend,
  ".venv",
  process.platform === "win32" ? "Scripts/python.exe" : "bin/python",
);
const apiPort = Number(process.env.SATYASEAL_DEMO_PORT || 8108);
const webPort = Number(process.env.PORT || 3000);
const env = {
  ...process.env,
  SATYASEAL_LAYOUT: path.join(backend, "tests/layout_spec.json"),
  SATYASEAL_REGISTRY: path.join(fixtures, "registry.json"),
  SAMPLE_DIR: fixtures,
  VERIFIER_URL: "http://127.0.0.1:" + apiPort,
  NEXT_TELEMETRY_DISABLED: "1",
};
function run(cmd, args) {
  const r = spawnSync(cmd, args, { cwd: backend, env, stdio: "inherit" });
  if (r.error) throw r.error;
  if (r.status !== 0) process.exit(r.status || 1);
}
for (const port of [webPort, apiPort]) {
  await new Promise((resolve, reject) => {
    const test = net.createServer();
    test.once("error", () =>
      reject(
        new Error(
          "Port " +
            port +
            " is busy. Set PORT or SATYASEAL_DEMO_PORT to a free port.",
        ),
      ),
    );
    test.listen(port, "127.0.0.1", () => test.close(resolve));
  });
}
if (webPort === apiPort) throw new Error("Choose separate web and API ports.");
if (!existsSync(python)) run("uv", ["sync", "--locked", "--python", "3.11"]);
if (
  !["registry.json", "genuine.png", "altered.png"].every((n) =>
    existsSync(path.join(fixtures, n)),
  )
)
  run(python, ["-m", "tests.make_demo"]);
const children = [];
let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (!child.pid || child.exitCode !== null) continue;
    if (process.platform === "win32")
      spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
        stdio: "ignore",
        windowsHide: true,
      });
    else {
      try {
        process.kill(-child.pid, "SIGTERM");
      } catch {}
    }
  }
  process.exitCode = code;
}
function start(command, args, cwd) {
  const child = spawn(command, args, {
    env,
    cwd,
    stdio: "inherit",
    windowsHide: true,
    detached: process.platform !== "win32",
  });
  children.push(child);
  child.on("error", (err) => {
    console.error(err.message);
    stop(1);
  });
  child.on("exit", (code) => stop(code ?? 0));
}
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
start(
  python,
  [
    "-m",
    "uvicorn",
    "app.main:app",
    "--host",
    "127.0.0.1",
    "--port",
    String(apiPort),
  ],
  backend,
);
start(
  process.execPath,
  [
    path.join(frontend, "node_modules/next/dist/bin/next"),
    "dev",
    "--webpack",
    "-H",
    "127.0.0.1",
    "-p",
    String(webPort),
  ],
  frontend,
);
