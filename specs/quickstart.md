# Quickstart & Validation Guide — Barbería El Filo Imperial

**Related Artifacts:** [`plan.md`](./plan.md), [`data-model.md`](./data-model.md), [`contracts/`](./contracts/), [`SPEC-005`](./SPEC-005-despliegue-netlify-y-pruebas.md)

---

## Prerequisites
- Node.js `20 LTS` and `npm`.
- Free **Supabase** project (PostgreSQL + RLS).
- Free **Make** account with a scenario in **`ON`** mode connected to Google Calendar, Gmail (and optionally Telegram).
- Free **Google AI Studio** API key (`GEMINI_API_KEY`) for Netlify Functions.
- Free **Netlify** account linked to the repository.
- Local media copied into `public/` during implementation (`promo.mp4`, `jingle.mp3`, and user-supplied `desarrollador.jpg`).

## Local Setup (after `/speckit-implement`)
1. Copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_MAKE_WEBHOOK_URL`, and `GEMINI_API_KEY` (for local Netlify Functions testing only; never commit `.env`).
2. Run `supabase/schema.sql` in the Supabase SQL Editor to create tables, closed catalog seed, RLS policies, and the 5 RPC functions defined in [`contracts/rpc-contracts.md`](./contracts/rpc-contracts.md).
3. Install dependencies and start dev server:
   - `npm install`
   - `npm run dev` (UI only) or `netlify dev` (UI + `/.netlify/functions/chat`).
4. Build and verify no secrets leaked into `dist/`:
   - `npm run build`
   - Search `dist/` for `GEMINI_API_KEY`, `AIza`, and `service_role` → must return **0 matches**.

## End-to-End Validation Scenarios
Run the full matrix **`TC-01` through `TC-19`** defined in [`SPEC-005` §3](./SPEC-005-despliegue-netlify-y-pruebas.md), paying special attention to:
1. **Closed catalog & hours (`TC-01`, `TC-02`, `TC-07`):** 3 services only (`35 / 30 / 60 Bs`), Sundays closed, *Paquete Imperial* blocked at `18:00`.
2. **Atomic anti double-booking (`TC-04`, `TC-05`, `TC-06`):** Single-chair lock prevents concurrent overlap and blocks `10:00` for *Paquete Imperial* if `11:00` is occupied.
3. **RLS & zero-login management (`TC-08`–`TC-11`):** Direct `anon` `GET /rest/v1/reservas` returns zero rows; reschedule/cancel requires exact `codigo_reserva + cliente_email`.
4. **Make `ON` & AI quota hygiene (`TC-12`–`TC-15`):** Bookings fire Calendar + Gmail automatically without *"Run once"*; casual chat triggers **0 Make ops** and reads real availability.
5. **Media & developer profile (`TC-16`, `TC-17`):** No audio autoplay on `/promo.mp4` or `/jingle.mp3`; `/desarrollador.jpg` and LinkedIn link load cleanly.
