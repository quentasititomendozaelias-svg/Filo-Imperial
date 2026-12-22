# Implementation Plan: Barbería El Filo Imperial

**Branch**: `main` | **Date**: 2026-12-22 | **Spec**: [`specs/spec.md`](./spec.md)

**Note**: Generated via `/speckit-plan` using `specs/spec.md`, `specs/SPEC-001..005.md`, and `.specify/memory/constitution.md` (synced from `constitucion.md`).

---

## Summary

Public web application for **Barbería El Filo Imperial** (single-chair boutique barbershop in Potosí, Bolivia) enabling free online booking (no credit card, no login), atomic double-booking prevention for 1-hour and 2-consecutive-hour services (*Paquete Imperial*), appointment lookup/reschedule/cancel via `codigo_reserva + cliente_email`, automated **Make (`ON` mode)** webhooks (Google Calendar, Gmail, optional Telegram), a free-tier **Gemini AI chat widget** via Netlify Functions, promo video and institutional jingle without audio autoplay, and the mandatory developer profile section.

---

## Technical Context

- **Language/Version**: JavaScript (ES2022+, JSX), Node.js `20 LTS` (Netlify Functions / build tooling), PostgreSQL (Supabase). *No TypeScript.*
- **Primary Dependencies**: React 18, Vite, Tailwind CSS, `@supabase/supabase-js`, `lucide-react`.
- **Storage**: Supabase PostgreSQL (free tier) with Row Level Security (RLS) enabled and `SECURITY DEFINER` RPCs.
- **Testing**: Manual + E2E verification matrix (`TC-01` to `TC-19` in [`SPEC-005`](./SPEC-005-despliegue-netlify-y-pruebas.md)) plus post-build secret scan on `dist/`.
- **Target Platform**: Public web browsers (responsive `360 px` mobile to `1440 px` desktop), hosted on Netlify (free tier).
- **Project Type**: Single-page web application (SPA) + 1 serverless Netlify Function (`/.netlify/functions/chat`).
- **Performance Goals**: Fast initial paint on mobile; `preload="metadata"` on `promo.mp4` and `preload="none"` on `jingle.mp3`; webhook client timeout `8 000 ms`.
- **Constraints**: Strictly zero-cost tier; no Express/SQLite/payment gateways; no Make calls on casual chat; no audio autoplay; no stack traces or secrets in client bundle; `America/La_Paz` (`UTC-4`) timezone.
- **Scale/Scope**: Single barber chair, Lun–Sáb `09:00–19:00` (10 hourly blocks/day), closed catalog of 3 services (`35 Bs / 1 h`, `30 Bs / 1 h`, `60 Bs / 2 h`), ~250–330 booking events/month within Make's free plan.

---

## Constitution Check

*GATE: Evaluated before Phase 0 research and re-checked after Phase 1 design.*

| Principle / Gate | Status | Evidence |
| :--- | :---: | :--- |
| Closed catalog (`35 Bs / 1 h`, `30 Bs / 1 h`, `60 Bs / 2 h`) | **PASS** | Enforced via `CHECK` constraints in `public.servicios` (`data-model.md`, `SPEC-001`). |
| Single-chair atomic anti double-booking (1 & 2 consecutive blocks) | **PASS** | Enforced via `public.reservas_bloques` `PRIMARY KEY (fecha, hora_inicio)` inside atomic RPCs (`SPEC-002`). |
| Free booking, no card, no complex login (`codigo + email` + RLS) | **PASS** | RLS denies direct `anon` access to `reservas` and `reservas_bloques`; RPCs validate both fields. |
| Tech stack: React + Vite + Tailwind (JS/JSX), no TS/Express/SQLite | **PASS** | Simple flat folder structure; no forbidden technologies. |
| Make in `ON` mode via Webhook; free AI bridge without burning Make ops | **PASS** | Single Make Router scenario + `netlify/functions/chat.js` using server-only `GEMINI_API_KEY`. |
| Palette (`#121417`, `#1C2026`, `#C5A059`, `#F4EFE6`, `#8B2635`, `#1E3A5F`) | **PASS** | Defined as Tailwind tokens in `SPEC-004`. |
| Multimedia (`public/promo.mp4`, `public/jingle.mp3`) without audio autoplay | **PASS** | Copied from root media files; `muted` / user-triggered playback with mutual audio exclusion. |
| Developer profile (Elias Quentasi Tito Mendoza, UPDS Potosí, LinkedIn, local photo) | **PASS** | Specified in `DeveloperProfile.jsx`; note `public/desarrollador.jpg` must be supplied before final deploy. |
| `.env.example` & zero exposed secrets / stack traces | **PASS** | Contracted in `SPEC-001` §7 and verified by `TC-18`. |

---

## Project Structure

### Documentation (this feature)

```text
specs/
├── spec.md                                      # Master index & dependencies
├── SPEC-001-db-y-catalogo.md                    # DB, RLS, catalog, .env.example
├── SPEC-002-reservas-y-gestion.md               # Bookings, double-booking, errors
├── SPEC-003-automatizacion-make-y-agente-ia.md  # Make webhooks & Gemini bridge
├── SPEC-004-frontend-ui-multimedia-y-perfil.md  # UI, wireframes, media, profile
├── SPEC-005-despliegue-netlify-y-pruebas.md     # Netlify deploy & E2E matrix
├── plan.md                                      # This file (/speckit-plan)
├── research.md                                  # Phase 0 decisions
├── data-model.md                                # Phase 1 entities & constraints
├── quickstart.md                                # Phase 1 validation guide
└── contracts/
    ├── rpc-contracts.md                         # Supabase RPC JSON contracts
    └── webhook-and-chat-contracts.md            # Make webhook & /chat contracts
```

### Source Code (repository root — to be created in `/speckit-implement`)

```text
public/
├── promo.mp4                 # Copied from ./gemini_generated_video.mp4
├── jingle.mp3                # Copied from ./el_filo_imperial.mp3
└── desarrollador.jpg         # Formal portrait (to be provided by user)
netlify/
└── functions/
    └── chat.js               # Free Gemini AI bridge (server-only GEMINI_API_KEY)
supabase/
└── schema.sql                # Tables, seed, RLS policies, 5 SECURITY DEFINER RPCs
src/
├── components/
│   ├── Navbar.jsx
│   ├── HeroSection.jsx
│   ├── CatalogSection.jsx
│   ├── BookingSection.jsx
│   ├── ManageSection.jsx
│   ├── AudioPlayer.jsx
│   ├── ChatWidget.jsx
│   ├── DeveloperProfile.jsx
│   ├── Footer.jsx
│   └── StatusAlert.jsx
├── services/
│   ├── supabaseClient.js
│   ├── reservasService.js
│   ├── makeWebhookService.js
│   └── chatService.js
├── utils/
│   ├── scheduleUtils.js
│   └── validators.js
├── App.jsx
├── main.jsx
└── index.css
.env.example
index.html
netlify.toml
package.json
vite.config.js
```

**Structure Decision**: Single flat React + Vite SPA with one Netlify Function (`netlify/functions/chat.js`) and one Supabase schema file (`supabase/schema.sql`), adhering strictly to Constitution §6.1 (no Clean Architecture or unnecessary abstraction layers).

---

## Implementation Phases Overview

1. **Phase A — Foundation & Database (`SPEC-001`):** `.env.example`, `.gitignore`, `supabase/schema.sql` (tables, seed, RLS, RPCs), project scaffold (React + Vite + Tailwind JSX).
2. **Phase B — Core Booking & Management (`SPEC-002`):** `src/utils/*`, `src/services/supabaseClient.js`, `src/services/reservasService.js`.
3. **Phase C — Automation & AI Bridge (`SPEC-003`):** `src/services/makeWebhookService.js`, `netlify/functions/chat.js`, `src/services/chatService.js`.
4. **Phase D — UI, Multimedia & Profile (`SPEC-004`):** Copy root media into `public/`, implement Tailwind theme and all JSX components (`Navbar`, `HeroSection`, `CatalogSection`, `BookingSection`, `ManageSection`, `AudioPlayer`, `ChatWidget`, `DeveloperProfile`, `Footer`, `StatusAlert`).
5. **Phase E — Netlify Config & Verification (`SPEC-005`):** `netlify.toml`, production build, secret scan on `dist/`, execute `TC-01` to `TC-19`.

---

## Complexity Tracking

No constitution violations to justify. Every architectural component maps directly to an explicit mandate or authorized exception in `constitucion.md`.
