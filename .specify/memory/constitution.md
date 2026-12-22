# Constitución del Proyecto — Barbería El Filo Imperial

**Versión:** 1.0.0  
**Estado:** Aprobada (Fuente de la Verdad)  
**Ubicación en el repositorio:** `docs/Constitucion.md`  
**Metodología:** Spec-Driven Development (SDD) — Compatible con Antigravity IDE y `spec-kit`  

---

## 1. Naturaleza del Proyecto y Propuesta de Valor

**Barbería El Filo Imperial** es una aplicación web pública para la reserva y gestión de citas de una barbería boutique de atención personalizada.

* **Nombre oficial:** Barbería El Filo Imperial.
* **Ubicación:** Centro Histórico, Potosí, Bolivia (dirección de referencia ficticia: *Calle Hoyos #142*).
* **Horario de atención:** Lunes a sábado, de **09:00 a 19:00 hrs**, operando en **bloques base de 1 hora** (último bloque de inicio permitido: 18:00 para servicios de 1 hora y 17:00 para servicios de 2 horas). Domingos cerrado.
* **Modelo de servicio:** Atención exclusiva de **sillón único** atendido por un maestro barbero, en un ambiente tranquilo con música seleccionada y café de cortesía.
* **Modelo de reservas:**
  * Reservas **100 % gratuitas en línea**, sin tarjeta de crédito ni pagos anticipados.
  * El pago se realiza presencialmente en el local (**efectivo** o **transferencia QR**).
  * **Sin registro ni login complejo:** La consulta, reprogramación y cancelación de una cita existente se valida exclusivamente mediante **código de reserva + correo electrónico** del cliente.

---

## 2. Catálogo Cerrado y Reglas de Bloqueo (Inmutables)

El catálogo de servicios es cerrado. Queda prohibido inventar servicios adicionales, modificar precios o alterar duraciones sin actualizar previamente esta constitución.

| Servicio | Descripción | Precio (Bs) | Duración | Bloques ocupados |
| :--- | :--- | :---: | :---: | :---: |
| **Corte de cabello** | Corte clásico a tijera o degradados (fades) | **35 Bs** | 1 hora | 1 bloque |
| **Arreglo y ritual de barba** | Navaja libre, toalla caliente, vapor de ozono y aceites naturales | **30 Bs** | 1 hora | 1 bloque |
| **Paquete Imperial** | Cuidado integral (corte + ritual de barba) | **60 Bs** | 2 horas | 2 bloques consecutivos |

### Reglas de Bloqueo y Prevención de Colisiones (Double-Booking)
1. **Unicidad de sillón:** Al operar con un único sillón, **nunca** pueden existir dos reservas activas que se solapen en la misma fecha y hora.
2. **Validación estricta de bloques:**
   * Para servicios de **1 bloque** (Corte de cabello o Arreglo de barba), el bloque solicitado `[hora_inicio, hora_inicio + 1h)` debe estar completamente libre.
   * Para el **Paquete Imperial** (**2 bloques consecutivos**), ambos bloques `[hora_inicio, hora_inicio + 1h)` y `[hora_inicio + 1h, hora_inicio + 2h)` deben estar libres simultáneamente y dentro del horario de atención (`09:00–19:00`).
3. **Atomicidad:** La validación contra colisiones debe ejecutarse tanto en la interfaz (bloqueando visualmente los horarios no disponibles) como en la base de datos (Supabase/PostgreSQL) antes de confirmar cualquier inserción o reprogramación.

---

## 3. Stack Tecnológico, Costo Cero y Despliegue

El proyecto opera estrictamente bajo un esquema de **costo cero** (planes gratuitos), priorizando simplicidad y mantenimiento directo.

* **Frontend:** React + Vite + Tailwind CSS utilizando **JavaScript (JSX)**, componentes funcionales y Hooks.
  * *Restricción:* Evitar TypeScript y patrones de sobreingeniería innecesarios.
* **Despliegue:** **Netlify** (plan gratuito, con enlace externo público).
* **Base de datos:** **Supabase** (PostgreSQL en la nube, plan gratuito) con **Row Level Security (RLS)** habilitado.
  * *Políticas RLS:* Proteger los datos personales de los clientes evitando listados públicos abiertos; permitir la consulta, reprogramación y cancelación únicamente cuando coincidan el **código de reserva** y el **correo electrónico** (o mediante funciones seguras/RPC en Supabase).
* **Tecnologías expresamente prohibidas:**
  * Servidores backend propios en Node.js / Express.
  * Bases de datos locales SQLite o almacenamiento local como única fuente de verdad para citas.
  * Pasarelas de pago en línea, cobros con tarjeta o servicios de infraestructura de pago.

---

## 4. Automatización 100 % Automática y Agente Autónomo

### 4.1 Automatización de Eventos con Make (Escenarios en ON)
* Los escenarios de **Make** deben estar configurados en modo **ON** con disparadores por **Webhook** para ejecución **100 % automática** en producción (prohibido depender de ejecuciones manuales *"Run once"*).
* **Flujo por evento de cita** (crear, reprogramar o cancelar):
  1. Sincronización automática con **Google Calendar** (crear, actualizar o eliminar evento).
  2. Envío automático de correo de confirmación/aviso mediante **Gmail** (incluyendo código de reserva, servicio, fecha, hora y reglas de pago en local).
  3. Notificaciones o recordatorios opcionales mediante **Telegram**.

### 4.2 Optimización de Cuota Gratuita
* **Prohibido** consumir operaciones de Make en cada saludo o mensaje casual del chat.
* El agente conversacional debe utilizar un **puente gratuito independiente** (por ejemplo, una **Netlify Function** conectada a la **API gratuita de Gemini**) para responder consultas generales.
* Los Webhooks de Make se reservan estrictamente para **eventos transaccionales de citas y automatizaciones**.

### 4.3 Agente Autónomo IA (Widget de Chat)
* Widget de chat integrado en la interfaz web capaz de:
  * Orientar al cliente sobre servicios, precios, duraciones, ubicación y horarios.
  * Consultar disponibilidad real de bloques según fecha y servicio.
  * Guiar paso a paso el flujo de reserva (sin sustituir la validación final de colisiones en Supabase).

---

## 5. Identidad Visual, Multimedia y Perfil de Desarrollador

### 5.1 Paleta Cromática (Estética de Barbería Clásica Oscura)
* **Base oscura (carbón / acero):** `#121417` (fondo principal), `#1C2026` (tarjetas y superficies secundarias).
* **Acento principal (latón dorado):** `#C5A059` (botones primarios, bordes destacados, iconos clave).
* **Texto principal (pergamino / crema):** `#F4EFE6`.
* **Acentos puntuales de barbería clásica:** Carmesí (`#8B2635`) para alertas/cancelaciones/detalles de énfasis y Azul medianoche (`#1E3A5F`) para acentos informativos y estados secundarios.

### 5.2 Activos Multimedia
* **Video promocional:** Formato vertical `9:16`, duración aproximada de ~10 segundos, ubicado en `public/promo.mp4`. **Sin reproducción automática con audio** (si se previsualiza, debe iniciar silenciado o bajo acción del usuario).
* **Jingle institucional:** Duración aproximada de ~1 minuto, ubicado en `public/jingle.mp3`, integrado mediante un reproductor discreto **sin autoplay de audio**.

### 5.3 Perfil de Desarrollador (Obligatorio en el Sistema)
El sistema debe incluir una sección visible y cuidada con los créditos del desarrollador:
* **Nombre:** Elias Quentasi Tito Mendoza.
* **Formación:** Estudiante de Ingeniería de Sistemas — Universidad Privada Domingo Savio (UPDS), Sede Potosí.
* **LinkedIn:** [https://www.linkedin.com/in/elias-quentasi-tito-mendoza](https://www.linkedin.com/in/elias-quentasi-tito-mendoza)
* **Fotografía:** Retrato formal del desarrollador referenciado como activo local del proyecto (p. ej., `public/desarrollador.jpg` o en `src/assets/`).

---

## 6. Estructura del Proyecto, Manejo de Errores y Gobernanza SDD

### 6.1 Estructura Simple y Variables de Entorno
* Mantener una estructura de carpetas **simple y directa** en React + Vite (`src/components`, `src/services`, `src/utils`, `public/`, `netlify/functions/`), **sin Clean Architecture ni capas de abstracción innecesarias**.
* Documentar todas las claves y endpoints requeridos en un archivo `.env.example` sin valores reales:
  * `VITE_SUPABASE_URL`
  * `VITE_SUPABASE_ANON_KEY`
  * `VITE_MAKE_WEBHOOK_URL` (u otros webhooks/endpoints necesarios)
  * `GEMINI_API_KEY` (uso exclusivo en función serverless de Netlify, nunca expuesta con prefijo `VITE_`).

### 6.2 Manejo de Errores y Seguridad
* Mostrar siempre **mensajes amigables y claros en la interfaz** ante fallos (p. ej., conflicto de horario ya ocupado, código de reserva o correo inválido, error de red).
* **Prohibido** exponer *stack traces*, errores internos de PostgreSQL o secretos/llaves API en el cliente.

### 6.3 Cero Código Sombra y Excepciones Autorizadas
* La implementación debe ajustarse estrictamente a lo definido en los archivos `spec.md` aprobados. No se permite agregar funcionalidades no especificadas ("código sombra").
* **Excepciones explícitamente autorizadas** en el alcance base:
  1. Widget de agente autónomo IA.
  2. Integración de webhooks/escenarios de Make.
  3. Reproductores de video promocional (`public/promo.mp4`) y jingle (`public/jingle.mp3`).
  4. Sección de perfil del desarrollador.

### 6.4 Fuente de la Verdad
* `docs/Constitucion.md` prevalece sobre cualquier otro documento o suposición del asistente de código.
* Si durante el diseño o desarrollo surge una **contradicción, ambigüedad o falla lógica** (por ejemplo, intentar reservar un Paquete Imperial a las 18:00 o modificar precios sin aprobación), el agente de desarrollo debe **detenerse**, advertir el conflicto y solicitar la actualización de `Constitucion.md` o del `spec.md` correspondiente **antes de modificar código**.

---

## 7. Criterios de Aceptación Verificables

* [ ] No existen referencias a sistemas anteriores, servidores Express ni SQLite en el código ni en la documentación.
* [ ] El catálogo muestra únicamente los 3 servicios acordados con sus precios exactos (**35 Bs**, **30 Bs**, **60 Bs**) y duraciones (**1 h**, **1 h**, **2 h**).
* [ ] El sistema bloquea cualquier intento de doble reserva (*double-booking*), incluyendo la validación de **2 bloques consecutivos** para el Paquete Imperial.
* [ ] Ninguna reserva requiere tarjeta de crédito, pago anticipado ni registro de cuenta; la gestión posterior valida **código de reserva + correo electrónico** protegido por RLS en Supabase.
* [ ] Los escenarios de Make operan en modo **ON** por Webhook sin depender de *"Run once"* para sincronizar Google Calendar y enviar correos por Gmail.
* [ ] El chat de IA responde mediante un puente gratuito (sin quemar cuota de Make por cada saludo).
* [ ] Se respeta la paleta cromática oscura con acentos en latón dorado (`#C5A059`), carmesí (`#8B2635`) y azul medianoche (`#1E3A5F`), e incluye los archivos `public/promo.mp4` y `public/jingle.mp3` sin reproducción automática de audio.
* [ ] La sección del desarrollador muestra el nombre, carrera/universidad (UPDS, Sede Potosí), enlace funcional a LinkedIn y fotografía formal local.
* [ ] Existe `.env.example` documentado y no hay secretos expuestos en el bundle del cliente.

---

## 8. Tabla Resumen de Restricciones y Excepciones

| Categoría | Permitido / Obligatorio | Prohibido | Excepciones Autorizadas |
| :--- | :--- | :--- | :--- |
| **Stack Frontend** | React + Vite + Tailwind CSS (JSX, Hooks) | TypeScript, sobreingeniería, Clean Architecture | Ninguna |
| **Backend / Datos** | Supabase (PostgreSQL + RLS), Netlify Functions | Node/Express propio, SQLite local | Puente serverless gratuito para API de Gemini |
| **Pagos y Reservas** | Reserva gratuita, pago en local (efectivo / QR), código + correo | Pasarelas de pago, tarjeta anticipada, login complejo | Ninguna |
| **Automatización** | Make en **ON** vía Webhooks (Calendar, Gmail, Telegram opcional) | *"Run once"* en producción, gastar Make en cada saludo del chat | Widget de agente IA conectado por puente gratuito |
| **Multimedia y Marca** | Paleta oscura + latón/carmesí/azul, `promo.mp4` y `jingle.mp3` | Autoplay con audio | Reproductores integrados de video y jingle |
| **Alcance SDD** | Implementar solo lo definido en `spec.md` y esta Constitución | Código sombra, exponer stack traces o secretos | Widget IA, webhooks Make, multimedia y perfil de desarrollador |
