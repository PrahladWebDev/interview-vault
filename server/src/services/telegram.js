import { ApiError } from '../utils/ApiError.js';

const BASE = process.env.TELEGRAM_API_URL || 'https://api.telegram.org'; // changed only in tests
export const telegramReady = () => !!(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_BOT_USERNAME);

async function call(method, body) {
  let data;
  try {
    const res = await fetch(`${BASE}/bot${process.env.TELEGRAM_BOT_TOKEN}/${method}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(10000),
    });
    data = await res.json();
  } catch {
    throw new ApiError(502, 'Telegram could not be reached. Try again in a minute.');
  }
  if (!data.ok) throw new ApiError(502, `Telegram: ${data.description || 'the message was refused'}`);
  return data.result;
}

export const sendTelegram = (chatId, text) => call('sendMessage', { chat_id: chatId, text });

// The person opened t.me/<bot>?start=<code> and pressed Start; find that message
export async function findChatByCode(code) {
  const updates = await call('getUpdates', { limit: 100, allowed_updates: ['message'] });
  const hit = updates.reverse().find((u) => u.message?.text === `/start ${code}`);
  return hit ? String(hit.message.chat.id) : null;
}
