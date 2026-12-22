// Netlify Function: Puente gratuito hacia Google Gemini API
// GEMINI_API_KEY vive EXCLUSIVAMENTE en el servidor (nunca prefijo VITE_).

const FALLBACK_MESSAGE =
  'El asistente está descansando un momento. Puedes reservar directamente desde la sección de Reservas o consultar nuestro catálogo.';

function getPotosiNowLabel() {
  const now = new Date();
  const dateStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/La_Paz',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const fullLabel = new Intl.DateTimeFormat('es-BO', {
    timeZone: 'America/La_Paz',
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(now);
  return { dateStr, fullLabel };
}

async function fetchAvailability(fecha, servicioSlug) {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) {
    return { ok: false, error: 'Disponibilidad en tiempo real no configurada.' };
  }

  const res = await fetch(`${supabaseUrl}/rest/v1/rpc/consultar_disponibilidad`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
    },
    body: JSON.stringify({
      p_fecha: fecha,
      p_servicio_slug: servicioSlug,
    }),
  });
  if (!res.ok) {
    return { ok: false, error: 'No se pudo consultar la disponibilidad.' };
  }
  return res.json();
}

async function callGeminiWithRetry(apiKey, primaryModel, payload) {
  const modelsToTry = [primaryModel, 'gemini-3.5-flash-lite'].filter(
    (m, i, arr) => m && arr.indexOf(m) === i
  );
  const delays = [600, 1200];

  for (const currentModel of modelsToTry) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${currentModel}:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;

    for (let attempt = 0; attempt <= delays.length; attempt++) {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) return { res, model: currentModel };

      // Si es pico temporal (503 o 429) y quedan reintentos, espera y vuelve a intentar
      if ((res.status === 503 || res.status === 429) && attempt < delays.length) {
        await new Promise((r) => setTimeout(r, delays[attempt]));
        continue;
      }

      // Si sigue fallando, pasa al siguiente modelo de respaldo
      if (
        currentModel !== modelsToTry[modelsToTry.length - 1] &&
        (res.status === 503 || res.status === 429 || res.status === 404)
      ) {
        console.warn(`Modelo ${currentModel} devolvió ${res.status}, probando respaldo...`);
        break;
      }

      return { res, model: currentModel };
    }
  }
}

export async function handler(event) {
  const headers = {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  };

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({
        ok: false,
        error: { code: 'METHOD_NOT_ALLOWED', message: 'Método no permitido.' },
      }),
    };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({
        ok: false,
        error: { code: 'INVALID_INPUT', message: 'Solicitud inválida.' },
      }),
    };
  }

  const message = String(body.message || '').trim();
  if (!message || message.length > 600) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({
        ok: false,
        error: {
          code: 'INVALID_INPUT',
          message: 'Escribe un mensaje de entre 1 y 600 caracteres.',
        },
      }),
    };
  }

  if (!apiKey) {
    console.error('Missing GEMINI_API_KEY in environment');
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        ok: false,
        error: { code: 'AI_UNAVAILABLE', message: FALLBACK_MESSAGE },
      }),
    };
  }

  const { dateStr, fullLabel } = getPotosiNowLabel();
  const systemInstruction = `Eres el asistente virtual oficial de "Barbería El Filo Imperial" en Potosí, Bolivia (Calle Hoyos #142, Centro Histórico).
Fecha y hora actual en Potosí (America/La_Paz, UTC-4): ${fullLabel} (${dateStr}).

CATÁLOGO CERRADO (NO inventes otros servicios ni precios):
1. Corte de cabello (slug: "corte-cabello") — 35 Bs — 1 hora (1 bloque). Corte clásico a tijera o degradados (fades).
2. Arreglo y ritual de barba (slug: "arreglo-barba") — 30 Bs — 1 hora (1 bloque). Navaja libre, toalla caliente, vapor de ozono y aceites naturales.
3. Paquete Imperial (slug: "paquete-imperial") — 60 Bs — 2 horas (2 bloques consecutivos). Cuidado integral (corte + ritual de barba).

REGLAS:
- Atención: lunes a sábado de 09:00 a 19:00 hrs en bloques de 1 hora. Último inicio: 18:00 (1 h) o 17:00 (Paquete Imperial). Domingos cerrado.
- Sillón único exclusivo.
- Reservas 100% gratuitas en línea, sin tarjeta ni pagos anticipados. El pago se realiza en el local (efectivo o transferencia QR).
- Para consultar, reprogramar o cancelar una cita, el cliente usa la sección "Gestionar mi cita" con su código EFI-XXXXXX y correo.
- No solicites contraseñas ni datos personales innecesarios en el chat.
- Responde en español, de forma cálida, breve y clara.
- Cuando el usuario pregunte por disponibilidad de un día/servicio, usa la herramienta consultar_disponibilidad.`;

  const history = Array.isArray(body.history) ? body.history.slice(-10) : [];
  const contents = history
    .filter((h) => h && typeof h.content === 'string')
    .map((h) => ({
      role: h.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: h.content.slice(0, 600) }],
    }));
  contents.push({ role: 'user', parts: [{ text: message }] });

  const tools = [
    {
      functionDeclarations: [
        {
          name: 'consultar_disponibilidad',
          description:
            'Consulta los horarios reales disponibles en Supabase para una fecha (YYYY-MM-DD) y un servicio del catálogo cerrado.',
          parameters: {
            type: 'OBJECT',
            properties: {
              fecha: {
                type: 'STRING',
                description: 'Fecha en formato YYYY-MM-DD (America/La_Paz).',
              },
              servicio_slug: {
                type: 'STRING',
                enum: ['corte-cabello', 'arreglo-barba', 'paquete-imperial'],
                description: 'Slug exacto del servicio.',
              },
            },
            required: ['fecha', 'servicio_slug'],
          },
        },
      ],
    },
  ];

  try {
    const { res: firstRes, model: usedModel } = await callGeminiWithRetry(apiKey, model, {
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents,
      tools,
      generationConfig: { temperature: 0.4, maxOutputTokens: 450 },
    });

    if (!firstRes.ok) {
      const errText = await firstRes.text();
      console.error('Gemini firstRes error:', firstRes.status, 'Model:', usedModel, 'Body:', errText);
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          ok: false,
          error: { code: 'AI_UNAVAILABLE', message: FALLBACK_MESSAGE },
        }),
      };
    }

    const firstJson = await firstRes.json();
    const firstParts = firstJson?.candidates?.[0]?.content?.parts || [];
    const fnCall = firstParts.find((p) => p.functionCall)?.functionCall;

    let replyText = '';
    let usedAvailabilityCheck = false;
    let suggestedAction = {
      type: 'none',
      servicio_slug: null,
      fecha: null,
      hora_inicio: null,
      available_slots: [],
    };

    if (fnCall && fnCall.name === 'consultar_disponibilidad') {
      usedAvailabilityCheck = true;
      const fecha = fnCall.args?.fecha || dateStr;
      const servicioSlug = fnCall.args?.servicio_slug || 'corte-cabello';
      const availability = await fetchAvailability(fecha, servicioSlug);

      const availableSlots =
        availability?.ok && !availability?.data?.cerrado
          ? (availability.data.bloques || [])
            .filter((b) => b.disponible)
            .map((b) => b.hora_inicio)
          : [];

      suggestedAction = {
        type: 'open_booking',
        servicio_slug: servicioSlug,
        fecha,
        hora_inicio: null,
        available_slots: availableSlots,
      };

      const secondContents = [
        ...contents,
        { role: 'model', parts: firstParts },
        {
          role: 'user',
          parts: [
            {
              functionResponse: {
                name: 'consultar_disponibilidad',
                response: { result: availability },
              },
            },
          ],
        },
      ];

      const { res: secondRes } = await callGeminiWithRetry(apiKey, usedModel, {
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: secondContents,
        generationConfig: { temperature: 0.4, maxOutputTokens: 450 },
      });

      if (secondRes.ok) {
        const secondJson = await secondRes.json();
        replyText =
          secondJson?.candidates?.[0]?.content?.parts
            ?.map((p) => p.text || '')
            .join('')
            .trim() || '';
      }
    } else {
      replyText = firstParts
        .map((p) => p.text || '')
        .join('')
        .trim();
    }

    if (!replyText) {
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          ok: false,
          error: { code: 'AI_UNAVAILABLE', message: FALLBACK_MESSAGE },
        }),
      };
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        ok: true,
        reply: replyText,
        suggested_action: suggestedAction,
        used_availability_check: usedAvailabilityCheck,
        quick_replies: usedAvailabilityCheck
          ? suggestedAction.available_slots.slice(0, 3).map((s) => `Reservar a las ${s}`)
          : ['Ver precios', '¿Hay hora hoy?', 'Gestionar mi cita'],
      }),
    };
  } catch (err) {
    console.error('Chat handler exception:', err);
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        ok: false,
        error: { code: 'AI_UNAVAILABLE', message: FALLBACK_MESSAGE },
      }),
    };
  }
}
