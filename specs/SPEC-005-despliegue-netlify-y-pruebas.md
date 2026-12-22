# SPEC-005 — Despliegue en Netlify y Matriz de Validación E2E

**Versión:** 1.0.0  
**Estado:** Borrador para aprobación  
**Depende de:** [`constitucion.md`](../constitucion.md) (§3, §6, §7), `SPEC-001` a `SPEC-004`  

---

## 1. Objetivo y Alcance

Establecer los requisitos de empaquetado, publicación gratuita en **Netlify** (frontend estático + `netlify/functions/chat.js`), configuración segura de variables de entorno, verificación de que no existan secretos en el bundle del cliente y la **matriz de pruebas end-to-end (E2E)** que valida cada punto de la Constitución §7 antes de entregar el proyecto.

---

## 2. Especificación de Despliegue en Netlify (Plan Gratuito)

### 2.1 Parámetros de Build (`netlify.toml` a crear en Fase 3)
| Parámetro | Valor esperado | Propósito |
| :--- | :--- | :--- |
| `build.command` | `npm run build` | Compila React + Vite + Tailwind en estáticos |
| `build.publish` | `dist` | Carpeta servida públicamente (incluye `public/*` copiados) |
| `functions.directory` | `netlify/functions` | Expone `/.netlify/functions/chat` |
| `redirects` (SPA) | `/*` → `/index.html` (status `200`, excluyendo `/.netlify/functions/*`) | Permite recargar rutas o query links de Make sin `404` |
| Versión Node recomendada | Node `20 LTS` | Compatibilidad con Vite y `fetch` nativo en Functions |

### 2.2 Variables de Entorno en Netlify (Dashboard → Site configuration → Environment variables)
| Variable | ¿Expuesta en bundle cliente (`dist/`)? | Origen |
| :--- | :---: | :--- |
| `VITE_SUPABASE_URL` | Sí (pública por diseño) | Supabase Project Settings → API |
| `VITE_SUPABASE_ANON_KEY` | Sí (pública, protegida por RLS) | Supabase Project Settings → API |
| `VITE_MAKE_WEBHOOK_URL` | Sí *(ver nota H-5 en `spec.md`)* | Make → Custom Webhook URL (escenario `ON`) |
| `GEMINI_API_KEY` | **NO — estrictamente servidor** | Google AI Studio (plan gratuito) |
| `GEMINI_MODEL` *(opcional)* | **NO — estrictamente servidor** | Nombre de modelo Gemini gratuito vigente |
| `SUPABASE_URL` *(opcional)* | **NO — estrictamente servidor** | Misma URL que `VITE_SUPABASE_URL` (para `chat.js`) |
| `SUPABASE_ANON_KEY` *(opcional)* | **NO — estrictamente servidor** | Misma `anon` key (solo lectura RPC disponibilidad) |

### 2.3 Validación de archivos estáticos críticos en producción
Tras el despliegue en Netlify, deben responder `200 OK`:
- `/` (SPA principal)
- `/promo.mp4` (`Content-Type: video/mp4`, soporte de Range requests para scrubbing)
- `/jingle.mp3` (`Content-Type: audio/mpeg`)
- `/desarrollador.jpg` (`Content-Type: image/jpeg`)
- `POST /.netlify/functions/chat` (respuesta JSON controlada)

### 2.4 Seguridad de Bundles y Repositorio
- `.gitignore` debe excluir: `.env`, `.env.local`, `.env.*.local`, `node_modules/`, `dist/`, `.netlify/`.
- Verificación obligatoria post-build: buscar `GEMINI_API_KEY`, `AIza`, `service_role` dentro de `dist/` → **0 coincidencias**.

---

## 3. Matriz de Pruebas Funcionales y E2E

| ID | Escenario | Pasos de prueba | Resultado esperado | Spec / Const. |
| :--- | :--- | :--- | :--- | :--- |
| **TC-01** | Catálogo cerrado | Cargar `/` y revisar tarjetas y JSON de `servicios` | Exactamente 3 servicios: `35 Bs / 1 h`, `30 Bs / 1 h`, `60 Bs / 2 h consecutivas`. | `SPEC-001`, §2 |
| **TC-02** | Domingos cerrados | Elegir un domingo en el calendario y consultar `consultar_disponibilidad` | UI impide seleccionarlo; RPC devuelve `cerrado: true` / `CLOSED_DAY`. | `SPEC-001`, `SPEC-002` |
| **TC-03** | Reserva gratuita 1 h | Crear *Corte de cabello* en bloque libre (p. ej. `10:00`) sin tarjeta | Devuelve código `EFI-XXXXXX`, bloquea `10:00`, no pide pago online. | `SPEC-002`, §1 |
| **TC-04** | Anti double-booking 1 h | Intentar reservar *Arreglo de barba* el mismo día a las `10:00` (desde otro navegador/incógnito y vía RPC) | UI bloquea `10:00`; RPC devuelve `SLOT_UNAVAILABLE` sin duplicar fila. | `SPEC-002`, §2 |
| **TC-05** | Concurrencia simultánea | Enviar dos `crear_reserva` al mismo milisegundo para `12:00` | Exactamente 1 `ok: true` y 1 `SLOT_UNAVAILABLE`; sin registros huérfanos en `reservas`. | `SPEC-001`, `SPEC-002` |
| **TC-06** | Paquete Imperial — 2 bloques | Con `11:00` ocupado y `10:00` libre, abrir agenda de *Paquete Imperial* | `10:00` aparece no disponible para Imperial (pero sí disponible para Corte o Barba). | `SPEC-002`, §2 |
| **TC-07** | Paquete Imperial — último horario | Seleccionar *Paquete Imperial* en un día libre | `17:00` está disponible (`17:00–19:00`); `18:00` bloqueado; RPC a `18:00` devuelve `IMPERIAL_LAST_SLOT`. | `SPEC-002`, §1–§2 |
| **TC-08** | RLS / Protección PII | Ejecutar `GET /rest/v1/reservas?select=*` con llave `anon` sin RPC | 0 filas / denegado. Ningún correo o nombre ajeno visible. | `SPEC-001`, §3 |
| **TC-09** | Consulta código + correo | Consultar con código válido + correo incorrecto; luego con ambos correctos | Primer caso: `RESERVATION_NOT_FOUND` genérico. Segundo: muestra detalle de la cita. | `SPEC-002`, §3 |
| **TC-10** | Reprogramación atómica | Reprogramar Imperial `14:00–16:00` → `15:00–17:00` (libre) y luego intentar mover sobre un bloque ocupado | Primer intento: éxito sin autocolisión. Segundo: `SLOT_UNAVAILABLE` y cita anterior intacta. | `SPEC-002`, §3.3 |
| **TC-11** | Cancelación y liberación | Cancelar cita confirmada con código + correo | Estado pasa a `cancelada`; su(s) bloque(s) vuelven a mostrarse `disponible` de inmediato. | `SPEC-002`, §2 |
| **TC-12** | Make en ON (crear/mover/cancelar) | Ejecutar TC-03, TC-10 y TC-11 sin pulsar *"Run once"* en Make | Escenario `ON` crea, actualiza y elimina el evento en Google Calendar y envía los 3 correos Gmail (y Telegram si se configuró). | `SPEC-003`, §4.1 |
| **TC-13** | Resiliencia ante fallo Make | Probar reserva con URL de webhook temporalmente inválida en entorno local | Reserva **sí** se guarda en Supabase y UI muestra aviso informativo azul con el código `EFI-XXXXXX`. | `SPEC-002` §6, `SPEC-003` |
| **TC-14** | Cuota gratuita Make vs Chat IA | Enviar 5 saludos y preguntas de precios en el widget IA | Respuestas coherentes sin aumentar ejecuciones en Make. | `SPEC-003`, §4.2 |
| **TC-15** | Chat IA — disponibilidad real | Preguntar *"¿Qué horas hay libres mañana para Paquete Imperial?"* | Coincide exactamente con los bloques `disponible` de `consultar_disponibilidad`. | `SPEC-003`, §4.3 |
| **TC-16** | Multimedia sin autoplay con audio | Abrir sitio en pestaña nueva (desktop y móvil) | Video inicia `muted`/pausa, jingle detenido hasta clic; activar uno silencia/pausa el otro. | `SPEC-004`, §5.2 |
| **TC-17** | Perfil de desarrollador | Inspeccionar sección antes del footer | Nombre exacto, UPDS Sede Potosí, foto `/desarrollador.jpg` cargando `200 OK`, LinkedIn abre en pestaña nueva. | `SPEC-004`, §5.3 |
| **TC-18** | Auditoría de secretos y errores | Inspeccionar `dist/` y forzar error de red | Cero coincidencias de `GEMINI_API_KEY` o `service_role`; cero stack traces visibles en pantalla. | `SPEC-001`, `SPEC-005`, §6.2 |
| **TC-19** | Responsive visual | Probar viewports `360x740`, `768x1024`, `1280x800` | Sin scroll horizontal, controles táctiles legibles, paleta fiel a §5.1. | `SPEC-004`, §5.1 |

---

## 4. Criterios de Aceptación / Definition of Done (Alineado a Constitución §7)

- [ ] **CA-005.1:** Enlace público de Netlify operativo con HTTPS y SPA redirects configurados.
- [ ] **CA-005.2:** No existen referencias a Node/Express propio, SQLite, TypeScript ni pasarelas de pago en el repo.
- [ ] **CA-005.3:** Todos los casos de prueba `TC-01` a `TC-19` ejecutados con evidencia documentada y aprobados.
- [ ] **CA-005.4:** Cero secretos (`GEMINI_API_KEY`, `service_role`, credenciales Gmail/Telegram) en el repositorio ni en `dist/`.
- [ ] **CA-005.5:** Se cumplen los 9 criterios de la sección 7 de `constitucion.md`.
