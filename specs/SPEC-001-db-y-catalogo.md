# SPEC-001 — Base de Datos (Supabase PostgreSQL), RLS, Catálogo Cerrado y Variables de Entorno

**Versión:** 1.0.0  
**Estado:** Borrador para aprobación  
**Depende de:** [`constitucion.md`](../constitucion.md) (§1, §2, §3, §6)  
**Consumida por:** `SPEC-002`, `SPEC-003`, `SPEC-004`, `SPEC-005`  

---

## 1. Objetivo y Alcance

Definir el esquema relacional en **Supabase (PostgreSQL, plan gratuito)**, la estrategia de **Row Level Security (RLS)** para proteger los datos personales (PII) de los clientes, el **catálogo cerrado** de servicios, las reglas de **horario y bloques horarios** para Potosí, Bolivia (`America/La_Paz`), la generación del **código de reserva** y el contrato del archivo `.env.example`.

### Fuera de alcance
- SQLite, bases locales, ORM pesados o servidor Node.js/Express propio.
- Tablas de usuarios, contraseñas, roles administrativos o pagos con tarjeta.

---

## 2. Catálogo Cerrado de Servicios (Inmutable)

El sistema únicamente admite estos **3 registros** en `public.servicios`. Ningún otro servicio puede insertarse, eliminarse o modificarse desde el cliente.

| `slug` (PK lógica) | `nombre` | `descripcion` | `precio_bs` | `duracion_min` | `bloques_requeridos` | `ultimo_inicio` |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: |
| `corte-cabello` | `Corte de cabello` | Corte clásico a tijera o degradados (fades) | `35` | `60` | `1` | `18:00` |
| `arreglo-barba` | `Arreglo y ritual de barba` | Navaja libre, toalla caliente, vapor de ozono y aceites naturales | `30` | `60` | `1` | `18:00` |
| `paquete-imperial` | `Paquete Imperial` | Cuidado integral (corte + ritual de barba) | `60` | `120` | `2` | `17:00` |

### Contrato JSON de Servicio
```json
{
  "slug": "paquete-imperial",
  "nombre": "Paquete Imperial",
  "descripcion": "Cuidado integral (corte + ritual de barba)",
  "precio_bs": 60,
  "duracion_min": 120,
  "bloques_requeridos": 2,
  "ultimo_inicio": "17:00",
  "activo": true
}
```

---

## 3. Reglas de Horario y Calendario Operativo

- **Zona horaria oficial:** `America/La_Paz` (`UTC-4`, sin horario de verano).
- **Días laborales:** Lunes (`ISODOW = 1`) a Sábado (`ISODOW = 6`). **Domingos (`ISODOW = 7`) cerrado.**
- **Ventana de atención:** `09:00` a `19:00` hrs.
- **Granularidad base:** bloques exactos de **1 hora** (`09:00`, `10:00`, `11:00`, `12:00`, `13:00`, `14:00`, `15:00`, `16:00`, `17:00`, `18:00` — 10 bloques posibles por día hábil).
- **Último inicio válido según duración:**
  - `bloques_requeridos = 1`: `09:00` ≤ `hora_inicio` ≤ `18:00` (termina a más tardar `19:00`).
  - `bloques_requeridos = 2`: `09:00` ≤ `hora_inicio` ≤ `17:00` (ocupa `hora_inicio` y `hora_inicio + 1h`, termina a más tardar `19:00`).
- **Prohibiciones:**
  - Minutos distintos de `:00` (p. ej. `09:30` o `14:15`).
  - Reservas en domingo.
  - Reservas en fechas u horas pasadas respecto a `now() AT TIME ZONE 'America/La_Paz'`.
  - Reservas del **Paquete Imperial** iniciando a las `18:00`.
- **Horizonte sugerido de agenda (configurable):** permitir reservas desde el día actual hasta **60 días calendario** en el futuro *(supuesto operativo razonable para evitar agenda infinita; confirmar en aprobación)*.

---

## 4. Esquema de Tablas PostgreSQL (Especificación)

> **Nota SDD:** El bloque siguiente es la **especificación del esquema** para implementar en Fase 3 como migración en Supabase; no se crea ningún archivo `.sql` ejecutable en esta fase.

### 4.1 Tabla `public.servicios`
| Columna | Tipo | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `BIGSERIAL` | `PRIMARY KEY` | Identificador interno |
| `slug` | `TEXT` | `UNIQUE NOT NULL` | `CHECK (slug IN ('corte-cabello', 'arreglo-barba', 'paquete-imperial'))` |
| `nombre` | `TEXT` | `NOT NULL` | Nombre oficial visible |
| `descripcion` | `TEXT` | `NOT NULL` | Descripción exacta según constitución |
| `precio_bs` | `INTEGER` | `NOT NULL CHECK (precio_bs > 0)` | Precio entero en bolivianos (`35`, `30`, `60`) |
| `duracion_min` | `INTEGER` | `NOT NULL CHECK (duracion_min IN (60, 120))` | `60` o `120` |
| `bloques_requeridos` | `INTEGER` | `NOT NULL CHECK (bloques_requeridos IN (1, 2))` | `1` o `2` |
| `orden` | `INTEGER` | `NOT NULL DEFAULT 1` | Orden de presentación en la UI (`1, 2, 3`) |
| `activo` | `BOOLEAN` | `NOT NULL DEFAULT true` | Estado de publicación |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | Auditoría |

*Restricción de consistencia adicional:* `CHECK ((duracion_min = 60 AND bloques_requeridos = 1) OR (duracion_min = 120 AND bloques_requeridos = 2))`.

### 4.2 Tabla `public.reservas`
| Columna | Tipo | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Identificador interno |
| `codigo_reserva` | `TEXT` | `UNIQUE NOT NULL` | Formato `^EFI-[A-HJ-NP-Z2-9]{6}$` |
| `servicio_id` | `BIGINT` | `NOT NULL REFERENCES public.servicios(id)` | Servicio elegido |
| `servicio_slug` | `TEXT` | `NOT NULL` | Desnormalizado controlado (`servicios.slug`) para trazabilidad |
| `servicio_nombre` | `TEXT` | `NOT NULL` | Snapshot del nombre |
| `precio_bs` | `INTEGER` | `NOT NULL` | Snapshot del precio (`35`, `30` o `60`) |
| `bloques_requeridos` | `INTEGER` | `NOT NULL CHECK (bloques_requeridos IN (1, 2))` | Snapshot de bloques |
| `fecha` | `DATE` | `NOT NULL` | Fecha local en `America/La_Paz` |
| `hora_inicio` | `TIME` | `NOT NULL` | Bloque inicial (`09:00:00`–`18:00:00`, minutos/seg `00`) |
| `hora_fin` | `TIME` | `NOT NULL` | `hora_inicio + (bloques_requeridos * interval '1 hour')` |
| `cliente_nombre` | `TEXT` | `NOT NULL CHECK (char_length(trim(cliente_nombre)) BETWEEN 2 AND 100)` | Nombre completo |
| `cliente_email` | `TEXT` | `NOT NULL` | Almacenado siempre en `lower(trim(cliente_email))` |
| `cliente_telefono` | `TEXT` | `NULL` | Opcional (WhatsApp/celular en Bolivia) |
| `notas` | `TEXT` | `NULL CHECK (notas IS NULL OR char_length(notas) <= 300)` | Preferencias de corte/barba |
| `metodo_pago_local` | `TEXT` | `NOT NULL DEFAULT 'en_local' CHECK (metodo_pago_local IN ('en_local', 'efectivo', 'qr'))` | Pago presencial sin tarjeta online |
| `estado` | `TEXT` | `NOT NULL DEFAULT 'confirmada' CHECK (estado IN ('confirmada', 'cancelada'))` | Estado vigente de la cita |
| `ultima_accion` | `TEXT` | `NOT NULL DEFAULT 'creada' CHECK (ultima_accion IN ('creada', 'reprogramada', 'cancelada'))` | Trazabilidad para eventos Make |
| `reprogramaciones_count` | `INTEGER` | `NOT NULL DEFAULT 0 CHECK (reprogramaciones_count >= 0)` | Contador de reprogramaciones |
| `motivo_cancelacion` | `TEXT` | `NULL CHECK (motivo_cancelacion IS NULL OR char_length(motivo_cancelacion) <= 250)` | Opcional al cancelar |
| `cancelada_at` | `TIMESTAMPTZ` | `NULL` | Timestamp de cancelación |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | Fecha de creación |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | Actualizado en cada cambio (trigger `set_updated_at`) |

**Índices recomendados:**
- `UNIQUE` en `codigo_reserva` (creado por la restricción).
- Índice compuesto `idx_reservas_codigo_email` en `(codigo_reserva, cliente_email)` para búsquedas seguras.
- Índice `idx_reservas_fecha_estado` en `(fecha, estado)` para consultas administrativas internas.

### 4.3 Tabla `public.reservas_bloques` (Garantía Atómica Anti Double-Booking)
Esta tabla elimina cualquier posibilidad de colisión en un sillón único usando una **clave primaria compuesta** estándar de PostgreSQL (sin requerir extensiones adicionales como `btree_gist`).

| Columna | Tipo | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `fecha` | `DATE` | `NOT NULL` | Fecha de ocupación |
| `hora_inicio` | `TIME` | `NOT NULL` | Bloque exacto de 1 hora (`09:00`–`18:00`) |
| `reserva_id` | `UUID` | `NOT NULL REFERENCES public.reservas(id) ON DELETE CASCADE` | Reserva dueña del bloque |
| `PRIMARY KEY` | `(fecha, hora_inicio)` | — | **Impide físicamente que 2 citas activas ocupen el mismo sillón/hora** |

**Semántica operativa:**
- Una cita de `1` bloque inserta **1 fila**: `(fecha, hora_inicio, reserva_id)`.
- Un **Paquete Imperial** (`2` bloques) inserta **2 filas** en la misma transacción: `(fecha, hora_inicio, reserva_id)` y `(fecha, hora_inicio + 1h, reserva_id)`.
- Al **cancelar** una reserva, se eliminan sus filas de `reservas_bloques` dentro de la misma transacción, liberando el horario de inmediato mientras el registro histórico permanece en `reservas` con `estado = 'cancelada'`.
- Al **reprogramar**, se eliminan las filas anteriores y se insertan las nuevas **en una sola transacción**; si cualquiera de los nuevos bloques ya está ocupado, PostgreSQL lanza `unique_violation (23505)` y ejecuta rollback automático preservando intacta la cita anterior.

---

## 5. Código de Reserva (`codigo_reserva`)

- **Patrón:** `EFI-XXXXXX` (longitud total: `10` caracteres).
- **Prefijo fijo:** `EFI-` (El Filo Imperial).
- **Alfabeto permitido (32 símbolos, sin ambiguos `0/O/1/I`):** `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`.
- **Generación:** exclusivamente en el servidor PostgreSQL dentro de la RPC `crear_reserva` (usando aleatoriedad criptográfica disponible en PostgreSQL/pgcrypto `gen_random_bytes`), con bucle de reintento (máx. 5 intentos) ante eventual colisión `UNIQUE`.
- **Normalización en entrada:** `upper(trim(p_codigo_reserva))`.
- **Normalización de correo:** `lower(trim(p_cliente_email))`.

---

## 6. Seguridad y Políticas RLS (Row Level Security)

El principio rector es **cero exposición de datos personales** con la llave pública `anon`.

| Tabla | RLS Habilitado | Políticas para `anon` / `authenticated` | Acceso real |
| :--- | :---: | :--- | :--- |
| `public.servicios` | **Sí** | `SELECT` permitido **solo** si `activo = true`. Sin `INSERT/UPDATE/DELETE`. | Lectura directa o RPC `obtener_servicios`. |
| `public.reservas` | **Sí** | **Ninguna política** (`SELECT`, `INSERT`, `UPDATE`, `DELETE` denegados por defecto). `REVOKE ALL` para `anon` y `authenticated`. | Exclusivamente vía funciones RPC `SECURITY DEFINER`. |
| `public.reservas_bloques` | **Sí** | **Ninguna política** (`SELECT`, `INSERT`, `UPDATE`, `DELETE` denegados por defecto). `REVOKE ALL` para `anon` y `authenticated`. | Exclusivamente vía funciones RPC `SECURITY DEFINER`. |

### Requisitos obligatorios de las funciones RPC `SECURITY DEFINER`
1. Fijar explícitamente `SET search_path = public, pg_temp;` (y `extensions` solo si se referencia `gen_random_bytes`).
2. `REVOKE EXECUTE ON FUNCTION ... FROM PUBLIC;` y otorgar `GRANT EXECUTE ... TO anon, authenticated;` únicamente a las RPC públicas listadas en `SPEC-002`.
3. La función `consultar_disponibilidad` **jamás** devuelve `cliente_nombre`, `cliente_email`, `cliente_telefono`, `notas` ni `codigo_reserva`. Solo devuelve horas y estado booleano/enum de disponibilidad.
4. Ninguna RPC permite listar todas las reservas ni filtrar solo por correo sin código (o solo por código sin correo).
5. Ante no coincidencia de `codigo_reserva + cliente_email`, devolver siempre el mismo mensaje genérico (`RESERVATION_NOT_FOUND`) para evitar enumeración de códigos o correos.
6. Usar `EXCEPTION WHEN unique_violation` para capturar colisiones y retornar JSON amigable sin filtrar detalles internos de PostgreSQL.

---

## 7. Contrato de Variables de Entorno (`.env.example`)

En Fase 3 deberá crearse `.env.example` en la raíz **sin valores reales** y asegurarse de que `.env`, `.env.local` y `.env.*.local` estén en `.gitignore`.

| Variable | Alcance | Obligatoria | Descripción |
| :--- | :--- | :---: | :--- |
| `VITE_SUPABASE_URL` | Cliente (Vite) y opcional servidor | Sí | URL pública del proyecto Supabase (`https://<ref>.supabase.co`). |
| `VITE_SUPABASE_ANON_KEY` | Cliente (Vite) y opcional servidor | Sí | Llave pública `anon` (protegida por RLS). **Prohibido** usar `service_role` en el cliente. |
| `VITE_MAKE_WEBHOOK_URL` | Cliente (Vite) según Constitución §6.1 | Sí | URL del webhook de Make en estado `ON` para eventos `creada`/`reprogramada`/`cancelada`. |
| `GEMINI_API_KEY` | **Exclusiva de Netlify Functions** | Sí | Clave API gratuita de Google Gemini. **Nunca** llevar prefijo `VITE_`. |
| `GEMINI_MODEL` | Exclusiva de Netlify Functions | Opcional | Identificador del modelo Gemini gratuito (permite actualizarlo sin tocar código). |
| `SUPABASE_URL` | Exclusiva de Netlify Functions | Opcional | Copia de servidor para que `chat.js` consulte disponibilidad sin depender de `VITE_*`. |
| `SUPABASE_ANON_KEY` | Exclusiva de Netlify Functions | Opcional | Llave `anon` de servidor para llamadas de solo lectura a `consultar_disponibilidad`. |

### Prohibiciones explícitas
- Prohibido `VITE_GEMINI_API_KEY` o `VITE_SUPABASE_SERVICE_ROLE_KEY`.
- Prohibido subir `.env` o valores reales al repositorio Git.

---

## 8. Criterios de Aceptación Verificables (`SPEC-001`)

- [ ] **CA-001.1:** `public.servicios` contiene exactamente los 3 servicios oficiales (`35 Bs / 60 min / 1 bloque`, `30 Bs / 60 min / 1 bloque`, `60 Bs / 120 min / 2 bloques`).
- [ ] **CA-001.2:** Intentar insertar una 4.ª fila con otro `slug` o un precio negativo falla por restricción `CHECK`.
- [ ] **CA-001.3:** RLS está habilitado en las 3 tablas; una petición `GET /rest/v1/reservas` con la llave `anon` devuelve **0 filas o acceso denegado** (sin exponer PII).
- [ ] **CA-001.4:** Una petición `GET /rest/v1/reservas_bloques` con la llave `anon` no expone datos ni `reserva_id`.
- [ ] **CA-001.5:** Insertar manualmente dos filas con el mismo `(fecha, hora_inicio)` en `reservas_bloques` es rechazado por la `PRIMARY KEY`.
- [ ] **CA-001.6:** Ninguna función `SECURITY DEFINER` tiene `search_path` mutable ni devuelve stack traces de PostgreSQL.
- [ ] **CA-001.7:** El archivo `.env.example` documenta todas las variables requeridas sin secretos reales, y `GEMINI_API_KEY` carece del prefijo `VITE_`.
