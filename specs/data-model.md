# Data Model — Barbería El Filo Imperial

**Source Specs:** [`SPEC-001`](./SPEC-001-db-y-catalogo.md), [`SPEC-002`](./SPEC-002-reservas-y-gestion.md)  
**Database Engine:** Supabase PostgreSQL (free tier, RLS enabled)  
**Timezone:** `America/La_Paz` (`UTC-4`)

---

## Entity Relationship Diagram

```mermaid
erDiagram
    SERVICIOS ||--o{ RESERVAS : "defines catalog snapshot"
    RESERVAS ||--o{ RESERVAS_BLOQUES : "locks 1 or 2 hourly blocks"

    SERVICIOS {
        bigserial id PK
        text slug UK
        text nombre
        text descripcion
        integer precio_bs
        integer duracion_min
        integer bloques_requeridos
        integer orden
        boolean activo
        timestamptz created_at
    }

    RESERVAS {
        uuid id PK
        text codigo_reserva UK
        bigint servicio_id FK
        text servicio_slug
        text servicio_nombre
        integer precio_bs
        integer bloques_requeridos
        date fecha
        time hora_inicio
        time hora_fin
        text cliente_nombre
        text cliente_email
        text cliente_telefono
        text notas
        text metodo_pago_local
        text estado
        text ultima_accion
        integer reprogramaciones_count
        text motivo_cancelacion
        timestamptz cancelada_at
        timestamptz created_at
        timestamptz updated_at
    }

    RESERVAS_BLOQUES {
        date fecha PK
        time hora_inicio PK
        uuid reserva_id FK
    }
```

---

## Entities & Field Constraints

### 1. `public.servicios` (Closed Catalog — 3 immutable rows)
- `slug`: `TEXT UNIQUE NOT NULL`, `CHECK (slug IN ('corte-cabello', 'arreglo-barba', 'paquete-imperial'))`.
- `precio_bs`: `INTEGER NOT NULL`, `CHECK (precio_bs > 0)` → `35`, `30`, `60`.
- `duracion_min`: `INTEGER NOT NULL`, `CHECK (duracion_min IN (60, 120))`.
- `bloques_requeridos`: `INTEGER NOT NULL`, `CHECK (bloques_requeridos IN (1, 2))`.
- Consistency rule: `(duracion_min = 60 AND bloques_requeridos = 1) OR (duracion_min = 120 AND bloques_requeridos = 2)`.
- **RLS:** `SELECT` allowed only where `activo = true`. No `INSERT/UPDATE/DELETE` for `anon`/`authenticated`.

### 2. `public.reservas` (Customer Appointments)
- `codigo_reserva`: `TEXT UNIQUE NOT NULL`, pattern `^EFI-[A-HJ-NP-Z2-9]{6}$` (generated server-side).
- `cliente_nombre`: `TEXT NOT NULL`, trimmed length `2..100`.
- `cliente_email`: `TEXT NOT NULL`, stored normalized as `lower(trim(...))`, max `120` chars.
- `cliente_telefono`: `TEXT NULL`, optional (`7..20` chars matching digits/`+`/space/`-`).
- `notas`: `TEXT NULL`, max `300` chars.
- `fecha`: `DATE NOT NULL`, Monday–Saturday only (`ISODOW != 7`), `today <= fecha <= today + 60 days` (`America/La_Paz`).
- `hora_inicio`: `TIME NOT NULL`, on the hour (`:00`), `09:00..18:00` (1 block) or `09:00..17:00` (2 blocks).
- `estado`: `TEXT NOT NULL DEFAULT 'confirmada'`, `CHECK (estado IN ('confirmada', 'cancelada'))`.
- `ultima_accion`: `TEXT NOT NULL DEFAULT 'creada'`, `CHECK (ultima_accion IN ('creada', 'reprogramada', 'cancelada'))`.
- `metodo_pago_local`: `TEXT NOT NULL DEFAULT 'en_local'`, `CHECK (metodo_pago_local IN ('en_local', 'efectivo', 'qr'))`.
- `motivo_cancelacion`: `TEXT NULL`, max `250` chars.
- **RLS:** Enabled with **zero direct policies** for `anon`/`authenticated` (`REVOKE ALL`). Access exclusively through `SECURITY DEFINER` RPCs.

### 3. `public.reservas_bloques` (Atomic Single-Chair Lock Table)
- `PRIMARY KEY (fecha, hora_inicio)` — physically prevents double-booking across concurrent transactions.
- `reserva_id`: `UUID NOT NULL REFERENCES public.reservas(id) ON DELETE CASCADE`.
- **Lifecycle:**
  - `crear_reserva`: inserts 1 row (1 h service) or 2 consecutive rows (2 h *Paquete Imperial*).
  - `reprogramar_reserva`: deletes old rows and inserts new rows inside **one transaction** (rollback on `23505` preserves original booking).
  - `cancelar_reserva`: deletes rows in the same transaction, freeing the chair immediately while retaining audit row in `reservas`.
- **RLS:** Enabled with **zero direct policies** for `anon`/`authenticated`.

---

## State Transitions

- `[*] → confirmada` (`crear_reserva`)
- `confirmada → confirmada` (`reprogramar_reserva`, only if `fecha/hora_inicio` is in the future)
- `confirmada → cancelada` (`cancelar_reserva`, only if `fecha/hora_inicio` is in the future)
- `cancelada → [*]` (terminal; cannot be reactivated or rescheduled)
