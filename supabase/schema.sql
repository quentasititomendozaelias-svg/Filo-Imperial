-- ============================================================================
-- Barbería El Filo Imperial — Esquema Supabase PostgreSQL + RLS + RPCs
-- Fuente: specs/SPEC-001-db-y-catalogo.md y specs/SPEC-002-reservas-y-gestion.md
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Tabla: public.servicios (Catálogo cerrado inmutable)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.servicios (
  id BIGSERIAL PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL CHECK (slug IN ('corte-cabello', 'arreglo-barba', 'paquete-imperial')),
  nombre TEXT NOT NULL,
  descripcion TEXT NOT NULL,
  precio_bs INTEGER NOT NULL CHECK (precio_bs > 0),
  duracion_min INTEGER NOT NULL CHECK (duracion_min IN (60, 120)),
  bloques_requeridos INTEGER NOT NULL CHECK (bloques_requeridos IN (1, 2)),
  orden INTEGER NOT NULL DEFAULT 1,
  activo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (
    (duracion_min = 60 AND bloques_requeridos = 1) OR
    (duracion_min = 120 AND bloques_requeridos = 2)
  )
);

INSERT INTO public.servicios (slug, nombre, descripcion, precio_bs, duracion_min, bloques_requeridos, orden, activo)
VALUES
  ('corte-cabello', 'Corte de cabello', 'Corte clásico a tijera o degradados (fades)', 35, 60, 1, 1, true),
  ('arreglo-barba', 'Arreglo y ritual de barba', 'Navaja libre, toalla caliente, vapor de ozono y aceites naturales', 30, 60, 1, 2, true),
  ('paquete-imperial', 'Paquete Imperial', 'Cuidado integral (corte + ritual de barba)', 60, 120, 2, 3, true)
ON CONFLICT (slug) DO UPDATE SET
  nombre = EXCLUDED.nombre,
  descripcion = EXCLUDED.descripcion,
  precio_bs = EXCLUDED.precio_bs,
  duracion_min = EXCLUDED.duracion_min,
  bloques_requeridos = EXCLUDED.bloques_requeridos,
  orden = EXCLUDED.orden,
  activo = EXCLUDED.activo;

-- ----------------------------------------------------------------------------
-- 2. Tabla: public.reservas
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reservas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo_reserva TEXT UNIQUE NOT NULL CHECK (codigo_reserva ~ '^EFI-[A-HJ-NP-Z2-9]{6}$'),
  servicio_id BIGINT NOT NULL REFERENCES public.servicios(id),
  servicio_slug TEXT NOT NULL,
  servicio_nombre TEXT NOT NULL,
  precio_bs INTEGER NOT NULL CHECK (precio_bs > 0),
  bloques_requeridos INTEGER NOT NULL CHECK (bloques_requeridos IN (1, 2)),
  fecha DATE NOT NULL,
  hora_inicio TIME NOT NULL,
  hora_fin TIME NOT NULL,
  cliente_nombre TEXT NOT NULL CHECK (char_length(trim(cliente_nombre)) BETWEEN 2 AND 100),
  cliente_email TEXT NOT NULL CHECK (char_length(trim(cliente_email)) BETWEEN 5 AND 120),
  cliente_telefono TEXT NULL CHECK (cliente_telefono IS NULL OR char_length(cliente_telefono) BETWEEN 7 AND 20),
  notas TEXT NULL CHECK (notas IS NULL OR char_length(notas) <= 300),
  metodo_pago_local TEXT NOT NULL DEFAULT 'en_local' CHECK (metodo_pago_local IN ('en_local', 'efectivo', 'qr')),
  estado TEXT NOT NULL DEFAULT 'confirmada' CHECK (estado IN ('confirmada', 'cancelada')),
  ultima_accion TEXT NOT NULL DEFAULT 'creada' CHECK (ultima_accion IN ('creada', 'reprogramada', 'cancelada')),
  reprogramaciones_count INTEGER NOT NULL DEFAULT 0 CHECK (reprogramaciones_count >= 0),
  motivo_cancelacion TEXT NULL CHECK (motivo_cancelacion IS NULL OR char_length(motivo_cancelacion) <= 250),
  cancelada_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reservas_codigo_email ON public.reservas (codigo_reserva, cliente_email);
CREATE INDEX IF NOT EXISTS idx_reservas_fecha_estado ON public.reservas (fecha, estado);

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_reservas_updated_at ON public.reservas;
CREATE TRIGGER trg_reservas_updated_at
  BEFORE UPDATE ON public.reservas
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. Tabla: public.reservas_bloques (Bloqueo atómico de sillón único)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reservas_bloques (
  fecha DATE NOT NULL,
  hora_inicio TIME NOT NULL,
  reserva_id UUID NOT NULL REFERENCES public.reservas(id) ON DELETE CASCADE,
  PRIMARY KEY (fecha, hora_inicio)
);

-- ----------------------------------------------------------------------------
-- 4. Row Level Security (RLS)
-- ----------------------------------------------------------------------------
ALTER TABLE public.servicios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservas_bloques ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS servicios_select_activos ON public.servicios;
CREATE POLICY servicios_select_activos
  ON public.servicios
  FOR SELECT
  TO anon, authenticated
  USING (activo = true);

REVOKE ALL ON TABLE public.reservas FROM anon, authenticated;
REVOKE ALL ON TABLE public.reservas_bloques FROM anon, authenticated;
GRANT SELECT ON TABLE public.servicios TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 5. Helper interno: generador de código EFI-XXXXXX
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._generar_codigo_reserva()
RETURNS TEXT
LANGUAGE plpgsql
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_alphabet CONSTANT TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes BYTEA := gen_random_bytes(6);
  v_code TEXT := 'EFI-';
  v_idx INTEGER;
BEGIN
  FOR i IN 0..5 LOOP
    v_idx := (get_byte(v_bytes, i) % 32) + 1;
    v_code := v_code || substr(v_alphabet, v_idx, 1);
  END LOOP;
  RETURN v_code;
END;
$$;

REVOKE ALL ON FUNCTION public._generar_codigo_reserva() FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 6. RPC: consultar_disponibilidad (pública, cero PII)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.consultar_disponibilidad(
  p_fecha DATE,
  p_servicio_slug TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_serv public.servicios%ROWTYPE;
  v_now TIMESTAMP := (now() AT TIME ZONE 'America/La_Paz');
  v_today DATE := v_now::DATE;
  v_now_time TIME := v_now::TIME;
  v_bloques JSONB := '[]'::JSONB;
  v_hour INTEGER;
  v_h TIME;
  v_h_next TIME;
  v_occ1 BOOLEAN;
  v_occ2 BOOLEAN;
  v_estado TEXT;
  v_disp BOOLEAN;
BEGIN
  SELECT * INTO v_serv FROM public.servicios WHERE slug = p_servicio_slug AND activo = true;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
      'code', 'INVALID_SERVICE',
      'message', 'El servicio seleccionado no está disponible. Elige una opción del catálogo oficial.'
    ));
  END IF;

  IF p_fecha IS NULL OR p_fecha < v_today OR p_fecha > (v_today + 60) THEN
    RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
      'code', 'OUT_OF_RANGE_DATE',
      'message', 'Selecciona una fecha disponible a partir de hoy (hasta 60 días hacia adelante).'
    ));
  END IF;

  IF EXTRACT(ISODOW FROM p_fecha) = 7 THEN
    RETURN jsonb_build_object('ok', true, 'data', jsonb_build_object(
      'fecha', to_char(p_fecha, 'YYYY-MM-DD'),
      'zona_horaria', 'America/La_Paz',
      'cerrado', true,
      'servicio_slug', v_serv.slug,
      'bloques_requeridos', v_serv.bloques_requeridos,
      'bloques', '[]'::JSONB
    ));
  END IF;

  FOR v_hour IN 9..18 LOOP
    v_h := make_time(v_hour, 0, 0);
    v_h_next := make_time(v_hour + 1, 0, 0);

    SELECT EXISTS (
      SELECT 1 FROM public.reservas_bloques WHERE fecha = p_fecha AND hora_inicio = v_h
    ) INTO v_occ1;

    v_estado := 'disponible';
    v_disp := true;

    IF p_fecha = v_today AND v_h <= v_now_time THEN
      v_estado := 'pasado';
      v_disp := false;
    ELSIF v_serv.bloques_requeridos = 1 THEN
      IF v_occ1 THEN
        v_estado := 'ocupado';
        v_disp := false;
      END IF;
    ELSE
      IF v_hour = 18 THEN
        v_estado := 'fuera_de_rango';
        v_disp := false;
      ELSIF v_occ1 THEN
        v_estado := 'ocupado';
        v_disp := false;
      ELSE
        SELECT EXISTS (
          SELECT 1 FROM public.reservas_bloques WHERE fecha = p_fecha AND hora_inicio = v_h_next
        ) INTO v_occ2;
        IF v_occ2 THEN
          v_estado := 'bloque_consecutivo_ocupado';
          v_disp := false;
        END IF;
      END IF;
    END IF;

    v_bloques := v_bloques || jsonb_build_array(jsonb_build_object(
      'hora_inicio', to_char(v_h, 'HH24:MI'),
      'hora_fin', to_char(v_h + (v_serv.bloques_requeridos * interval '1 hour'), 'HH24:MI'),
      'estado', v_estado,
      'disponible', v_disp
    ));
  END LOOP;

  RETURN jsonb_build_object('ok', true, 'data', jsonb_build_object(
    'fecha', to_char(p_fecha, 'YYYY-MM-DD'),
    'zona_horaria', 'America/La_Paz',
    'cerrado', false,
    'servicio_slug', v_serv.slug,
    'bloques_requeridos', v_serv.bloques_requeridos,
    'bloques', v_bloques
  ));
END;
$$;

-- ----------------------------------------------------------------------------
-- 7. RPC: crear_reserva (atómica anti double-booking)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.crear_reserva(
  p_servicio_slug TEXT,
  p_fecha DATE,
  p_hora_inicio TEXT,
  p_cliente_nombre TEXT,
  p_cliente_email TEXT,
  p_cliente_telefono TEXT DEFAULT NULL,
  p_notas TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_serv public.servicios%ROWTYPE;
  v_now TIMESTAMP := (now() AT TIME ZONE 'America/La_Paz');
  v_today DATE := v_now::DATE;
  v_now_time TIME := v_now::TIME;
  v_hora TIME;
  v_hora_fin TIME;
  v_nombre TEXT := trim(coalesce(p_cliente_nombre, ''));
  v_email TEXT := lower(trim(coalesce(p_cliente_email, '')));
  v_tel TEXT := nullif(trim(coalesce(p_cliente_telefono, '')), '');
  v_notas TEXT := nullif(trim(coalesce(p_notas, '')), '');
  v_codigo TEXT;
  v_res public.reservas%ROWTYPE;
  v_intentos INTEGER := 0;
BEGIN
  SELECT * INTO v_serv FROM public.servicios WHERE slug = p_servicio_slug AND activo = true;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
      'code', 'INVALID_SERVICE',
      'message', 'El servicio seleccionado no está disponible. Elige una opción del catálogo oficial.'
    ));
  END IF;

  IF p_fecha IS NULL OR p_fecha < v_today OR p_fecha > (v_today + 60) THEN
    RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
      'code', 'OUT_OF_RANGE_DATE',
      'message', 'Selecciona una fecha disponible a partir de hoy (hasta 60 días hacia adelante).'
    ));
  END IF;

  IF EXTRACT(ISODOW FROM p_fecha) = 7 THEN
    RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
      'code', 'CLOSED_DAY',
      'message', 'Los domingos permanecemos cerrados. Por favor elige una fecha de lunes a sábado.'
    ));
  END IF;

  IF p_hora_inicio IS NULL OR p_hora_inicio !~ '^(09|1[0-8]):00$' THEN
    RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
      'code', 'OUT_OF_HOURS',
      'message', 'Nuestro horario de atención es de lunes a sábado, de 09:00 a 19:00 hrs, en bloques de 1 hora.'
    ));
  END IF;

  v_hora := p_hora_inicio::TIME;
  IF v_serv.bloques_requeridos = 2 AND v_hora >= '18:00:00'::TIME THEN
    RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
      'code', 'IMPERIAL_LAST_SLOT',
      'message', 'El Paquete Imperial dura 2 horas consecutivas. El último horario de inicio disponible es las 17:00.'
    ));
  END IF;

  IF p_fecha = v_today AND v_hora <= v_now_time THEN
    RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
      'code', 'PAST_TIME_SLOT',
      'message', 'Ese horario ya pasó. Por favor selecciona un bloque disponible más adelante.'
    ));
  END IF;

  IF char_length(v_nombre) < 2 OR char_length(v_nombre) > 100 THEN
    RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
      'code', 'INVALID_INPUT',
      'message', 'Ingresa tu nombre completo (entre 2 y 100 caracteres).'
    ));
  END IF;

  IF v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' OR char_length(v_email) > 120 THEN
    RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
      'code', 'INVALID_INPUT',
      'message', 'Ingresa un correo electrónico válido para recibir tu confirmación.'
    ));
  END IF;

  IF v_tel IS NOT NULL AND (v_tel !~ '^[0-9+\-\s]{7,20}$') THEN
    RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
      'code', 'INVALID_INPUT',
      'message', 'El teléfono ingresado no tiene un formato válido.'
    ));
  END IF;

  IF v_notas IS NOT NULL AND char_length(v_notas) > 300 THEN
    RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
      'code', 'INVALID_INPUT',
      'message', 'Las notas no pueden superar los 300 caracteres.'
    ));
  END IF;

  v_hora_fin := v_hora + (v_serv.bloques_requeridos * interval '1 hour');

  LOOP
    v_intentos := v_intentos + 1;
    v_codigo := public._generar_codigo_reserva();
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.reservas WHERE codigo_reserva = v_codigo) OR v_intentos >= 5;
  END LOOP;

  BEGIN
    INSERT INTO public.reservas (
      codigo_reserva, servicio_id, servicio_slug, servicio_nombre, precio_bs, bloques_requeridos,
      fecha, hora_inicio, hora_fin, cliente_nombre, cliente_email, cliente_telefono, notas,
      estado, ultima_accion
    ) VALUES (
      v_codigo, v_serv.id, v_serv.slug, v_serv.nombre, v_serv.precio_bs, v_serv.bloques_requeridos,
      p_fecha, v_hora, v_hora_fin, v_nombre, v_email, v_tel, v_notas,
      'confirmada', 'creada'
    )
    RETURNING * INTO v_res;

    INSERT INTO public.reservas_bloques (fecha, hora_inicio, reserva_id)
    VALUES (p_fecha, v_hora, v_res.id);

    IF v_serv.bloques_requeridos = 2 THEN
      INSERT INTO public.reservas_bloques (fecha, hora_inicio, reserva_id)
      VALUES (p_fecha, v_hora + interval '1 hour', v_res.id);
    END IF;
  EXCEPTION
    WHEN unique_violation THEN
      RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
        'code', 'SLOT_UNAVAILABLE',
        'message', 'Ese horario acaba de ser reservado. Por favor elige otro bloque disponible.'
      ));
    WHEN OTHERS THEN
      RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
        'code', 'INTERNAL_ERROR',
        'message', 'Ocurrió un inconveniente temporal al procesar tu solicitud. Inténtalo de nuevo en unos momentos.'
      ));
  END;

  RETURN jsonb_build_object('ok', true, 'data', jsonb_build_object(
    'codigo_reserva', v_res.codigo_reserva,
    'estado', v_res.estado,
    'ultima_accion', v_res.ultima_accion,
    'servicio', jsonb_build_object(
      'slug', v_serv.slug,
      'nombre', v_serv.nombre,
      'precio_bs', v_serv.precio_bs,
      'duracion_min', v_serv.duracion_min,
      'bloques_requeridos', v_serv.bloques_requeridos
    ),
    'fecha', to_char(v_res.fecha, 'YYYY-MM-DD'),
    'hora_inicio', to_char(v_res.hora_inicio, 'HH24:MI'),
    'hora_fin', to_char(v_res.hora_fin, 'HH24:MI'),
    'cliente_nombre', v_res.cliente_nombre,
    'cliente_email', v_res.cliente_email,
    'cliente_telefono', v_res.cliente_telefono,
    'notas', v_res.notas,
    'reprogramaciones_count', v_res.reprogramaciones_count,
    'pago', 'Presencial en local (efectivo o transferencia QR). Sin pago anticipado.',
    'direccion', 'Calle Hoyos #142, Centro Histórico, Potosí, Bolivia',
    'created_at', v_res.created_at
  ));
END;
$$;

-- ----------------------------------------------------------------------------
-- 8. RPC: consultar_reserva (código + correo exactos)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.consultar_reserva(
  p_codigo_reserva TEXT,
  p_cliente_email TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_code TEXT := upper(trim(coalesce(p_codigo_reserva, '')));
  v_email TEXT := lower(trim(coalesce(p_cliente_email, '')));
  v_res public.reservas%ROWTYPE;
  v_serv public.servicios%ROWTYPE;
  v_now TIMESTAMP := (now() AT TIME ZONE 'America/La_Paz');
  v_puede_modificar BOOLEAN;
BEGIN
  IF v_code !~ '^EFI-[A-HJ-NP-Z2-9]{6}$' OR v_email = '' THEN
    RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
      'code', 'RESERVATION_NOT_FOUND',
      'message', 'No encontramos una reserva que coincida con ese código y correo electrónico. Verifica ambos datos.'
    ));
  END IF;

  SELECT * INTO v_res
  FROM public.reservas
  WHERE codigo_reserva = v_code AND cliente_email = v_email;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
      'code', 'RESERVATION_NOT_FOUND',
      'message', 'No encontramos una reserva que coincida con ese código y correo electrónico. Verifica ambos datos.'
    ));
  END IF;

  SELECT * INTO v_serv FROM public.servicios WHERE id = v_res.servicio_id;
  v_puede_modificar := (v_res.estado = 'confirmada') AND ((v_res.fecha + v_res.hora_inicio) > v_now);

  RETURN jsonb_build_object('ok', true, 'data', jsonb_build_object(
    'codigo_reserva', v_res.codigo_reserva,
    'estado', v_res.estado,
    'ultima_accion', v_res.ultima_accion,
    'servicio', jsonb_build_object(
      'slug', v_res.servicio_slug,
      'nombre', v_res.servicio_nombre,
      'precio_bs', v_res.precio_bs,
      'duracion_min', COALESCE(v_serv.duracion_min, v_res.bloques_requeridos * 60),
      'bloques_requeridos', v_res.bloques_requeridos
    ),
    'fecha', to_char(v_res.fecha, 'YYYY-MM-DD'),
    'hora_inicio', to_char(v_res.hora_inicio, 'HH24:MI'),
    'hora_fin', to_char(v_res.hora_fin, 'HH24:MI'),
    'cliente_nombre', v_res.cliente_nombre,
    'cliente_email', v_res.cliente_email,
    'cliente_telefono', v_res.cliente_telefono,
    'notas', v_res.notas,
    'reprogramaciones_count', v_res.reprogramaciones_count,
    'motivo_cancelacion', v_res.motivo_cancelacion,
    'cancelada_at', v_res.cancelada_at,
    'puede_modificar', v_puede_modificar,
    'pago', 'Presencial en local (efectivo o transferencia QR). Sin pago anticipado.',
    'direccion', 'Calle Hoyos #142, Centro Histórico, Potosí, Bolivia',
    'created_at', v_res.created_at
  ));
END;
$$;

-- ----------------------------------------------------------------------------
-- 9. RPC: reprogramar_reserva (atómica, permite solapar bloques propios)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reprogramar_reserva(
  p_codigo_reserva TEXT,
  p_cliente_email TEXT,
  p_nueva_fecha DATE,
  p_nueva_hora_inicio TEXT,
  p_nuevo_servicio_slug TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_code TEXT := upper(trim(coalesce(p_codigo_reserva, '')));
  v_email TEXT := lower(trim(coalesce(p_cliente_email, '')));
  v_res public.reservas%ROWTYPE;
  v_serv public.servicios%ROWTYPE;
  v_now TIMESTAMP := (now() AT TIME ZONE 'America/La_Paz');
  v_today DATE := v_now::DATE;
  v_now_time TIME := v_now::TIME;
  v_hora TIME;
  v_hora_fin TIME;
  v_anterior JSONB;
  v_target_slug TEXT;
BEGIN
  SELECT * INTO v_res
  FROM public.reservas
  WHERE codigo_reserva = v_code AND cliente_email = v_email
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
      'code', 'RESERVATION_NOT_FOUND',
      'message', 'No encontramos una reserva que coincida con ese código y correo electrónico. Verifica ambos datos.'
    ));
  END IF;

  IF v_res.estado = 'cancelada' THEN
    RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
      'code', 'ALREADY_CANCELLED',
      'message', 'Esta reserva ya fue cancelada anteriormente. Si deseas venir, agenda una nueva cita.'
    ));
  END IF;

  IF (v_res.fecha + v_res.hora_inicio) <= v_now THEN
    RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
      'code', 'PAST_RESERVATION',
      'message', 'No es posible modificar una cita cuya fecha y hora ya pasaron.'
    ));
  END IF;

  v_target_slug := COALESCE(nullif(trim(coalesce(p_nuevo_servicio_slug, '')), ''), v_res.servicio_slug);
  SELECT * INTO v_serv FROM public.servicios WHERE slug = v_target_slug AND activo = true;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
      'code', 'INVALID_SERVICE',
      'message', 'El servicio seleccionado no está disponible. Elige una opción del catálogo oficial.'
    ));
  END IF;

  IF p_nueva_fecha IS NULL OR p_nueva_fecha < v_today OR p_nueva_fecha > (v_today + 60) THEN
    RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
      'code', 'OUT_OF_RANGE_DATE',
      'message', 'Selecciona una fecha disponible a partir de hoy (hasta 60 días hacia adelante).'
    ));
  END IF;

  IF EXTRACT(ISODOW FROM p_nueva_fecha) = 7 THEN
    RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
      'code', 'CLOSED_DAY',
      'message', 'Los domingos permanecemos cerrados. Por favor elige una fecha de lunes a sábado.'
    ));
  END IF;

  IF p_nueva_hora_inicio IS NULL OR p_nueva_hora_inicio !~ '^(09|1[0-8]):00$' THEN
    RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
      'code', 'OUT_OF_HOURS',
      'message', 'Nuestro horario de atención es de lunes a sábado, de 09:00 a 19:00 hrs, en bloques de 1 hora.'
    ));
  END IF;

  v_hora := p_nueva_hora_inicio::TIME;
  IF v_serv.bloques_requeridos = 2 AND v_hora >= '18:00:00'::TIME THEN
    RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
      'code', 'IMPERIAL_LAST_SLOT',
      'message', 'El Paquete Imperial dura 2 horas consecutivas. El último horario de inicio disponible es las 17:00.'
    ));
  END IF;

  IF p_nueva_fecha = v_today AND v_hora <= v_now_time THEN
    RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
      'code', 'PAST_TIME_SLOT',
      'message', 'Ese horario ya pasó. Por favor selecciona un bloque disponible más adelante.'
    ));
  END IF;

  IF p_nueva_fecha = v_res.fecha AND v_hora = v_res.hora_inicio AND v_serv.slug = v_res.servicio_slug THEN
    RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
      'code', 'SAME_SLOT',
      'message', 'Tu cita ya está agendada para esa misma fecha, hora y servicio.'
    ));
  END IF;

  v_anterior := jsonb_build_object(
    'fecha', to_char(v_res.fecha, 'YYYY-MM-DD'),
    'hora_inicio', to_char(v_res.hora_inicio, 'HH24:MI'),
    'hora_fin', to_char(v_res.hora_fin, 'HH24:MI'),
    'servicio_nombre', v_res.servicio_nombre,
    'precio_bs', v_res.precio_bs
  );

  v_hora_fin := v_hora + (v_serv.bloques_requeridos * interval '1 hour');

  BEGIN
    DELETE FROM public.reservas_bloques WHERE reserva_id = v_res.id;

    INSERT INTO public.reservas_bloques (fecha, hora_inicio, reserva_id)
    VALUES (p_nueva_fecha, v_hora, v_res.id);

    IF v_serv.bloques_requeridos = 2 THEN
      INSERT INTO public.reservas_bloques (fecha, hora_inicio, reserva_id)
      VALUES (p_nueva_fecha, v_hora + interval '1 hour', v_res.id);
    END IF;

    UPDATE public.reservas SET
      servicio_id = v_serv.id,
      servicio_slug = v_serv.slug,
      servicio_nombre = v_serv.nombre,
      precio_bs = v_serv.precio_bs,
      bloques_requeridos = v_serv.bloques_requeridos,
      fecha = p_nueva_fecha,
      hora_inicio = v_hora,
      hora_fin = v_hora_fin,
      ultima_accion = 'reprogramada',
      reprogramaciones_count = v_res.reprogramaciones_count + 1
    WHERE id = v_res.id
    RETURNING * INTO v_res;
  EXCEPTION
    WHEN unique_violation THEN
      RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
        'code', 'SLOT_UNAVAILABLE',
        'message', 'Ese horario acaba de ser reservado. Por favor elige otro bloque disponible.'
      ));
    WHEN OTHERS THEN
      RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
        'code', 'INTERNAL_ERROR',
        'message', 'Ocurrió un inconveniente temporal al procesar tu solicitud. Inténtalo de nuevo en unos momentos.'
      ));
  END;

  RETURN jsonb_build_object('ok', true, 'data', jsonb_build_object(
    'codigo_reserva', v_res.codigo_reserva,
    'estado', v_res.estado,
    'ultima_accion', v_res.ultima_accion,
    'servicio', jsonb_build_object(
      'slug', v_serv.slug,
      'nombre', v_serv.nombre,
      'precio_bs', v_serv.precio_bs,
      'duracion_min', v_serv.duracion_min,
      'bloques_requeridos', v_serv.bloques_requeridos
    ),
    'fecha', to_char(v_res.fecha, 'YYYY-MM-DD'),
    'hora_inicio', to_char(v_res.hora_inicio, 'HH24:MI'),
    'hora_fin', to_char(v_res.hora_fin, 'HH24:MI'),
    'cliente_nombre', v_res.cliente_nombre,
    'cliente_email', v_res.cliente_email,
    'cliente_telefono', v_res.cliente_telefono,
    'notas', v_res.notas,
    'reprogramaciones_count', v_res.reprogramaciones_count,
    'puede_modificar', true,
    'anterior', v_anterior,
    'pago', 'Presencial en local (efectivo o transferencia QR). Sin pago anticipado.',
    'direccion', 'Calle Hoyos #142, Centro Histórico, Potosí, Bolivia',
    'created_at', v_res.created_at
  ));
END;
$$;

-- ----------------------------------------------------------------------------
-- 10. RPC: cancelar_reserva (libera bloques inmediatamente)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cancelar_reserva(
  p_codigo_reserva TEXT,
  p_cliente_email TEXT,
  p_motivo TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_code TEXT := upper(trim(coalesce(p_codigo_reserva, '')));
  v_email TEXT := lower(trim(coalesce(p_cliente_email, '')));
  v_motivo TEXT := nullif(trim(coalesce(p_motivo, '')), '');
  v_res public.reservas%ROWTYPE;
  v_serv public.servicios%ROWTYPE;
  v_now TIMESTAMP := (now() AT TIME ZONE 'America/La_Paz');
BEGIN
  IF v_motivo IS NOT NULL AND char_length(v_motivo) > 250 THEN
    RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
      'code', 'INVALID_INPUT',
      'message', 'El motivo de cancelación no puede superar los 250 caracteres.'
    ));
  END IF;

  SELECT * INTO v_res
  FROM public.reservas
  WHERE codigo_reserva = v_code AND cliente_email = v_email
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
      'code', 'RESERVATION_NOT_FOUND',
      'message', 'No encontramos una reserva que coincida con ese código y correo electrónico. Verifica ambos datos.'
    ));
  END IF;

  IF v_res.estado = 'cancelada' THEN
    RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
      'code', 'ALREADY_CANCELLED',
      'message', 'Esta reserva ya fue cancelada anteriormente. Si deseas venir, agenda una nueva cita.'
    ));
  END IF;

  IF (v_res.fecha + v_res.hora_inicio) <= v_now THEN
    RETURN jsonb_build_object('ok', false, 'error', jsonb_build_object(
      'code', 'PAST_RESERVATION',
      'message', 'No es posible modificar una cita cuya fecha y hora ya pasaron.'
    ));
  END IF;

  SELECT * INTO v_serv FROM public.servicios WHERE id = v_res.servicio_id;

  DELETE FROM public.reservas_bloques WHERE reserva_id = v_res.id;

  UPDATE public.reservas SET
    estado = 'cancelada',
    ultima_accion = 'cancelada',
    motivo_cancelacion = v_motivo,
    cancelada_at = now()
  WHERE id = v_res.id
  RETURNING * INTO v_res;

  RETURN jsonb_build_object('ok', true, 'data', jsonb_build_object(
    'codigo_reserva', v_res.codigo_reserva,
    'estado', v_res.estado,
    'ultima_accion', v_res.ultima_accion,
    'servicio', jsonb_build_object(
      'slug', v_res.servicio_slug,
      'nombre', v_res.servicio_nombre,
      'precio_bs', v_res.precio_bs,
      'duracion_min', COALESCE(v_serv.duracion_min, v_res.bloques_requeridos * 60),
      'bloques_requeridos', v_res.bloques_requeridos
    ),
    'fecha', to_char(v_res.fecha, 'YYYY-MM-DD'),
    'hora_inicio', to_char(v_res.hora_inicio, 'HH24:MI'),
    'hora_fin', to_char(v_res.hora_fin, 'HH24:MI'),
    'cliente_nombre', v_res.cliente_nombre,
    'cliente_email', v_res.cliente_email,
    'cliente_telefono', v_res.cliente_telefono,
    'notas', v_res.notas,
    'reprogramaciones_count', v_res.reprogramaciones_count,
    'motivo_cancelacion', v_res.motivo_cancelacion,
    'cancelada_at', v_res.cancelada_at,
    'puede_modificar', false,
    'pago', 'Presencial en local (efectivo o transferencia QR). Sin pago anticipado.',
    'direccion', 'Calle Hoyos #142, Centro Histórico, Potosí, Bolivia',
    'created_at', v_res.created_at
  ));
END;
$$;

-- Permisos estrictos sobre RPCs públicas
REVOKE EXECUTE ON FUNCTION public.consultar_disponibilidad(DATE, TEXT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.crear_reserva(TEXT, DATE, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.consultar_reserva(TEXT, TEXT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.reprogramar_reserva(TEXT, TEXT, DATE, TEXT, TEXT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.cancelar_reserva(TEXT, TEXT, TEXT) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.consultar_disponibilidad(DATE, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.crear_reserva(TEXT, DATE, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consultar_reserva(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reprogramar_reserva(TEXT, TEXT, DATE, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cancelar_reserva(TEXT, TEXT, TEXT) TO anon, authenticated;
