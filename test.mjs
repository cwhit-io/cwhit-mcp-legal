// Builds dist/worker.js, then exercises its fetch handler directly.
// Run with: npm test   (no test framework; uses node:assert)

import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
execFileSync(process.execPath, [join(root, "build.mjs")], { stdio: "inherit" });

const { default: worker } = await import(
  pathToFileURL(join(root, "dist", "worker.js")).href
);
const indexHtml = await readFile(join(root, "public", "index.html"), "utf8");
const privacyHtml = await readFile(join(root, "public", "privacy.html"), "utf8");
const styleCss = await readFile(join(root, "public", "style.css"), "utf8");

const BASE = "https://workspace-mcp.cwhit.io";
const SECURITY = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "x-frame-options": "DENY",
  "content-security-policy":
    "default-src 'none'; style-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "strict-transport-security": "max-age=31536000",
};

const send = (path, method = "GET") =>
  worker.fetch(new Request(BASE + path, { method }));

function assertSecurityHeaders(res, label) {
  for (const [name, value] of Object.entries(SECURITY)) {
    assert.equal(res.headers.get(name), value, `${label}: header ${name}`);
  }
}

let failures = 0;
async function test(name, fn) {
  try {
    await fn();
    console.log(`ok    ${name}`);
  } catch (err) {
    failures++;
    console.log(`FAIL  ${name}\n      ${err.message}`);
  }
}

await test("GET / serves index.html", async () => {
  const res = await send("/");
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "text/html; charset=utf-8");
  assert.equal(res.headers.get("cache-control"), "public, max-age=300");
  assert.equal(await res.text(), indexHtml);
  assertSecurityHeaders(res, "GET /");
});

for (const path of ["/privacy", "/privacy/", "/privacy.html"]) {
  await test(`GET ${path} serves privacy.html`, async () => {
    const res = await send(path);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-type"), "text/html; charset=utf-8");
    assert.equal(res.headers.get("cache-control"), "public, max-age=300");
    assert.equal(await res.text(), privacyHtml);
    assertSecurityHeaders(res, `GET ${path}`);
  });
}

await test("GET /style.css serves style.css", async () => {
  const res = await send("/style.css");
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "text/css; charset=utf-8");
  assert.equal(res.headers.get("cache-control"), "public, max-age=3600");
  assert.equal(await res.text(), styleCss);
  assertSecurityHeaders(res, "GET /style.css");
});

await test("GET /healthz returns ok", async () => {
  const res = await send("/healthz");
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type"), /^text\/plain/);
  assert.equal(await res.text(), "ok");
  assertSecurityHeaders(res, "GET /healthz");
});

await test("GET /robots.txt allows all", async () => {
  const res = await send("/robots.txt");
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type"), /^text\/plain/);
  assert.equal(await res.text(), "User-agent: *\nAllow: /\n");
  assertSecurityHeaders(res, "GET /robots.txt");
});

await test("GET /nope returns 404 Not found", async () => {
  const res = await send("/nope");
  assert.equal(res.status, 404);
  assert.match(res.headers.get("content-type"), /^text\/plain/);
  assert.equal(await res.text(), "Not found");
  assertSecurityHeaders(res, "GET /nope");
});

await test("POST / returns 405 with Allow header", async () => {
  const res = await send("/", "POST");
  assert.equal(res.status, 405);
  assert.equal(res.headers.get("allow"), "GET, HEAD");
  assertSecurityHeaders(res, "POST /");
});

await test("PUT /style.css returns 405 with Allow header", async () => {
  const res = await send("/style.css", "PUT");
  assert.equal(res.status, 405);
  assert.equal(res.headers.get("allow"), "GET, HEAD");
  assertSecurityHeaders(res, "PUT /style.css");
});

await test("HEAD / returns headers with no body", async () => {
  const res = await send("/", "HEAD");
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "text/html; charset=utf-8");
  assert.equal(res.headers.get("cache-control"), "public, max-age=300");
  assert.equal(await res.text(), "");
  assertSecurityHeaders(res, "HEAD /");
});

if (failures > 0) {
  console.log(`\n${failures} test(s) failed`);
  process.exitCode = 1;
} else {
  console.log("\nall tests passed");
}
