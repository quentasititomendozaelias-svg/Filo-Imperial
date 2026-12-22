# Supabase RPC Contracts — Barbería El Filo Imperial

**Source Spec:** [`SPEC-002`](../SPEC-002-reservas-y-gestion.md)  
**Transport:** Supabase PostgREST RPC (`POST /rest/v1/rpc/<function_name>`) using public `anon` key.  
**Envelope:**
- Success: `{ "ok": true, "data": { ... } }`
- Error: `{ "ok": false, "error": { "code": "<ERROR_CODE>", "message": "<friendly Spanish message>" } }`

---

## 1. `consultar_disponibilidad(p_fecha, p_servicio_slug)`
- **Auth / PII:** Public read-only; returns **zero PII**.
- **Output `data`:** `{ fecha, zona_horaria: "America/La_Paz", cerrado, servicio_slug, bloques_requeridos, bloques: [{ hora_inicio, hora_fin, estado, disponible }] }`.
- **Block `estado` values:** `disponible`, `ocupado`, `bloque_consecutivo_ocupado`, `fuera_de_rango`, `pasado`.

## 2. `crear_reserva(p_servicio_slug, p_fecha, p_hora_inicio, p_cliente_nombre, p_cliente_email, p_cliente_telefono?, p_notas?)`
- **Atomicity:** Single transaction inserting into `reservas` + 1 or 2 rows in `reservas_bloques`. Captures `unique_violation (23505)` and returns `SLOT_UNAVAILABLE`.
- **Output `data`:** `{ codigo_reserva, estado: "confirmada", ultima_accion: "creada", servicio, fecha, hora_inicio, hora_fin, cliente_nombre, cliente_email, cliente_telefono, notas, pago, direccion, created_at }`.

## 3. `consultar_reserva(p_codigo_reserva, p_cliente_email)`
- **Security:** Normalizes `upper(trim(codigo))` and `lower(trim(email))`. Always returns generic `RESERVATION_NOT_FOUND` on mismatch.
- **Output `data`:** Same reservation object + `puede_modificar` (boolean) + `reprogramaciones_count`.

## 4. `reprogramar_reserva(p_codigo_reserva, p_cliente_email, p_nueva_fecha, p_nueva_hora_inicio, p_nuevo_servicio_slug?)`
- **Atomicity:** Deletes old `reservas_bloques` and inserts new ones in the same transaction. Rollback on conflict preserves original appointment intact.
- **Output `data`:** Updated reservation object with `ultima_accion: "reprogramada"`, incremented `reprogramaciones_count`, and `anterior: { fecha, hora_inicio, hora_fin, servicio_nombre, precio_bs }`.

## 5. `cancelar_reserva(p_codigo_reserva, p_cliente_email, p_motivo?)`
- **Atomicity:** Updates `estado = 'cancelada'`, `ultima_accion = 'cancelada'`, and deletes `reservas_bloques` rows in one transaction.
- **Output `data`:** Cancelled reservation object with `cancelada_at` and `motivo_cancelacion`.

## Error Codes
`INVALID_SERVICE`, `CLOSED_DAY`, `OUT_OF_RANGE_DATE`, `OUT_OF_HOURS`, `IMPERIAL_LAST_SLOT`, `PAST_TIME_SLOT`, `SLOT_UNAVAILABLE`, `SAME_SLOT`, `INVALID_INPUT`, `RESERVATION_NOT_FOUND`, `ALREADY_CANCELLED`, `PAST_RESERVATION`, `NETWORK_ERROR`, `INTERNAL_ERROR`. Full user-facing messages are defined in [`SPEC-002` §5](../SPEC-002-reservas-y-gestion.md).
