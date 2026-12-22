export async function sendChatMessage({ message, history = [], context = {} }) {
  try {
    const res = await fetch('/.netlify/functions/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        history: history.slice(-10),
        context,
      }),
    });

    const data = await res.json();
    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        error: {
          code: data?.error?.code || 'AI_UNAVAILABLE',
          message:
            data?.error?.message ||
            'El asistente está descansando un momento. Puedes reservar directamente desde la sección de Reservas o consultar nuestro catálogo.',
        },
      };
    }

    return data;
  } catch {
    return {
      ok: false,
      error: {
        code: 'AI_UNAVAILABLE',
        message:
          'El asistente está descansando un momento. Puedes reservar directamente desde la sección de Reservas o consultar nuestro catálogo.',
      },
    };
  }
}
