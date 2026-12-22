# Research & Technical Decisions — Barbería El Filo Imperial

**Feature / Spec:** [`specs/spec.md`](./spec.md)  
**Date:** 2026-12-22  
**Status:** Complete (all `NEEDS CLARIFICATION` resolved or explicitly marked as user-confirmable defaults)

---

## Decision 1: Atomic Double-Booking Prevention in Supabase PostgreSQL

- **Decision:** Use a dedicated junction table `public.reservas_bloques` with composite primary key `PRIMARY KEY (fecha, hora_inicio)` managed exclusively inside `SECURITY DEFINER` RPC functions.
- **Rationale:** Standard PostgreSQL primary key uniqueness guarantees zero overlapping bookings on a single barber chair under concurrent requests, supports 1-block (`60 min`) and 2-consecutive-block (`120 min`, *Paquete Imperial*) atomically in a single transaction, and requires no extra extensions (like `btree_gist`).
- **Alternatives considered:**
  - `EXCLUDE USING gist` range constraints (requires enabling `btree_gist` and handling range edge cases).
  - Client-side availability checks only (vulnerable to race conditions and violates Constitution §2.3).

## Decision 2: Zero-Login Appointment Management with RLS

- **Decision:** Deny all direct `anon`/`authenticated` table access on `public.reservas` and `public.reservas_bloques` via RLS. Expose 5 narrow `SECURITY DEFINER` RPCs (`consultar_disponibilidad`, `crear_reserva`, `consultar_reserva`, `reprogramar_reserva`, `cancelar_reserva`). Require exact match of normalized `codigo_reserva + cliente_email` for read/reschedule/cancel.
- **Rationale:** Protects PII from public listing while fulfilling the zero-registration UX requirement in Constitution §1 and §3. Generic `RESERVATION_NOT_FOUND` prevents enumeration.
- **Alternatives considered:**
  - Supabase Auth user accounts / passwords (explicitly prohibited by Constitution §1).
  - Public `SELECT` on `reservas` filtered in JS (severe PII leak, violates RLS rule).

## Decision 3: Make Automation (`ON` Mode) + Free Gemini AI Bridge

- **Decision:** Reserve a single Make scenario in **ON** mode triggered by Webhook with a Router for `reserva.creada`, `reserva.reprogramada`, and `reserva.cancelada` (syncing Google Calendar via `[codigo_reserva]` in event title, sending Gmail, optional Telegram). Route all conversational AI chat messages to `POST /.netlify/functions/chat` backed by Google Gemini's free API (`GEMINI_API_KEY` server-only).
- **Rationale:** Preserves Make's free-tier operations strictly for transactional booking events (0 Make ops on casual chat greetings). Supports real availability checks via read-only RPC `consultar_disponibilidad` from the serverless function.
- **Alternatives considered:**
  - Triggering Make on every chat message (explicitly prohibited by Constitution §4.2).
  - Calling Gemini directly from the browser with `VITE_GEMINI_API_KEY` (leaks API key, explicitly prohibited by Constitution §6.1).

## Decision 4: Frontend Stack & Media Serving

- **Decision:** React + Vite + Tailwind CSS in plain JavaScript/JSX (functional components + Hooks, no TypeScript, no Clean Architecture). Copy existing root media files into `public/promo.mp4` (`gemini_generated_video.mp4`, ~5.53 MB, 10 s, vertical `9:16`) and `public/jingle.mp3` (`el_filo_imperial.mp3`, ~1.39 MB, 60 s, 192 kbps), keeping originals as backup.
- **Rationale:** Matches Constitution §3, §5.2, and §6.1. Serving large media from `public/` avoids bundling into JS and supports HTTP range requests on Netlify. Both players enforce no autoplay with audio.
- **Alternatives considered:**
  - Importing MP4/MP3 from `src/assets/` (bloats Vite bundle checks).
  - TypeScript / Redux / Node Express backend (explicitly prohibited).

## Decision 5: Deployment & Pending User Confirmations

- **Decision:** Deploy static `dist/` + `netlify/functions/` on Netlify free tier with SPA redirect rules.
- **Open operational defaults carried forward from `specs/spec.md` §2 (non-blocking, confirmable before final deploy):**
  - `H-1`: Keep `constitucion.md` in repo root (synced to `.specify/memory/constitution.md`).
  - `H-3`: User must supply `public/desarrollador.jpg` before final production sign-off (UI shows monogram `EQ` fallback during early dev).
  - `H-4`: Existing `gemini_generated_video.mp4` has minor AI-generated phone mockup text at ~`00:05`; replaceable anytime by overwriting `public/promo.mp4`.
  - `H-5`: Keep `VITE_MAKE_WEBHOOK_URL` per Constitution §6.1 unless user requests an optional Netlify proxy.
