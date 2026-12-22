# Webhook (Make) & AI Chat Contracts — Barbería El Filo Imperial

**Source Spec:** [`SPEC-003`](../SPEC-003-automatizacion-make-y-agente-ia.md)

---

## 1. Make Transactional Webhook (`POST <VITE_MAKE_WEBHOOK_URL>`)

- **Trigger policy:** Sent **only after** a successful Supabase RPC (`crear_reserva`, `reprogramar_reserva`, `cancelar_reserva`). Never triggered by casual chat messages.
- **Timeout:** `8 000 ms` from client; failures never roll back the saved Supabase reservation (shows friendly info alert per `SPEC-002` §6).
- **Event types:** `reserva.creada` | `reserva.reprogramada` | `reserva.cancelada`.
- **Payload shape:**
```json
{
  "event_id": "<uuid-v4>",
  "event_type": "reserva.creada",
  "timestamp": "<iso-8601-utc>",
  "source": "barberia-el-filo-imperial-web",
  "negocio": { "nombre": "...", "direccion": "...", "zona_horaria": "America/La_Paz", "nota_pago": "..." },
  "reserva": {
    "codigo_reserva": "EFI-7K4M9Q",
    "estado": "confirmada",
    "servicio_slug": "paquete-imperial",
    "servicio_nombre": "Paquete Imperial",
    "precio_bs": 60,
    "duracion_min": 120,
    "bloques_requeridos": 2,
    "fecha": "2026-12-23",
    "hora_inicio": "15:00",
    "hora_fin": "17:00",
    "inicio_iso": "2026-12-23T15:00:00-04:00",
    "fin_iso": "2026-12-23T17:00:00-04:00",
    "cliente_nombre": "...",
    "cliente_email": "...",
    "cliente_telefono": null,
    "notas": null,
    "reprogramaciones_count": 0,
    "motivo_cancelacion": null
  },
  "anterior": null,
  "links": { "gestionar_cita": "https://<netlify-domain>/?tab=gestionar&codigo=EFI-7K4M9Q" }
}
```
- **Google Calendar correlation key:** Event title always includes `[{{codigo_reserva}}]` so reschedule/cancel routes can locate and update/delete events without calling back into Supabase.

---

## 2. Free AI Chat Bridge (`POST /.netlify/functions/chat`)

- **Request:**
```json
{
  "message": "string (1..600 chars)",
  "history": [{ "role": "user | assistant", "content": "string" }],
  "context": { "selected_servicio_slug": "null | slug", "selected_fecha": "null | YYYY-MM-DD" }
}
```
*(Server trims `history` to the last 10 messages.)*

- **Success Response (`200 OK`):**
```json
{
  "ok": true,
  "reply": "string (Spanish, grounded in closed catalog & real availability)",
  "suggested_action": {
    "type": "none | open_booking | open_manage | show_catalog",
    "servicio_slug": "null | slug",
    "fecha": "null | YYYY-MM-DD",
    "hora_inicio": "null | HH:00",
    "available_slots": []
  },
  "used_availability_check": false,
  "quick_replies": []
}
```

- **Fallback Error Response (controlled JSON, zero stack traces):**
```json
{
  "ok": false,
  "error": {
    "code": "AI_UNAVAILABLE",
    "message": "El asistente está descansando un momento. Puedes reservar directamente desde la sección de Reservas o consultar nuestro catálogo."
  }
}
```
- **Server-only secrets:** `GEMINI_API_KEY` (and optional `GEMINI_MODEL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`). Never exposed with `VITE_` prefix.
