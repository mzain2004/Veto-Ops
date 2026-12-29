# Veto Ops dashboard

Where a person approves or refuses what an AI agent wants to change. React and TypeScript, built with Vite.

```bash
npm ci
npm run dev      # http://localhost:5173/app/
npm test
npm run build    # the proxy then serves it at /app/
```

In development, requests go to the proxy at `http://localhost:9000`. Set `VETO_OPS_URL` to use another one.

You sign in with an operator's API key. It is kept in the browser tab and forgotten when the tab closes, and it is never part of the build.

- `src/api.ts` is the only file that talks to the proxy.
- `src/requests.ts` turns requests into words. It also makes hidden characters visible, so that a request can't look different from what it does.
- `src/pages/` has one file for each page.
