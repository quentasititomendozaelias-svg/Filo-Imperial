# SPEC-003 — Automatización en Make (ON por Webhook) y Agente Autónomo IA

**Versión:** 1.0.0  
**Estado:** Borrador para aprobación  
**Depende de:** [`constitucion.md`](../constitucion.md) (§4, §6.1, §6.3), [`SPEC-001`](./SPEC-001-db-y-catalogo.md), [`SPEC-002`](./SPEC-002-reservas-y-gestion.md)  
**Consumida por:** `SPEC-004`, `SPEC-005`  

---

## 1. Objetivo y Alcance

Establecer dos integraciones estrictamente separadas para respetar el esquema de **costo cero**:
1. **Automatización transaccional con Make** (escenario(s) en modo **ON**, disparados por **Webhook** únicamente en eventos de citas: crear, reprogramar, cancelar) para sincronizar **Google Calendar**, enviar correos por **Gmail** y, opcionalmente, notificar por **Telegram**.
2. **Agente Autónomo IA (Widget de chat)** conectado mediante un **puente gratuito independiente** (**Netlify Function + API gratuita de Gemini**) para responder consultas generales, consultar disponibilidad real y guiar la reserva **sin consumir operaciones de Make**.

### Regla de oro de cuota gratuita
- **0 operaciones de Make** en saludos, preguntas sobre precios/horarios, recomendaciones o navegación del chat.
- **1 operación disparadora de Make** únicamente tras una transacción confirmada en Supabase (`crear_reserva`, `reprogramar_reserva`, `cancelar_reserva`).

---

## 2. Arquitectura de Integración

```mermaid
flowchart TB
    U["Cliente (Navegador React)"] -->|1. RPC Supabase| DB["Supabase PostgreSQL + RLS"]
    U -->|2. Solo si RPC ok: evento transaccional| MK["Webhook Make (escenario ON)"]
    MK --> R{"Router por evento"}
    R -->|reserva.creada| GC1["Google Calendar: Create Event"]
    R -->|reserva.reprogramada| GC2["Google Calendar: Search + Update"]
    R -->|reserva.cancelada| GC3["Google Calendar: Search + Delete"]
    GC1 --> GM["Gmail: Correo confirmación / cambio / cancelación"]
    GC2 --> GM
    GC3 --> GM
    GM -.->|Opcional| TG["Telegram: Alerta barbero / recordatorio"]

    U -->|3. Mensajes de chat| NF["Netlify Function: /.netlify/functions/chat"]
    NF -->|GEMINI_API_KEY solo servidor| GE["API gratuita Gemini"]
    NF -->|Lectura opcional sin PII| DB
```

> **Nota de seguridad (H-5 en `spec.md`):** `constitucion.md` §6.1 documenta `VITE_MAKE_WEBHOOK_URL` (envío desde cliente). Para mantener alineación estricta con la Constitución, esta spec adopta `VITE_MAKE_WEBHOOK_URL`. **Si antes de Fase 3 el usuario desea ocultar la URL del webhook del bundle del navegador**, puede aprobar un proxy mínimo en `netlify/functions/notify-make.js` sin alterar el escenario de Make ni el contrato JSON siguiente.

---

## 3. Especificación de Webhooks de Make (Modo `ON`)

### 3.1 Requisitos del escenario en Make
- Estado obligatorio del escenario: **`ON`** (activación permanente, **prohibido** depender de *"Run once"* en producción).
- Disparador: módulo **Webhooks → Custom webhook** (acepta `POST` con `Content-Type: application/json`).
- **Respuesta HTTP:** devolver `200 OK` rápido (`{ "received": true }` o respuesta estándar `"Accepted"`).
- **Idempotencia lógica:** cada payload incluye `event_id` (UUID v4 generado por evento) y `codigo_reserva`, permitiendo identificar duplicados si ocurre un reintento.
- **Claves de correlación en Google Calendar (sin escribir de vuelta a Supabase):**
  - El título del evento **siempre** contiene el código de reserva:
    - `[EFI-7K4M9Q] Paquete Imperial — Carlos Mamani`
  - Así, en `reserva.reprogramada` y `reserva.cancelada`, el módulo **Google Calendar → Search Events** localiza el evento buscando `codigo_reserva` (en `q`), evitando necesitar `service_role` de Supabase desde Make.

### 3.2 Contrato JSON del Payload Enviado a Make
```json
{
  "event_id": "a7f2c9d1-8d2e-4f1a-9a3b-1c2d3e4f5a6b",
  "event_type": "reserva.creada",
  "timestamp": "2026-12-22T07:35:05Z",
  "source": "barberia-el-filo-imperial-web",
  "negocio": {
    "nombre": "Barbería El Filo Imperial",
    "direccion": "Calle Hoyos #142, Centro Histórico, Potosí, Bolivia",
    "zona_horaria": "America/La_Paz",
    "nota_pago": "Pago presencial en local (efectivo o transferencia QR). Sin pago anticipado."
  },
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
    "cliente_nombre": "Carlos Mamani",
    "cliente_email": "carlos@ejemplo.com",
    "cliente_telefono": "+591 71234567",
    "notas": "Fade bajo y barba perfilada",
    "reprogramaciones_count": 0,
    "motivo_cancelacion": null
  },
  "anterior": null,
  "links": {
    "gestionar_cita": "https://<dominio-netlify>.netlify.app/?tab=gestionar&codigo=EFI-7K4M9Q"
  }
}
```
- Valores válidos de `event_type`:
  1. `"reserva.creada"` → `anterior` es `null`.
  2. `"reserva.reprogramada"` → `anterior` contiene `{ "fecha", "hora_inicio", "hora_fin", "servicio_nombre", "precio_bs" }`.
  3. `"reserva.cancelada"` → `estado` es `"cancelada"` y `motivo_cancelacion` incluye el motivo (o `null`).

### 3.3 Rutas del Escenario en Make (1 solo escenario con Router)
Usar **un único escenario con Router** reduce consumo de webhooks y facilita el monitoreo dentro del plan gratuito de Make:

| Ruta (filtro) | Google Calendar | Gmail | Telegram *(Opcional)* |
| :--- | :--- | :--- | :--- |
| `event_type == "reserva.creada"` | **Create an Event** usando `inicio_iso`, `fin_iso`, título `[{{codigo_reserva}}] {{servicio_nombre}} — {{cliente_nombre}}`, ubicación `{{negocio.direccion}}`, descripción con código, precio, teléfono, notas y regla de pago en local. | **Send an Email** a `{{cliente_email}}`: asunto *"Cita confirmada — {{codigo_reserva}} \| Barbería El Filo Imperial"*. Incluye código, servicio, precio (`Bs`), fecha, hora, dirección, enlace de gestión y aviso de pago presencial (efectivo/QR). | Enviar resumen al chat del barbero (sin bloquear si Telegram no está configurado). |
| `event_type == "reserva.reprogramada"` | **Search Events** por `{{codigo_reserva}}` → si existe: **Update an Event** con nuevos `inicio_iso`, `fin_iso`, título y descripción; si no existe: **Create an Event** (resiliencia). | **Send an Email** a `{{cliente_email}}`: asunto *"Cita reprogramada — {{codigo_reserva}} \| Barbería El Filo Imperial"*, mostrando horario anterior y nuevo horario. | Notificación de cambio al barbero. |
| `event_type == "reserva.cancelada"` | **Search Events** por `{{codigo_reserva}}` → si existe: **Delete an Event**. | **Send an Email** a `{{cliente_email}}`: asunto *"Cita cancelada — {{codigo_reserva}} \| Barbería El Filo Imperial"*, confirmando cancelación y motivo si aplica. | Notificación de liberación de sillón. |

### 3.4 Presupuesto de Operaciones en Make (Plan Gratuito)
- Con `1.000 ops/mes` típicas del plan gratuito de Make, cada evento consume ~3–4 operaciones (Webhook + Calendar + Gmail ± Telegram), permitiendo gestionar ~`250–330` eventos de cita mensuales sin coste.
- **Timeout del cliente:** `8 000 ms`, sin reintentos infinitos ni bucles; si falla, aplicar la regla de resiliencia de `SPEC-002` §6.
- **Control de spam:** el cliente únicamente dispara el webhook **después** de recibir `{ ok: true }` desde Supabase. No existe botón público para disparar webhooks arbitrarios.

---

## 4. Especificación del Agente Autónomo IA (Puente Gratuito)

### 4.1 Capacidades obligatorias
1. Responder dudas sobre **servicios, precios exactos (`35 Bs`, `30 Bs`, `60 Bs`), duraciones (`1 h`, `1 h`, `2 h`), ubicación (`Calle Hoyos #142, Potosí`), horarios (`Lun–Sáb 09:00–19:00`), pago presencial (efectivo/QR) y política sin tarjeta**.
2. Consultar **disponibilidad real** de un día y servicio llamando a la RPC `consultar_disponibilidad` en Supabase (solo lectura, cero PII).
3. **Guiar paso a paso** al cliente hacia una reserva y ofrecer un botón/acción rápida *"Continuar en el formulario"* que prellene `servicio`, `fecha` y `hora_inicio` en el flujo oficial de reserva (el chat **nunca** omite la validación final ni la confirmación atómica en Supabase).
4. Redirigir al usuario a la sección *"Gestionar mi cita"* cuando desee consultar, reprogramar o cancelar (el chat **no** solicita ni almacena contraseñas, y **no** expone reservas de terceros).

### 4.2 Restricciones de seguridad y conducta del agente
- **Prompt de sistema cerrado (anti-alucinación):** prohibido inventar servicios, descuentos, promociones, métodos de pago online, atención los domingos o citas fuera de `09:00–19:00`.
- **No exposición de secretos:** `GEMINI_API_KEY` vive exclusivamente en variables de entorno de Netlify Functions (nunca en código cliente ni en logs).
- **Límite de entrada y contexto:**
  - `message`: string requerido, `1` a `600` caracteres.
  - `history`: máximo últimos `10` mensajes para mantener bajo consumo de tokens/latencia.
  - **Sin acceso a datos personales de otros clientes.**
- **Degradación elegante (Fallback sin Make):** si la API de Gemini devuelve cuota agotada (`429`), timeout o error `5xx`, la Netlify Function responde con un mensaje amigable + accesos rápidos (Ver catálogo / Reservar ahora / Gestionar cita), sin errores técnicos ni stack traces.

### 4.3 Contrato JSON — `POST /.netlify/functions/chat`
- **Request:**
```json
{
  "message": "¿Tienen espacio para Paquete Imperial mañana?",
  "history": [
    { "role": "user", "content": "Hola" },
    { "role": "assistant", "content": "¡Bienvenido a Barbería El Filo Imperial! ¿En qué puedo ayudarte hoy?" }
  ],
  "context": {
    "selected_servicio_slug": null,
    "selected_fecha": null
  }
}
```
- **Response exitosa (`200 OK`):**
```json
{
  "ok": true,
  "reply": "Para mañana miércoles 23 de diciembre, el Paquete Imperial (60 Bs, 2 horas consecutivas) tiene estos horarios disponibles: 09:00, 11:00, 14:00, 15:00 y 17:00. ¿Cuál prefieres para pasar al formulario de reserva?",
  "suggested_action": {
    "type": "open_booking",
    "servicio_slug": "paquete-imperial",
    "fecha": "2026-12-23",
    "hora_inicio": null,
    "available_slots": ["09:00", "11:00", "14:00", "15:00", "17:00"]
  },
  "used_availability_check": true,
  "quick_replies": ["Reservar a las 15:00", "Ver precios", "Gestionar mi cita"]
}
```
*(Tipos permitidos para `suggested_action.type`: `"none"`, `"open_booking"`, `"open_manage"`, `"show_catalog"`.)*

- **Response de error controlado (`200` o `400`/`502`/`429` según corresponda):**
```json
{
  "ok": false,
  "error": {
    "code": "AI_UNAVAILABLE",
    "message": "El asistente está descansando un momento. Puedes reservar directamente desde la sección de Reservas o consultar nuestro catálogo."
  }
}
```

### 4.4 Flujo de Consulta de Disponibilidad Real desde `chat.js`
1. La Netlify Function calcula la fecha/hora actual en `America/La_Paz` y la inyecta en el prompt de sistema (para interpretar *"hoy"*, *"mañana"*, *"el sábado"* sin errores de zona horaria).
2. Declara una única herramienta (*function declaration* de Gemini): `consultar_disponibilidad(fecha, servicio_slug)`.
3. Si Gemini decide invocar la herramienta:
   - `chat.js` valida `fecha` y `servicio_slug`, ejecuta `POST <SUPABASE_URL>/rest/v1/rpc/consultar_disponibilidad` con `SUPABASE_ANON_KEY` (solo lectura, cero PII) y devuelve los resultados a Gemini para que redacte la respuesta exacta en español.
4. Si el usuario elige un horario sugerido, `suggested_action` entrega `{ servicio_slug, fecha, hora_inicio }` al frontend para prellenar el formulario de reserva sin confirmar aún nada por su cuenta.
5. Si no se requieren herramientas (saludos, precios, dirección, horarios), Gemini responde en una sola llamada **sin tocar Supabase ni Make**.

---

## 5. Criterios de Aceptación Verificables (`SPEC-003`)

- [ ] **CA-003.1:** El escenario de Make permanece en modo **`ON`** (se comprueba que un evento enviado desde la app pública dispara Google Calendar y Gmail sin pulsar *"Run once"*).
- [ ] **CA-003.2:** Crear una cita genera un evento en Google Calendar con título `[codigo_reserva] Servicio — Nombre` y envía un correo Gmail con código, precio, duración, dirección y aviso de pago en local.
- [ ] **CA-003.3:** Reprogramar una cita actualiza el evento existente en Google Calendar (localizado por `codigo_reserva`) y envía un correo con horario anterior y nuevo.
- [ ] **CA-003.4:** Cancelar una cita elimina el evento de Google Calendar y envía correo de cancelación.
- [ ] **CA-003.5:** Enviar 10 saludos o preguntas generales al widget de chat genera **0 ejecuciones** en el historial de Make.
- [ ] **CA-003.6:** Preguntar en el chat *"¿hay campo para Paquete Imperial el sábado?"* devuelve horarios reales obtenidos de `consultar_disponibilidad` en Supabase (incluyendo bloqueo de las `18:00` y de bloques sin par consecutivo).
- [ ] **CA-003.7:** `GEMINI_API_KEY` no aparece en ningún archivo del bundle generado (`dist/`).
- [ ] **CA-003.8:** Si Make está temporalmente caído, la reserva sigue quedando guardada en Supabase con aviso amigable al usuario.
- [ ] **CA-003.9:** Si Gemini devuelve `429`/error, el chat muestra mensaje amigable y accesos rápidos sin stack traces.
