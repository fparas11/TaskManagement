# Architecture diagrams

Assets for the thesis report and presentation, aligned with `architecture.md`, `data_model.md`, and `requirements.md`.

## Files

| File | Use |
| --- | --- |
| `system.svg` | **Primary asset** — embed in Word/LaTeX/PowerPoint; scales cleanly for print |
| `system.png` | Raster export when SVG is not supported |
| `system-architecture.mmd` | Editable Mermaid source — paste into [Mermaid Live Editor](https://mermaid.live) to tweak layout or export PNG/PDF |

## How to use in the thesis

- **Word / Google Docs:** Insert → Picture → `system.svg` (or `system.png`)
- **LaTeX:** `\includegraphics[width=\textwidth]{diagrams/system.svg}`
- **PowerPoint:** Insert picture; SVG keeps sharp edges on projectors
- **PDF export:** Prefer SVG or export from Mermaid at 2× resolution for PNG

## Caption suggestion (English)

> Figure X. Layered client-server architecture of the task management prototype. Multiple web clients communicate with the backend over HTTPS (REST, JWT) and WebSocket (Socket.IO). The backend enforces authentication, role-based authorization, validation, optimistic concurrency control, and change logging before persisting state in PostgreSQL and broadcasting accepted updates to subscribed clients.

## Caption suggestion (Polish, if needed)

> Rys. X. Warstwowa architektura klient–serwer prototypu systemu zarządzania zadaniami. Klienci webowi komunikują się z serwerem przez HTTPS (REST, JWT) oraz WebSocket (Socket.IO). Serwer wymusza uwierzytelnianie, autoryzację opartą o role, walidację, kontrolę współbieżności oraz rejestrowanie zmian przed zapisem w PostgreSQL i rozsyłaniem zaakceptowanych aktualizacji do subskrybentów listy.
