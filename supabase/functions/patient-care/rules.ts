import { z } from 'npm:zod@3.25.76';
export const ChatSchema = z.object({
  messages: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().min(1).max(4000) })).min(1).max(100),
}).strict().refine(b => b.messages.at(-1)?.role === 'user', 'Send a patient message last.');
export const BookingSchema = z.object({
  full_name: z.string().trim().min(1).max(100),
  phone: z.string().trim().regex(/^\+?[0-9 ()-]{6,30}$/),
  service_id: z.string().uuid(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), time: z.string().regex(/^\d{2}:\d{2}$/),
}).strict();
export type Booking = z.infer<typeof BookingSchema>;
export const DateSchema = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), service_id: z.string().uuid() }).strict();
export function overlaps(start: number, duration: number, otherStart: number, otherDuration: number) {
  return start < otherStart + otherDuration && start + duration > otherStart;
}
export function minutes(time: string) { const [h, m] = time.split(':').map(Number); return h * 60 + m; }
export function availableSlots(date: string, duration: number, hours: { start: string; end: string; days: string[] }, busy: { appointment_time: string; duration_minutes: number }[], now = new Date()) {
  const day = new Date(`${date}T12:00:00+02:00`);
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== date || !hours.days.includes(day.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'Africa/Kigali' }).toLowerCase())) return [];
  if (day.getTime() > now.getTime() + 90 * 86400000) return [];
  const slots: string[] = [];
  for (let t = minutes(hours.start); t + duration <= minutes(hours.end); t += 30) {
    const time = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
    if (new Date(`${date}T${time}:00+02:00`).getTime() > now.getTime() && !busy.some(b => overlaps(t, duration, minutes(b.appointment_time), b.duration_minutes))) slots.push(time);
  }
  return slots;
}
const encode = (value: string) => btoa(unescape(encodeURIComponent(value))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const bytes = (value: string) => Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0));
async function key(secret: string) { return crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign','verify']); }
export async function signProposal(value: object, secret: string) {
  const payload = encode(JSON.stringify(value));
  const signature = new Uint8Array(await crypto.subtle.sign('HMAC', await key(secret), new TextEncoder().encode(payload)));
  return `${payload}.${encode(String.fromCharCode(...signature))}`;
}
export async function readProposal(token: string, secret: string, now = Date.now()) {
  try {
    const [payload, sig, extra] = token.split('.');
    if (!payload || !sig || extra) return null;
    // The signature is encoded as a Unicode-safe string by signProposal.
    const signatureText = decodeURIComponent(escape(String.fromCharCode(...bytes(sig))));
    const signature = Uint8Array.from(signatureText, c => c.charCodeAt(0));
    if (!await crypto.subtle.verify('HMAC', await key(secret), signature, new TextEncoder().encode(payload))) return null;
    const value = JSON.parse(decodeURIComponent(escape(String.fromCharCode(...bytes(payload)))));
    const parsed = BookingSchema.extend({ booking_id: z.string().uuid(), expires: z.number(), service_name: z.string() }).safeParse(value);
    return parsed.success && parsed.data.expires > now ? parsed.data : null;
  } catch { return null; }
}
