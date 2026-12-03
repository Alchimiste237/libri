# Libri — frontend

React 19 + TypeScript + Vite single-page app for the Libri platform.

## Development

```bash
npm install
cp .env.example .env   # VITE_API_URL=http://localhost:8000/api
npm run dev
```

The app expects the Laravel API to be running on `http://localhost:8000` with Sanctum bearer tokens. Authentication state lives under the `libri.token` localStorage key.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Vite dev server with HMR |
| `npm run build` | Type-check (`tsc -b`) and build to `dist/` |
| `npm run preview` | Preview the production build |
| `npm run lint` | Oxlint checks |

## Structure

- `src/pages` — public catalogue, reader, account, author and admin screens.
- `src/components` — layout shells, guards, book covers/cards and the shared UI kit.
- `src/lib` — typed API client, auth context, TanStack Query hooks, formatters and domain types.
- `src/i18n.tsx` — English/French dictionary and locale provider.

Full setup, demo accounts and business rules are documented in the repository root `README.md`.
