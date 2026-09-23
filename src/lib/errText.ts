// Превращает ошибку tRPC/zod (в т.ч. сырой JSON валидации) в человекочитаемый текст
export function errText(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  const t = msg.trim();
  if (t.startsWith('[') || t.startsWith('{')) {
    try {
      const parsed = JSON.parse(t);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      const msgs = arr.map((x) => (x && typeof x.message === 'string' ? x.message : '')).filter(Boolean);
      if (msgs.length) return msgs.join('. ');
    } catch { /* не JSON — возвращаем как есть */ }
  }
  return msg;
}
