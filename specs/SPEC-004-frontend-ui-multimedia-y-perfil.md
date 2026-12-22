# SPEC-004 — Frontend UI (React + Vite + Tailwind JSX), Multimedia y Perfil de Desarrollador

**Versión:** 1.0.0  
**Estado:** Borrador para aprobación  
**Depende de:** [`constitucion.md`](../constitucion.md) (§1, §3, §5, §6.1, §6.3), `SPEC-001`, `SPEC-002`, `SPEC-003`  
**Consumida por:** `SPEC-005`  

---

## 1. Objetivo y Alcance

Definir la arquitectura simple del frontend en **React + Vite + Tailwind CSS (JavaScript / JSX, componentes funcionales y Hooks)**, la paleta visual de barbería clásica oscura, los **wireframes** de cada sección (desktop y móvil), el uso exacto de los archivos multimedia existentes en la raíz (`gemini_generated_video.mp4` y `el_filo_imperial.mp3`), el widget de chat del agente IA y la sección obligatoria del **perfil del desarrollador**.

### Restricciones técnicas
- **Solo JS/JSX** (prohibido TypeScript).
- **Estructura plana y simple** (prohibido Clean Architecture, Redux, Zustand o capas innecesarias).
- **Responsive Mobile-First:** utilizable con fluidez desde `360 px` (móvil) hasta `1440 px` (desktop).
- **Sin `autoplay` con audio** en video ni en jingle.

---

## 2. Estructura Simple de Carpetas (Para Fase 3)

```text
Proyecto final/
├── public/
│   ├── promo.mp4                 # Copia/renombre de ./gemini_generated_video.mp4
│   ├── jingle.mp3                # Copia/renombre de ./el_filo_imperial.mp3
│   └── desarrollador.jpg         # Retrato formal local (pendiente de entregar por usuario)
├── netlify/
│   └── functions/
│       └── chat.js               # Puente gratuito a API de Gemini (SPEC-003)
├── src/
│   ├── components/
│   │   ├── Navbar.jsx            # Navegación fija + reproductor discreto de jingle
│   │   ├── HeroSection.jsx       # Propuesta de valor + video vertical 9:16
│   │   ├── CatalogSection.jsx    # Tarjetas del catálogo cerrado (35/30/60 Bs)
│   │   ├── BookingSection.jsx    # Flujo de reserva en pasos + grilla horaria real
│   │   ├── ManageSection.jsx     # Consulta, reprogramación y cancelación (código + correo)
│   │   ├── AudioPlayer.jsx       # Reproductor discreto de public/jingle.mp3 sin autoplay
│   │   ├── ChatWidget.jsx        # Widget flotante del agente autónomo IA
│   │   ├── DeveloperProfile.jsx  # Perfil obligatorio de Elias Quentasi Tito Mendoza
│   │   ├── Footer.jsx            # Dirección, horario, pago en local y créditos
│   │   └── StatusAlert.jsx       # Alertas amigables (error/info/éxito) reutilizables
│   ├── services/
│   │   ├── supabaseClient.js     # Cliente Supabase (solo VITE_SUPABASE_URL / ANON_KEY)
│   │   ├── reservasService.js    # Llamadas a RPCs de SPEC-002 + mapeo de errores
│   │   ├── makeWebhookService.js # Envío de eventos transaccionales a VITE_MAKE_WEBHOOK_URL
│   │   └── chatService.js        # POST /.netlify/functions/chat
│   ├── utils/
│   │   ├── scheduleUtils.js      # Zona horaria America/La_Paz, formato fechas/horas, Bs
│   │   └── validators.js         # Validaciones de formulario (nombre, email, teléfono, código)
│   ├── App.jsx                   # Composición de secciones + estado de prellenado desde chat/URL
│   ├── main.jsx                  # Entry point Vite
│   └── index.css                 # Directivas Tailwind + tokens CSS
├── specs/                        # Especificaciones SDD (esta carpeta)
├── .env.example                  # Plantilla documentada sin secretos
├── constitucion.md               # Fuente de la verdad
├── el_filo_imperial.mp3          # Archivo original en raíz (respaldo)
├── gemini_generated_video.mp4    # Archivo original en raíz (respaldo)
├── index.html
├── netlify.toml                  # Build, redirects SPA y carpeta de functions
├── package.json
└── vite.config.js
```

---

## 3. Identidad Visual y Tokens de Diseño

### 3.1 Paleta Cromática Oficial (Inmutable según Constitución §5.1)
| Token | Hex | Uso exacto |
| :--- | :---: | :--- |
| `bg-carbon` (fondo principal) | `#121417` | `body`, secciones alternas, barra de navegación con transparencia/blur |
| `bg-acero` (superficies/tarjetas) | `#1C2026` | Tarjetas de servicio, formularios, modales, burbujas del chat, tarjeta de desarrollador |
| `accent-laton` (primario) | `#C5A059` | Botones CTA principales, bordes destacados/focus, iconos clave, precios, badge "Paquete Imperial" |
| `text-pergamino` (texto principal) | `#F4EFE6` | Títulos, cuerpo principal, etiquetas de formulario |
| `accent-carmesi` (alerta/énfasis) | `#8B2635` | Cancelación de citas, errores de validación, badge "Ocupado / Cerrado", acentos clásicos puntuales |
| `accent-azul` (informativo/secundario) | `#1E3A5F` | Avisos informativos (p. ej. pago presencial, estado "Resiliencia Make"), estados secundarios, enlaces de apoyo |

*Neutrales derivados mínimos para legibilidad (derivados por opacidad):* texto secundario `rgba(244, 239, 230, 0.72)`, bordes sutiles `rgba(197, 160, 89, 0.22)` y divisores `rgba(244, 239, 230, 0.08)`.

### 3.2 Tipografía y Estética
- **Títulos (editorial clásica):** `Playfair Display` o `Cinzel` (Google Fonts, fallback `Georgia, serif`).
- **Cuerpo / UI / Tablas numéricas:** `Inter` (Google Fonts, fallback `system-ui, sans-serif`) con `tabular-nums` para horarios, precios y códigos `EFI-XXXXXX`.
- **Contraste:** texto `#F4EFE6` sobre `#121417` y `#1C2026` cumple contraste elevado (WCAG AA+). Botón primario `#C5A059` lleva texto oscuro `#121417` para máxima legibilidad.
- **Iconografía:** `lucide-react` (ligero, consistente, sin packs pesados).

---

## 4. Activos Multimedia Existentes (Uso Exacto en Fase 3)

### 4.1 Inventario Verificado en la Raíz del Repositorio
| Archivo actual en raíz | Tamaño | Duración / Specs | Destino obligatorio Fase 3 | Propósito |
| :--- | :---: | :---: | :---: | :--- |
| `gemini_generated_video.mp4` | `5,806,669` B (`~5.53 MB`) | `00:00:10`, vertical `9:16` | `public/promo.mp4` | Video promocional en `HeroSection` |
| `el_filo_imperial.mp3` | `1,464,774` B (`~1.39 MB`) | `00:01:00`, `192 kbps` | `public/jingle.mp3` | Jingle institucional en `AudioPlayer` |
| *(No existe aún)* | — | Retrato formal | `public/desarrollador.jpg` | Fotografía del desarrollador en `DeveloperProfile` |

### 4.2 Estrategia de Servicio en Vite / Netlify
- **Recomendación arquitectónica:** **Copiar** (y renombrar) los dos archivos desde la raíz hacia `public/promo.mp4` y `public/jingle.mp3` al iniciar la Fase 3, sirviéndolos como rutas estáticas `/promo.mp4` y `/jingle.mp3`.
- **Por qué `public/` y no `import` desde `src/`:** Vite copia literalmente `public/` a `dist/` sin intentar incrustar archivos de `~5.5 MB` en el bundle JS, conserva las rutas exactas exigidas en `constitucion.md` §5.2 (`public/promo.mp4` y `public/jingle.mp3`) y optimiza la caché HTTP en Netlify.
- **Conservación de originales:** mantener los archivos originales en la raíz (o respaldarlos en una carpeta fuera de `public/` como confirmación manual del usuario) para no borrar trabajo generado por el usuario sin permiso. *Nota: Vite NO empaqueta archivos sueltos en la raíz, solo los de `public/`.*

### 4.3 Reglas de Integración de `public/promo.mp4` (Sin Autoplay con Audio)
- Contenedor con proporción fija `aspect-[9/16]` (`max-w-[280px]` a `320px` en desktop, centrado en móvil), borde sutil en latón `#C5A059`, esquinas redondeadas y sombra oscura.
- Atributos HTML obligatorios:
  - `src="/promo.mp4"`
  - `muted` (obligatorio — nunca iniciar con audio)
  - `playsInline` (compatibilidad móvil iOS/Android)
  - `preload="metadata"` (no descargar 5.5 MB antes de interacción si la red es lenta)
  - `controls={false}` en portada inicial con **botón overlay accesible** de *"Reproducir video"* / *"Activar sonido"* / *"Pausar"*.
  - Comportamiento permitido por Constitución §5.2: **inicia en pausa** (o vista previa silenciada `muted` con `loop` opcional solo si `prefers-reduced-motion: no-preference`). Se recomienda **iniciar silenciado en `loop` con botón claro de activar/silenciar audio y pausar** — cumple estrictamente *"sin reproducción automática con audio"*.
- **Nota de calidad (H-4 en `spec.md`):** el fotograma `~00:05` del video actual muestra una pantalla de teléfono generada por IA con texto ficticio (`barbar.com`, etiquetas deformadas). Se mantiene el video actual tal como fue provisto y se recomienda que el usuario evalúe si desea reemplazarlo posteriormente (solo sustituyendo `public/promo.mp4`, sin tocar código).

### 4.4 Reglas de Integración de `public/jingle.mp3` (Sin Autoplay de Audio)
- Componente discreto `AudioPlayer.jsx` ubicado en el `Navbar` (versión compacta desktop/móvil) y/o tarjeta sutil de ambiente en el `HeroSection`/`Footer` (evitando duplicar dos instancias simultáneas).
- **Estrictamente sin `autoplay`:** permanece detenido hasta que el usuario haga clic en *"Escuchar jingle"*.
- Controles mínimos y claros:
  - Botón Play / Pause con `aria-label` descriptivo.
  - Barra de progreso / tiempo (`0:00 / 1:00`).
  - Control de volumen / mute discreto.
  - Etiqueta: *"Jingle oficial — El Filo Imperial"*.
- `preload="none"` para no consumir datos móviles hasta que el usuario pulse Play.
- **Exclusión mutua opcional y limpia:** si el usuario activa el audio del video promocional mientras suena el jingle, pausar automáticamente el jingle (y viceversa) para evitar superposición de audios.

---

## 5. Wireframes Textuales por Sección

### 5.1 Navegación Global (`Navbar.jsx`)
```text
+-----------------------------------------------------------------------------+
| [Icono Navaja] EL FILO IMPERIAL     Inicio | Servicios | Reservar | Mi Cita |
|  Potosí · Calle Hoyos #142                    [▶ Jingle 0:00/1:00]          |
+-----------------------------------------------------------------------------+
```
- Móvil (`< 768px`): marca a la izquierda, botón compacto de jingle + menú desplegable a la derecha.

### 5.2 Portada (`HeroSection.jsx`)
```text
+-----------------------------------------------------------------------------+
|  [Chip azul: Potosí · Lun–Sáb 09:00–19:00 · Sillón único]                   |
|                                                                             |
|  El arte clásico del corte y la barba       +--------------------------+    |
|  sin esperas ni pagos anticipados.          |   Video vertical 9:16    |    |
|                                             |     /promo.mp4           |    |
|  Reserva en línea 100% gratis. Pagas        |   (muted, sin autoplay   |    |
|  en el local (efectivo o QR).               |    de audio)             |    |
|                                             |  [🔊 Audio] [⏸ Pausa]    |    |
|  [ Reservar mi cita ]  [ Gestionar cita ]   +--------------------------+    |
|  (latón #C5A059)       (borde latón)                                        |
+-----------------------------------------------------------------------------+
```

### 5.3 Catálogo Cerrado (`CatalogSection.jsx`)
```text
+-----------------------------------------------------------------------------+
|                        Nuestros Servicios                                   |
|          Tarifas transparentes · Pago presencial (efectivo o QR)            |
|                                                                             |
|  +--------------------+  +--------------------+  +------------------------+ |
|  | Corte de cabello   |  | Arreglo y ritual   |  | ★ Paquete Imperial     | |
|  |                    |  | de barba           |  | (Borde latón destacado)| |
|  | Clásico a tijera o |  | Navaja libre,      |  | Cuidado integral       | |
|  | degradados (fades) |  | toalla caliente,   |  | (corte + ritual barba) | |
|  |                    |  | ozono y aceites    |  |                        | |
|  | 35 Bs  ·  1 hora   |  | 30 Bs  ·  1 hora   |  | 60 Bs · 2 h consecut.  | |
|  | [1 bloque]         |  | [1 bloque]         |  | [2 bloques consec.]    | |
|  | [ Elegir ]         |  | [ Elegir ]         |  | [ Elegir ]             | |
|  +--------------------+  +--------------------+  +------------------------+ |
+-----------------------------------------------------------------------------+
```
- Al pulsar `[Elegir]`, preselecciona el servicio y hace scroll suave hacia `#reservar`.

### 5.4 Flujo de Reserva Gratuita (`BookingSection.jsx`)
```text
+-----------------------------------------------------------------------------+
|                       Agenda tu Sillón Exclusivo                            |
|     [Aviso azul #1E3A5F: Reserva 100% gratuita · Sin tarjeta ni cuenta]     |
|                                                                             |
|  1. Servicio: [ Corte 35 Bs ] [ Barba 30 Bs ] [★ Paquete Imperial 60 Bs]    |
|                                                                             |
|  2. Fecha (Lun–Sáb): [Selector calendario — domingos deshabilitados]        |
|                                                                             |
|  3. Horario disponible (America/La_Paz):                                    |
|     [09:00] [10:00] [11:00 Ocup.] [12:00] [13:00]                           |
|     [14:00] [15:00*] [16:00] [17:00] [18:00 — solo 1 h]                     |
|     Leyenda: Latón = Seleccionado | Acero = Libre | Carmesí tenue = Ocupado |
|     Si servicio = Paquete Imperial, mostrar "15:00 – 17:00 (2 bloques)"     |
|                                                                             |
|  4. Tus datos (sin contraseña):                                             |
|     Nombre completo *   [________________________]                          |
|     Correo electrónico *[________________________]                          |
|     Teléfono (opcional) [________________________]                          |
|     Notas (opcional)    [________________________]                          |
|                                                                             |
|  Resumen: Paquete Imperial · Mié 23 Dic · 15:00–17:00 · 60 Bs (en local)    |
|                      [ Confirmar reserva gratuita ]                         |
+-----------------------------------------------------------------------------+
```
- **Pantalla de confirmación (reemplaza el formulario tras `ok: true`):**
  - Código destacado en latón con botón **Copiar código**: `EFI-7K4M9Q`.
  - Resumen de servicio, fecha, hora, dirección (`Calle Hoyos #142`), aviso de pago en local (efectivo o QR).
  - Estado de envío de correo/calendario (si Make respondió bien: *"Hemos enviado la confirmación a tu correo"*; si falló: aviso azul de resiliencia según `SPEC-002` §6).
  - Botones: `[ Gestionar esta cita ]` y `[ Agendar otra cita ]`.

### 5.5 Gestión de Cita (`ManageSection.jsx`)
```text
+-----------------------------------------------------------------------------+
|                         Gestiona tu Reserva                                 |
|        Consulta, reprograma o cancela con tu código y correo                |
|                                                                             |
|  Código de reserva: [ EFI-______ ]   Correo: [ ________________ ]           |
|                           [ Buscar mi reserva ]                             |
|                                                                             |
|  --- Si coincide ---                                                        |
|  +-----------------------------------------------------------------------+  |
|  | Código: EFI-7K4M9Q          Estado: [Confirmada] / [Cancelada]        |  |
|  | Paquete Imperial (60 Bs · 2 h)  |  Mié 23 Dic 2026 · 15:00 – 17:00    |  |
|  | Cliente: Carlos Mamani  ·  carlos@ejemplo.com                         |  |
|  |                                                                       |  |
|  | [ Reprogramar cita ]              [ Cancelar cita ] (carmesí #8B2635) |  |
|  +-----------------------------------------------------------------------+  |
|                                                                             |
|  * Al pulsar "Reprogramar": despliega selector de nueva fecha/hora/servicio |
|    con disponibilidad real de Supabase (SPEC-002 §4.4).                     |
|  * Al pulsar "Cancelar": muestra confirmación inline con campo opcional     |
|    de motivo antes de ejecutar cancelar_reserva (evita clics accidentales). |
+-----------------------------------------------------------------------------+
```
- Soporte de deep-link por query string: `/?tab=gestionar&codigo=EFI-7K4M9Q` (usado por los correos de Make) **solo prellena el código**, nunca consulta ni muestra datos hasta que el usuario ingrese su correo electrónico.

### 5.6 Widget del Agente Autónomo IA (`ChatWidget.jsx`)
- Botón flotante en esquina inferior derecha (latón `#C5A059`, icono de mensaje/sparkle, badge sutil *"Asistente IA"*).
- Al abrir: panel flotante (`360 px` ancho desktop, pantalla casi completa en móvil `bottom-sheet`), fondo `#1C2026`, borde latón sutil:
  - Cabecera: *"Asistente — El Filo Imperial"* + nota *"Consultas y disponibilidad real"*.
  - Mensajes usuario (latón suave/azul medianoche) y asistente (`#121417` con borde sutil).
  - Chips de inicio rápido: *"Precios y servicios"*, *"¿Hay hora hoy?"*, *"Horarios y dirección"*, *"Gestionar mi cita"*.
  - Si la respuesta trae `suggested_action.type === "open_booking"`, renderiza botones de horario que al hacer clic **cierran el chat, prellenan servicio/fecha/hora y desplazan a `#reservar`**.
  - Sin envío de mensajes vacíos ni doble clic mientras espera respuesta.

### 5.7 Perfil de Desarrollador (`DeveloperProfile.jsx`)
Ubicado en una sección visible antes del footer (respetando estética oscura con tarjeta `#1C2026` y borde fino en latón `#C5A059`):
```text
+-----------------------------------------------------------------------------+
|                        Acerca del Desarrollador                             |
|  +---------------+   Elias Quentasi Tito Mendoza                            |
|  |   Foto formal |   Estudiante de Ingeniería de Sistemas                   |
|  |  /desarrolla- |   Universidad Privada Domingo Savio (UPDS) — Sede Potosí |
|  |   dor.jpg     |   Diseño y desarrollo web · Barbería El Filo Imperial    |
|  |  (ratio 1:1)  |   [ LinkedIn → linkedin.com/in/elias-quentasi-... ]      |
|  +---------------+                                                          |
+-----------------------------------------------------------------------------+
```
- **Datos exactos obligatorios (Constitución §5.3):**
  - Nombre: **Elias Quentasi Tito Mendoza**
  - Formación: **Estudiante de Ingeniería de Sistemas — Universidad Privada Domingo Savio (UPDS), Sede Potosí**
  - Enlace LinkedIn (con `target="_blank" rel="noopener noreferrer"`): `https://www.linkedin.com/in/elias-quentasi-tito-mendoza`
  - Fotografía local: `src="/desarrollador.jpg"` con `object-cover object-top` y `alt="Retrato formal de Elias Quentasi Tito Mendoza"`.
- **Manejo temporal de activo faltante (H-3 en `spec.md`):** en caso de que el archivo `/desarrollador.jpg` no haya sido cargado todavía en una prueba temprana, `onError` muestra un avatar monograma elegante (`EQ`) en carbón/latón (sin icono roto del navegador ni imagen ajena de Internet). Para dar por cerrado el despliegue final (`SPEC-005`), la foto real local es **obligatoria**.

---

## 6. Criterios de Aceptación Verificables (`SPEC-004`)

- [ ] **CA-004.1:** El proyecto usa exclusivamente React + Vite + Tailwind CSS en JS/JSX (sin archivos `.ts`/`.tsx`).
- [ ] **CA-004.2:** La interfaz aplica fielmente los 6 colores exactos de la constitución (`#121417`, `#1C2026`, `#C5A059`, `#F4EFE6`, `#8B2635`, `#1E3A5F`).
- [ ] **CA-004.3:** El catálogo muestra únicamente los 3 servicios oficiales con precios `35 Bs`, `30 Bs` y `60 Bs` y duraciones `1 h`, `1 h` y `2 h consecutivas`.
- [ ] **CA-004.4:** `public/promo.mp4` (copiado desde `gemini_generated_video.mp4`) se visualiza en formato vertical `9:16` sin `autoplay` con audio (inicia `muted` o en pausa) y ofrece controles accesibles.
- [ ] **CA-004.5:** `public/jingle.mp3` (copiado desde `el_filo_imperial.mp3`) se reproduce únicamente tras clic explícito del usuario y nunca en `autoplay`.
- [ ] **CA-004.6:** Activar el audio del video pausa el jingle y reproducir el jingle silencia/pausa el audio del video.
- [ ] **CA-004.7:** El enlace de query string `/?tab=gestionar&codigo=EFI-XXXXXX` prellena únicamente el código y exige ingresar el correo antes de mostrar datos.
- [ ] **CA-004.8:** La sección `DeveloperProfile` muestra el nombre completo, UPDS Sede Potosí, enlace funcional a LinkedIn y la fotografía formal local `/desarrollador.jpg`.
- [ ] **CA-004.9:** Diseño totalmente usable sin desbordamiento horizontal en `360 px`, `768 px` y `1280 px+`.
- [ ] **CA-004.10:** Ninguna función de interfaz renderiza HTML sin escapar ni expone mensajes crudos de servidor.
