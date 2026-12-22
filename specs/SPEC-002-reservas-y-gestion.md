# SPEC-002 — Flujo de Reservas, Prevención de Double-Booking, Gestión y Errores

**Versión:** 1.0.0  
**Estado:** Borrador para aprobación  
**Depende de:** [`constitucion.md`](../constitucion.md) (§1, §2, §6.2), [`SPEC-001`](./SPEC-001-db-y-catalogo.md)  
**Consumida por:** `SPEC-003`, `SPEC-004`, `SPEC-005`  

---

## 1. Objetivo y Alcance

Definir el comportamiento transaccional completo de:
1. Consulta pública de **disponibilidad real** por fecha y servicio (sin exponer PII).
2. Creación de **reserva gratuita** (sin tarjeta, sin pago anticipado, sin cuenta de usuario).
3. Prevención estricta de **colisiones (double-booking)** en sillón único, incluyendo **2 bloques consecutivos** para el **Paquete Imperial**.
4. **Consulta, reprogramación y cancelación** validadas únicamente con **código de reserva + correo electrónico**.
5. **Manejo de errores amigables** en interfaz y RPC (prohibidos stack traces y mensajes crudos de PostgreSQL).

---

## 2. Máquina de Estados de una Reserva

```mermaid
stateDiagram-v2
    [*] --> confirmada: crear_reserva (inserta 1 o 2 bloques)
    confirmada --> confirmada: reprogramar_reserva (reemplaza bloques atómicamente)
    confirmada --> cancelada: cancelar_reserva (elimina bloques, libera sillón)
    cancelada --> [*]
```

- Una cita `cancelada` **no** puede reactivarse ni reprogramarse (el cliente debe crear una nueva reserva).
- Una cita cuya hora de inicio ya pasó (en `America/La_Paz`) **no** puede reprogramarse ni cancelarse desde la web.

---

## 3. Reglas de Validación y Negocio

### 3.1 Validaciones de entrada (doble capa: cliente JSX + PostgreSQL RPC)
| Campo | Regla obligatoria |
| :--- | :--- |
| `servicio_slug` | Debe ser exactamente `'corte-cabello'`, `'arreglo-barba'` o `'paquete-imperial'`. |
| `fecha` | Fecha válida `YYYY-MM-DD`, no domingo (`ISODOW != 7`), `>= hoy` y `<= hoy + 60 días` (en `America/La_Paz`). |
| `hora_inicio` | Formato `HH:00` en rango `09:00`–`18:00` (`1` bloque) o `09:00`–`17:00` (`2` bloques). No puede ser anterior a la hora actual si `fecha == hoy`. |
| `cliente_nombre` | `trim()`, longitud entre `2` y `100` caracteres. |
| `cliente_email` | `trim().toLowerCase()`, formato de correo válido (`^[^\s@]+@[^\s@]+\.[^\s@]{2,}$`), máx. `120` caracteres. |
| `cliente_telefono` | Opcional. Si se envía: solo dígitos, `+`, espacios o `-`, longitud `7` a `20` caracteres. |
| `notas` | Opcional. Máx. `300` caracteres, texto plano (sin renderizar HTML en UI). |
| `codigo_reserva` | En consulta/reprogramación/cancelación: `trim().toUpperCase()`, patrón `^EFI-[A-HJ-NP-Z2-9]{6}$`. |
| `motivo_cancelacion` | Opcional. Máx. `250` caracteres. |

### 3.2 Algoritmo de Validación de Bloques (Sillón Único)
Para cada bloque candidato `h` en `{09:00, 10:00, ..., 18:00}`:
1. Si la fecha es domingo → **no hay bloques disponibles** (estado `cerrado_domingo`).
2. Si `fecha == hoy` y `h <= hora_actual` → estado `pasado` (deshabilitado). *(Se considera el próximo bloque en punto estrictamente posterior a `now()` en `America/La_Paz`.)*
3. Si `bloques_requeridos == 1`:
   - Si `(fecha, h)` existe en `reservas_bloques` → `ocupado`.
   - Caso contrario → `disponible`.
4. Si `bloques_requeridos == 2` (**Paquete Imperial**):
   - Si `h == 18:00` → `fuera_de_rango` (excedería el cierre `19:00`).
   - Si `(fecha, h)` existe en `reservas_bloques` → `ocupado`.
   - Si `(fecha, h + 1h)` existe en `reservas_bloques` → `bloque_consecutivo_ocupado`.
   - Caso contrario (ambos libres) → `disponible`.

### 3.3 Atomicidad ante Concurrencia (Race Conditions)
Si dos clientes ven libre el bloque `15:00` y ambos pulsan **Confirmar reserva** al mismo milisegundo:
- En `crear_reserva`, la transacción inserta en `reservas` y luego intenta insertar 1 o 2 filas en `reservas_bloques`.
- El primero obtiene éxito y confirma la transacción.
- El segundo recibe `unique_violation (23505)` desde la `PRIMARY KEY (fecha, hora_inicio)`, ejecuta **rollback total** (no deja fila huérfana en `reservas`) y responde `{ ok: false, error: { code: "SLOT_UNAVAILABLE", message: "..." } }`.
- La interfaz recarga inmediatamente la disponibilidad del día y muestra un mensaje amigable invitando a elegir otro horario.

**Caso crítico — Paquete Imperial (2 bloques):**
Si `14:00` está libre y `15:00` está ocupado, un intento de reservar `Paquete Imperial` a las `14:00` intenta insertar `(fecha, 14:00)` y `(fecha, 15:00)`. La segunda fila falla con `23505`, la primera también se revierte y el bloque `14:00` queda libre para un servicio de 1 hora.

**Caso crítico — Reprogramación sobre bloque propio:**
Si una cita de `Paquete Imperial` está de `14:00–16:00` y el cliente reprograma a `15:00–17:00`, la RPC primero borra `(fecha_anterior, 14:00)` y `(fecha_anterior, 15:00)` **dentro de la misma transacción** e inserta `(nueva_fecha, 15:00)` y `(nueva_fecha, 16:00)`.
- Si `16:00` está libre → confirma sin bloquearse consigo misma.
- Si `16:00` está ocupado por otra persona → rollback automático y la cita original `14:00–16:00` **permanece intacta**.

---

## 4. Contratos JSON de las Funciones RPC (Supabase)

Todas las RPC devuelven un sobre uniforme:
- Éxito: `{ "ok": true, "data": { ... } }`
- Error de negocio/validación: `{ "ok": false, "error": { "code": "...", "message": "..." } }`

### 4.1 `consultar_disponibilidad`
- **Entrada:**
```json
{
  "p_fecha": "2026-12-23",
  "p_servicio_slug": "paquete-imperial"
}
```
- **Salida exitosa:**
```json
{
  "ok": true,
  "data": {
    "fecha": "2026-12-23",
    "zona_horaria": "America/La_Paz",
    "cerrado": false,
    "servicio_slug": "paquete-imperial",
    "bloques_requeridos": 2,
    "bloques": [
      { "hora_inicio": "09:00", "hora_fin": "11:00", "estado": "disponible", "disponible": true },
      { "hora_inicio": "10:00", "hora_fin": "12:00", "estado": "ocupado", "disponible": false },
      { "hora_inicio": "17:00", "hora_fin": "19:00", "estado": "disponible", "disponible": true },
      { "hora_inicio": "18:00", "hora_fin": "19:00", "estado": "fuera_de_rango", "disponible": false }
    ]
  }
}
```
*(En respuesta real el arreglo `bloques` siempre contiene los 10 bloques de `09:00` a `18:00` cuando no es domingo; si es domingo devuelve `cerrado: true` y `bloques: []`.)*

### 4.2 `crear_reserva`
- **Entrada:**
```json
{
  "p_servicio_slug": "paquete-imperial",
  "p_fecha": "2026-12-23",
  "p_hora_inicio": "15:00",
  "p_cliente_nombre": "Carlos Mamani",
  "p_cliente_email": "carlos@ejemplo.com",
  "p_cliente_telefono": "+591 71234567",
  "p_notas": "Fade bajo y barba perfilada"
}
```
- **Salida exitosa:**
```json
{
  "ok": true,
  "data": {
    "codigo_reserva": "EFI-7K4M9Q",
    "estado": "confirmada",
    "ultima_accion": "creada",
    "servicio": {
      "slug": "paquete-imperial",
      "nombre": "Paquete Imperial",
      "precio_bs": 60,
      "duracion_min": 120,
      "bloques_requeridos": 2
    },
    "fecha": "2026-12-23",
    "hora_inicio": "15:00",
    "hora_fin": "17:00",
    "cliente_nombre": "Carlos Mamani",
    "cliente_email": "carlos@ejemplo.com",
    "cliente_telefono": "+591 71234567",
    "notas": "Fade bajo y barba perfilada",
    "pago": "Presencial en local (efectivo o transferencia QR). Sin pago anticipado.",
    "direccion": "Calle Hoyos #142, Centro Histórico, Potosí, Bolivia",
    "created_at": "2026-12-22T07:35:00Z"
  }
}
```

### 4.3 `consultar_reserva`
- **Entrada:**
```json
{
  "p_codigo_reserva": "efi-7k4m9q",
  "p_cliente_email": "Carlos@Ejemplo.com"
}
```
- **Salida exitosa:** devuelve el mismo objeto `data` de la reserva + `puede_modificar: boolean` (`true` si `estado === 'confirmada'` y fecha/hora de inicio es futura) y `reprogramaciones_count`.

### 4.4 `reprogramar_reserva`
- **Entrada:**
```json
{
  "p_codigo_reserva": "EFI-7K4M9Q",
  "p_cliente_email": "carlos@ejemplo.com",
  "p_nueva_fecha": "2026-12-24",
  "p_nueva_hora_inicio": "10:00",
  "p_nuevo_servicio_slug": null
}
```
*(Si `p_nuevo_servicio_slug` es `null`, conserva el servicio actual; si se especifica uno válido del catálogo cerrado, actualiza snapshot de servicio, precio y bloques requeridos.)*
- **Salida exitosa:** devuelve la reserva actualizada con `ultima_accion: "reprogramada"`, `reprogramaciones_count` incrementado y un objeto `anterior: { fecha, hora_inicio, hora_fin, servicio_nombre }` para facilitar la actualización en Make/Google Calendar/Gmail.

### 4.5 `cancelar_reserva`
- **Entrada:**
```json
{
  "p_codigo_reserva": "EFI-7K4M9Q",
  "p_cliente_email": "carlos@ejemplo.com",
  "p_motivo": "Surgió un imprevisto laboral"
}
```
- **Salida exitosa:** devuelve la reserva con `estado: "cancelada"`, `ultima_accion: "cancelada"`, `cancelada_at`, `motivo_cancelacion` y el mensaje de confirmación de que el bloque fue liberado.

---

## 5. Catálogo de Errores Amigables (Sin Stack Traces)

| Código interno | Cuándo ocurre | Mensaje exacto sugerido para la UI | Acción en UI |
| :--- | :--- | :--- | :--- |
| `INVALID_SERVICE` | Slug no pertenece al catálogo cerrado | "El servicio seleccionado no está disponible. Elige una opción del catálogo oficial." | Resetear selector de servicio |
| `CLOSED_DAY` | Fecha cae en domingo | "Los domingos permanecemos cerrados. Por favor elige una fecha de lunes a sábado." | Limpiar fecha/bloque |
| `OUT_OF_RANGE_DATE` | Fecha pasada o mayor al horizonte (`60` días) | "Selecciona una fecha disponible a partir de hoy (hasta 60 días hacia adelante)." | Volver al calendario |
| `OUT_OF_HOURS` | Hora fuera de `09:00–18:00` o minutos ≠ `:00` | "Nuestro horario de atención es de lunes a sábado, de 09:00 a 19:00 hrs, en bloques de 1 hora." | Recargar horarios |
| `IMPERIAL_LAST_SLOT` | Paquete Imperial a las `18:00` | "El Paquete Imperial dura 2 horas consecutivas. El último horario de inicio disponible es las 17:00." | Resaltar `17:00` o anterior |
| `PAST_TIME_SLOT` | Bloque ya transcurrido hoy | "Ese horario ya pasó. Por favor selecciona un bloque disponible más adelante." | Recargar horarios |
| `SLOT_UNAVAILABLE` | Colisión `23505` o bloque ocupado (propio o consecutivo) | "Ese horario acaba de ser reservado. Por favor elige otro bloque disponible." | Refrescar grilla automáticamente |
| `SAME_SLOT` | Reprogramación al mismo servicio, fecha y hora | "Tu cita ya está agendada para esa misma fecha, hora y servicio." | Mantener formulario abierto |
| `INVALID_INPUT` | Nombre/correo/teléfono/formato inválido | Mensaje específico del campo (p. ej. "Ingresa un correo electrónico válido para recibir tu confirmación."). | Resaltar campo en carmesí `#8B2635` |
| `RESERVATION_NOT_FOUND` | Código o correo incorrectos (no coinciden) | "No encontramos una reserva que coincida con ese código y correo electrónico. Verifica ambos datos." | No revelar si existe el código |
| `ALREADY_CANCELLED` | Intentar cancelar/reprogramar una cita ya cancelada | "Esta reserva ya fue cancelada anteriormente. Si deseas venir, agenda una nueva cita." | Mostrar botón "Nueva reserva" |
| `PAST_RESERVATION` | Intentar modificar una cita cuya hora ya inició/pasó | "No es posible modificar una cita cuya fecha y hora ya pasaron." | Mostrar en modo solo lectura |
| `NETWORK_ERROR` | Fallo de red / timeout hacia Supabase | "No pudimos conectarnos en este momento. Revisa tu conexión e intenta nuevamente." | Botón "Reintentar" |
| `INTERNAL_ERROR` | Cualquier excepción inesperada | "Ocurrió un inconveniente temporal al procesar tu solicitud. Inténtalo de nuevo en unos momentos." | Registrar solo código genérico en consola en dev; jamás mostrar stack trace al usuario |

---

## 6. Regla de Resiliencia Post-Reserva (Desacople DB vs Webhook)

Si `crear_reserva`, `reprogramar_reserva` o `cancelar_reserva` tiene **éxito en Supabase**, pero la llamada posterior al Webhook de **Make** (`SPEC-003`) falla por red/timeout:
- La cita **NO** se revierte ni se muestra como fallida.
- Se muestra claramente el **código de reserva** y el resumen en pantalla con un aviso informativo secundario (azul medianoche `#1E3A5F`): *"Tu cita quedó confirmada en nuestro sistema. Guarda tu código de reserva; el correo de aviso podría tardar unos minutos o no haberse podido enviar ahora."*

---

## 7. Criterios de Aceptación Verificables (`SPEC-002`)

- [ ] **CA-002.1:** Ningún flujo solicita tarjeta de crédito, CVV, depósito ni creación de cuenta.
- [ ] **CA-002.2:** Si el bloque `11:00` está ocupado, aparece bloqueado en la UI y cualquier llamada RPC directa a `crear_reserva` a las `11:00` devuelve `SLOT_UNAVAILABLE`.
- [ ] **CA-002.3:** Si `11:00` está ocupado y `10:00` está libre, el **Paquete Imperial** bloquea `10:00` (por falta del segundo bloque consecutivo `11:00`), mientras que **Corte de cabello** y **Arreglo de barba** sí permiten `10:00`.
- [ ] **CA-002.4:** El **Paquete Imperial** a las `18:00` es rechazado en UI y en RPC (`IMPERIAL_LAST_SLOT`).
- [ ] **CA-002.5:** Dos solicitudes simultáneas al mismo bloque resultan en exactamente **1 reserva exitosa** y **1 error `SLOT_UNAVAILABLE`** sin filas huérfanas.
- [ ] **CA-002.6:** Reprogramar una cita a un bloque ya ocupado falla con `SLOT_UNAVAILABLE` y mantiene intacta la reserva original en `reservas` y `reservas_bloques`.
- [ ] **CA-002.7:** Reprogramar una cita de **Paquete Imperial** de `14:00–16:00` a `15:00–17:00` (con `16:00` libre) tiene éxito sin autocolisionar.
- [ ] **CA-002.8:** Cancelar una cita cambia `estado` a `cancelada` y libera inmediatamente el(los) bloque(s) para otros clientes.
- [ ] **CA-002.9:** Consultar con código válido y correo distinto devuelve exactamente el mismo mensaje genérico `RESERVATION_NOT_FOUND` que un código inexistente.
- [ ] **CA-002.10:** Ningún mensaje en pantalla expone `stack`, `pg_catalog`, nombres de constraints SQL ni claves internas.
