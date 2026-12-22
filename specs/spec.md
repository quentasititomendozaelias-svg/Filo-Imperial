# Índice General de Especificaciones — Barbería El Filo Imperial

**Fase SDD:** FASE 2 — Especificaciones (`spec.md`)  
**Versión:** 1.0.0  
**Estado:** Borrador para aprobación (NO pasar a Fase 3 / código hasta aprobar)  
**Fuente de la verdad:** [`constitucion.md`](../constitucion.md) (v1.0.0)  
**Fecha:** 2026-12-22  

---

## 1. Propósito y Alcance Global

Este índice coordina las especificaciones modulares de **Barbería El Filo Imperial**, aplicación web pública para consulta de servicios, reserva gratuita en línea (sillón único, bloques de 1 hora, Lun–Sáb `09:00–19:00`), gestión de citas sin registro (código + correo), automatizaciones automáticas en **Make** (`ON` por Webhook), asistente conversacional IA mediante puente gratuito (**Netlify Function + API gratuita de Gemini**), integración de video/jingle institucionales y sección obligatoria del perfil del desarrollador.

### Fuera de alcance (Prohibido por Constitución)
- Pasarelas de pago, cobros con tarjeta o pagos anticipados.
- Registro, login con contraseña o paneles administrativos con cuentas.
- Servidores backend propios (Node.js/Express), SQLite o `localStorage` como única fuente de verdad.
- TypeScript, Clean Architecture o capas de abstracción innecesarias.
- Ejecuciones manuales *"Run once"* de Make en producción o consumo de operaciones de Make por saludos del chat.
- Reproducción automática (`autoplay`) con audio.
- Funcionalidades no especificadas aquí (*Cero Código Sombra*).

---

## 2. Hallazgos y Discrepancias Detectadas Frente a `constitucion.md`

Antes de cerrar definitivamente las especificaciones y pasar a Fase 3, se registran las siguientes observaciones verificadas en la raíz del proyecto:

| # | Tipo | Lo que indica `constitucion.md` | Realidad actual en el repo | Acción propuesta |
| :---: | :--- | :--- | :--- | :--- |
| **H-1** | Ruta / nombre | Sección de cabecera indica `docs/Constitucion.md`. | El archivo está en la raíz como `constitucion.md`. | Mantener `constitucion.md` en la raíz como referencia real (o moverlo a `docs/Constitucion.md` si el usuario lo prefiere antes de Fase 3). |
| **H-2** | Nombres multimedia | §5.2 refiere `public/promo.mp4` y `public/jingle.mp3`. | En la raíz existen `gemini_generated_video.mp4` (`~5.53 MB`, `10 s`, vertical `9:16`) y `el_filo_imperial.mp3` (`~1.39 MB`, `60 s`, `192 kbps`). | En Fase 3, **copiar** (y renombrar) a `public/promo.mp4` y `public/jingle.mp3` conservando los originales como respaldo (ver `SPEC-004`). |
| **H-3** | Activo faltante | §5.3 exige retrato formal local (`public/desarrollador.jpg` o `src/assets/`). | No existe ningún archivo de imagen en la raíz del proyecto. | Solicitar la fotografía formal al usuario antes del despliegue final (ver `SPEC-004` §6). |
| **H-4** | Detalle visual de activo | §5.2 especifica video promocional vertical `9:16` de `~10 s`. | Al inspeccionar `gemini_generated_video.mp4`, cumple `9:16` y `10 s`; sin embargo, en el fotograma `~00:05` muestra una maqueta de teléfono generada por IA con texto ficticio (`barbar.com`, etiquetas deformadas tipo *"Agonitrades"* / *"Cemferrado"*). | **Advertencia no bloqueante:** el usuario decide si conserva el video actual o lo regenera antes del despliegue. |
| **H-5** | Decisión de seguridad Webhook | §6.1 documenta `VITE_MAKE_WEBHOOK_URL` en `.env.example`. | Cualquier variable `VITE_*` queda visible en el bundle público del navegador. | Mantener `VITE_MAKE_WEBHOOK_URL` conforme a la Constitución y **dejar a aprobación del usuario** si prefiere conservar envío directo o enrutarlo por Netlify Function sin cambiar escenarios de Make (ver `SPEC-003`). |

### Decisiones operativas propuestas para confirmar antes de Fase 3
1. **Formato del código de reserva:** `EFI-XXXXXX` (prefijo fijo + 6 caracteres alfanuméricos sin `0/O/1/I`).
2. **Zona horaria operativa:** `America/La_Paz` (`UTC-4`, Potosí, Bolivia, sin horario de verano).
3. **Regla temporal de cancelación/reprogramación:** solo permitido sobre citas en estado `confirmada` cuya hora de inicio sea **futura** (sin penalización por antelación mínima, configurable si el usuario requiere p. ej. 2 h antes).
4. **Cambio de servicio al reprogramar:** permitir elegir otro servicio del catálogo cerrado recalculando automáticamente duración (1 vs 2 bloques) y precio.
5. **Campos opcionales del cliente:** `telefono` y `notas` opcionales; `nombre` y `email` obligatorios.

---

## 3. Catálogo de Especificaciones (`specs/`)

| ID | Archivo | Dominio | Dependencias | Entregables clave |
| :--- | :--- | :--- | :--- | :--- |
| **SPEC-001** | [`SPEC-001-db-y-catalogo.md`](./SPEC-001-db-y-catalogo.md) | Base de datos, RLS, catálogo cerrado, horarios y `.env.example` | `constitucion.md` | Modelo PostgreSQL en Supabase, tabla atómica `reservas_bloques`, políticas RLS, contrato RPC, reglas de catálogo (`35 Bs`, `30 Bs`, `60 Bs`) y variables de entorno. |
| **SPEC-002** | [`SPEC-002-reservas-y-gestion.md`](./SPEC-002-reservas-y-gestion.md) | Reservas gratuitas, anti double-booking, consulta/reprogramación/cancelación y errores | `SPEC-001` | Contratos JSON de las 5 RPC principales, máquina de estados, algoritmo de 1 y 2 bloques consecutivos, validación código + correo, catálogo de errores amigables. |
| **SPEC-003** | [`SPEC-003-automatizacion-make-y-agente-ia.md`](./SPEC-003-automatizacion-make-y-agente-ia.md) | Automatización Make (`ON` por Webhook) y Agente Autónomo IA | `SPEC-001`, `SPEC-002` | Payloads de Webhook (`reserva.creada`, `reserva.reprogramada`, `reserva.cancelada`), diseño de escenarios Make (Calendar, Gmail, Telegram opcional), contrato de `/.netlify/functions/chat` con Gemini gratuito. |
| **SPEC-004** | [`SPEC-004-frontend-ui-multimedia-y-perfil.md`](./SPEC-004-frontend-ui-multimedia-y-perfil.md) | UI React + Vite + Tailwind (JSX), multimedia y perfil de desarrollador | `SPEC-001`, `SPEC-002`, `SPEC-003` | Estructura simple de carpetas, tokens cromáticos, wireframes textuales (desktop/móvil), componentes funcionales, integración `public/promo.mp4` y `public/jingle.mp3`, perfil de Elias Quentasi Tito Mendoza. |
| **SPEC-005** | [`SPEC-005-despliegue-netlify-y-pruebas.md`](./SPEC-005-despliegue-netlify-y-pruebas.md) | Despliegue en Netlify y matriz de validación E2E | `SPEC-001` a `SPEC-004` | Reglas de build/redirects/Functions en Netlify, checklist de secretos, plan de pruebas manuales/funcionales alineado al §7 de `constitucion.md` y Definition of Done. |

---

## 4. Grafo de Dependencias

```mermaid
flowchart LR
    C["constitucion.md (Fuente de la verdad)"] --> S1["SPEC-001: DB, RLS y Catálogo"]
    S1 --> S2["SPEC-002: Reservas y Gestión"]
    S1 --> S3["SPEC-003: Make y Agente IA"]
    S2 --> S3
    S2 --> S4["SPEC-004: Frontend, Multimedia y Perfil"]
    S3 --> S4
    S1 --> S5["SPEC-005: Despliegue Netlify y Pruebas"]
    S2 --> S5
    S3 --> S5
    S4 --> S5
```

---

## 5. Orden Estricto de Implementación (Fase 3)

Cuando el usuario apruebe estas especificaciones, la Fase 3 deberá ejecutarse en el siguiente orden secuencial:

1. **Bloque A — Base de datos y entorno (`SPEC-001`):**
   - Configurar proyecto Supabase (plan gratuito).
   - Ejecutar migración SQL de tablas (`servicios`, `reservas`, `reservas_bloques`), seed del catálogo cerrado, RLS y funciones RPC (`SPEC-001` y `SPEC-002`).
   - Crear `.env.example` y configurar variables locales en `.env` (gitignored).
2. **Bloque B — Contratos de reservas y servicios frontend (`SPEC-002`):**
   - Inicializar proyecto React + Vite + Tailwind CSS (JS/JSX, sin TypeScript).
   - Implementar capa simple en `src/services/supabaseClient.js`, `src/services/reservasService.js` y utilidades de validación/fechas en `src/utils/`.
3. **Bloque C — Automatizaciones e IA (`SPEC-003`):**
   - Crear escenarios de Make en modo **ON** con disparador Webhook (Google Calendar + Gmail + Telegram opcional).
   - Implementar `src/services/makeWebhookService.js` y `netlify/functions/chat.js` (puente gratuito a Gemini).
4. **Bloque D — Interfaz, multimedia y perfil (`SPEC-004`):**
   - Copiar `gemini_generated_video.mp4` → `public/promo.mp4` y `el_filo_imperial.mp3` → `public/jingle.mp3`, e incorporar `public/desarrollador.jpg` una vez entregado.
   - Construir vistas/componentes funcionales respetando la paleta oscura, latón dorado, carmesí y azul medianoche, sin `autoplay` con audio.
5. **Bloque E — Despliegue y verificación (`SPEC-005`):**
   - Configurar sitio en Netlify (build `dist/`, Functions `netlify/functions/`, variables de entorno con `GEMINI_API_KEY` solo en servidor).
   - Ejecutar la matriz completa de pruebas E2E y verificar cada casilla de §7 de `constitucion.md`.

---

## 6. Reglas de Gobernanza SDD para la Transición a Código

- Ningún archivo de código fuente (`.js`, `.jsx`, `.css`, `.html`, `.sql`, `netlify.toml`, `vite.config.js`) debe crearse durante esta Fase 2.
- Todo cambio de precio, duración, horario o proveedor tecnológico requiere actualizar primero `constitucion.md` y luego la spec afectada.
- Ante cualquier error o ambigüedad durante la Fase 3, el desarrollador/agente se detiene y solicita aclaración antes de improvisar.
