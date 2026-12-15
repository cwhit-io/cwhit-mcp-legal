# cwhit-mcp-legal

Homepage and privacy policy for the personal Workspace MCP Google app, served
from `workspace-mcp.cwhit.io` by a Cloudflare Worker.

## Layout

- `public/` — the static pages (`index.html`, `privacy.html`, `style.css`).
- `build.mjs` — zero-dependency build script. Inlines `public/` into a single
  self-contained ES module Worker at `dist/worker.js`.
- `test.mjs` — runs the build, then checks routes, methods, content types,
  caching and security headers against the Worker's `fetch` handler.
- `wrangler.jsonc` — Worker name, entry point and custom domain route.

## Build and test

Requires Node 18 or newer. There are no dependencies to install.

```sh
npm run build   # writes dist/worker.js
npm test        # builds, then runs test.mjs
```

`dist/` is git-ignored and is not committed.

## Deployment

Deployment is manual. Upload `dist/worker.js` as a module Worker named
`workspace-mcp-site` on the owner's Cloudflare account, and make sure the
`workspace-mcp.cwhit.io` custom domain points at it. The repo contains no
Cloudflare credentials or secrets, and none should be added.
