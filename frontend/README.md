# Frontend

Vanilla JavaScript + Vite. Calls the REST API and applies Socket.IO events; the server is authoritative.

## Screens

- Login / register
- Lists dashboard (create, rename, delete)
- List detail (tasks, connection indicator)
- Members panel (owner: share list, manage collaborators)

## Code map

| Path | Role |
| --- | --- |
| `src/app/bootstrapApp.js` | App shell, navigation, reconnect refresh |
| `src/auth/sessionStore.js` | JWT in memory / localStorage |
| `src/api/httpClient.js` | REST + 401 → logout |
| `src/realtime/syncClient.js` | Socket.IO |
| `src/features/` | List, task, member stores |
| `src/ui/` | Screen renderers |

## Run

```bash
npm install
npm run start
```

`http://localhost:5173` — backend expected at `http://localhost:4000` (see root `README.md`).
