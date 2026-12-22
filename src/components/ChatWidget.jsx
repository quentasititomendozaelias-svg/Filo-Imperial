import React, { useEffect, useRef, useState } from 'react';
import { Loader2, MessageSquare, Send, Sparkles, X } from 'lucide-react';
import { sendChatMessage } from '../services/chatService.js';

const INITIAL_MESSAGE = {
  role: 'assistant',
  content:
    '¡Bienvenido a Barbería El Filo Imperial! Puedo ayudarte con precios, horarios, ubicación o consultar disponibilidad real en nuestro sillón único.',
  quick_replies: ['Precios y servicios', '¿Hay hora hoy?', 'Horarios y dirección'],
};

export default function ChatWidget({ selectedServicioSlug, onSuggestedBooking }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  const handleSend = async (rawText) => {
    const text = String(rawText ?? input).trim();
    if (!text || loading) return;

    const userMsg = { role: 'user', content: text };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    const res = await sendChatMessage({
      message: text,
      history: nextHistory.map((m) => ({ role: m.role, content: m.content })),
      context: { selected_servicio_slug: selectedServicioSlug || null, selected_fecha: null },
    });
    setLoading(false);

    if (!res.ok) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.error.message,
          quick_replies: ['Ver catálogo', 'Reservar ahora', 'Gestionar mi cita'],
        },
      ]);
      return;
    }

    setMessages((prev) => [
      ...prev,
      {
        role: 'assistant',
        content: res.reply,
        suggested_action: res.suggested_action,
        quick_replies: res.quick_replies || [],
      },
    ]);
  };

  const handleQuickReply = (chip) => {
    const lower = chip.toLowerCase();
    if (lower === 'ver catálogo') {
      setOpen(false);
      document.getElementById('servicios')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (lower === 'reservar ahora') {
      setOpen(false);
      document.getElementById('reservar')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (lower === 'gestionar mi cita') {
      setOpen(false);
      document.getElementById('gestionar')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    handleSend(chip);
  };

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {open ? (
        <div className="flex h-[500px] max-h-[82vh] w-[calc(100vw-2rem)] max-w-[360px] flex-col overflow-hidden rounded-2xl border border-laton/50 bg-acero shadow-2xl">
          <div className="flex items-center justify-between border-b border-laton/20 bg-carbon px-4 py-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-laton" />
              <div>
                <p className="text-sm font-semibold text-pergamino">Asistente — El Filo Imperial</p>
                <p className="text-[11px] text-pergamino/60">Consultas y disponibilidad real</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Cerrar asistente"
              className="rounded-md p-1 text-pergamino/70 hover:bg-acero hover:text-pergamino"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
            {messages.map((msg, idx) => (
              <div key={idx} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-azul text-pergamino'
                      : 'border border-pergamino/10 bg-carbon text-pergamino/90'
                  }`}
                >
                  {msg.content}
                </div>

                {msg.suggested_action?.type === 'open_booking' &&
                  msg.suggested_action.available_slots?.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {msg.suggested_action.available_slots.slice(0, 6).map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => {
                            onSuggestedBooking?.({
                              servicioSlug: msg.suggested_action.servicio_slug,
                              fecha: msg.suggested_action.fecha,
                              horaInicio: slot,
                            });
                            setOpen(false);
                          }}
                          className="tabular-nums rounded-full border border-laton bg-laton/15 px-2.5 py-1 text-[11px] font-semibold text-laton hover:bg-laton hover:text-carbon"
                        >
                          Reservar {slot}
                        </button>
                      ))}
                    </div>
                  )}

                {msg.role === 'assistant' && msg.quick_replies?.length > 0 && idx === messages.length - 1 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {msg.quick_replies.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => handleQuickReply(chip)}
                        className="rounded-full border border-pergamino/20 bg-acero px-2.5 py-1 text-[11px] text-pergamino/80 hover:border-laton hover:text-laton"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-2 text-xs text-pergamino/65">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-laton" />
                Consultando...
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2 border-t border-laton/20 bg-carbon p-3"
          >
            <input
              type="text"
              maxLength={600}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Escribe tu consulta..."
              className="flex-1 rounded-lg border border-pergamino/15 bg-acero px-3 py-2 text-sm text-pergamino placeholder:text-pergamino/40 focus:border-laton focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Enviar mensaje"
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-laton text-carbon transition hover:brightness-110 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Abrir asistente virtual"
          className="inline-flex items-center gap-2 rounded-full bg-laton px-4 py-3 text-sm font-semibold text-carbon shadow-xl transition hover:brightness-110"
        >
          <MessageSquare className="h-4 w-4" />
          <span>Asistente IA</span>
        </button>
      )}
    </div>
  );
}
