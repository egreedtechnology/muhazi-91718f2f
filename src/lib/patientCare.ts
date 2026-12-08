import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

const textPartSchema = z.object({
  type: z.literal("text"),
  text: z.string().max(20000),
});

const toolPartSchema = z.object({
  type: z.literal("tool"),
  toolCallId: z.string(),
  toolName: z.enum(["list_services", "check_availability", "prepare_booking"]),
  state: z.enum(["running", "complete", "error"]),
  input: z.unknown().optional(),
  output: z.unknown().optional(),
});

export const bookingProposalSchema = z.object({
  full_name: z.string().min(1).max(100),
  phone: z.string().min(6).max(30),
  service_id: z.string().uuid(),
  service_name: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  booking_id: z.string().uuid(),
  expires: z.number(),
  token: z.string().min(1).max(4000),
});

const bookingPartSchema = z.object({
  type: z.literal("booking"),
  proposal: bookingProposalSchema,
  status: z.enum(["pending", "confirmed", "error"]),
  reference: z.string().uuid().optional(),
  error: z.string().optional(),
});

export const careMessageSchema = z.object({
  id: z.string().min(1),
  role: z.enum(["user", "assistant"]),
  parts: z.array(z.discriminatedUnion("type", [textPartSchema, toolPartSchema, bookingPartSchema])),
  createdAt: z.string(),
});

export const careConversationSchema = z.array(careMessageSchema).max(100);

export interface CareTextPart {
  type: "text";
  text: string;
}

export interface CareToolPart {
  type: "tool";
  toolCallId: string;
  toolName: "list_services" | "check_availability" | "prepare_booking";
  state: "running" | "complete" | "error";
  input?: unknown;
  output?: unknown;
}

export interface BookingProposal {
  full_name: string;
  phone: string;
  service_id: string;
  service_name: string;
  date: string;
  time: string;
  booking_id: string;
  expires: number;
  token: string;
}

export interface CareBookingPart {
  type: "booking";
  proposal: BookingProposal;
  status: "pending" | "confirmed" | "error";
  reference?: string;
  error?: string;
}

export type CarePart = CareTextPart | CareToolPart | CareBookingPart;
export interface CareMessage {
  id: string;
  role: "user" | "assistant";
  parts: CarePart[];
  createdAt: string;
}
export type CareStatus = "ready" | "submitted" | "streaming" | "error";

const careEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), text: z.string() }),
  z.object({
    type: z.literal("tool"),
    id: z.string(),
    name: z.enum(["list_services", "check_availability", "prepare_booking"]),
    state: z.enum(["running", "complete", "error"]),
    input: z.unknown().optional(),
    output: z.unknown().optional(),
  }),
  z.object({ type: z.literal("proposal"), proposal: bookingProposalSchema }),
  z.object({ type: z.literal("done") }),
  z.object({ type: z.literal("error"), message: z.string().min(1).max(500) }),
]);

export type CareEvent = z.infer<typeof careEventSchema>;

export function createCareMessage(role: CareMessage["role"], parts: CarePart[] = []): CareMessage {
  return { id: crypto.randomUUID(), role, parts, createdAt: new Date().toISOString() };
}

export function createWelcomeMessage(): CareMessage {
  return createCareMessage("assistant", [{
    type: "text",
    text: "Hello! I’m **Muhazi Care**, the clinic’s AI assistant. I can answer questions, check real appointment times, and help you request a booking. I’m not a dentist or a human staff member.",
  }]);
}

export function messageText(message: CareMessage): string {
  return message.parts
    .filter((part): part is CareTextPart => part.type === "text")
    .map((part) => part.text)
    .join("\n\n")
    .trim();
}

export function toCareHistory(messages: CareMessage[]) {
  return messages
    .map((message) => ({ role: message.role, content: messageText(message) }))
    .filter((message) => message.content.length > 0)
    .slice(-100);
}

async function careHeaders() {
  const { data: { session } } = await supabase.auth.getSession();
  const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  return {
    "Content-Type": "application/json",
    apikey: anonKey,
    Authorization: `Bearer ${session?.access_token ?? anonKey}`,
  };
}

function careUrl() {
  return `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/patient-care`;
}

async function responseError(response: Response) {
  const body = z.object({ error: z.string() }).safeParse(await response.json().catch(() => null));
  return new Error(body.success ? body.data.error : "Online assistance is unavailable. Please try again or call the clinic.");
}

export async function streamCareChat(
  messages: ReturnType<typeof toCareHistory>,
  signal: AbortSignal,
  onEvent: (event: CareEvent) => void,
) {
  const response = await fetch(careUrl(), {
    method: "POST",
    headers: await careHeaders(),
    body: JSON.stringify({ messages }),
    signal,
  });
  if (!response.ok || !response.body) throw await responseError(response);

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finished = false;

  const processLine = (line: string) => {
    if (!line.startsWith("data:")) return;
    const payload = line.slice(5).trim();
    if (!payload || payload === "[DONE]") return;
    const event = careEventSchema.safeParse(JSON.parse(payload));
    if (!event.success) throw new Error("The care service returned an unreadable response. Please try again.");
    if (event.data.type === "error") throw new Error(event.data.message);
    if (event.data.type === "done") finished = true;
    onEvent(event.data);
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const line of lines) processLine(line);
  }
  buffer += decoder.decode();
  if (buffer.trim()) processLine(buffer);
  if (!finished) throw new Error("The response ended before it was complete. Please try again.");
}

const confirmationSchema = z.object({
  success: z.literal(true),
  reference: z.string().uuid(),
  status: z.literal("pending"),
  repeated: z.boolean(),
  notification_sent: z.boolean(),
});

export async function confirmCareBooking(token: string) {
  const response = await fetch(careUrl(), {
    method: "POST",
    headers: await careHeaders(),
    body: JSON.stringify({ action: "confirm_booking", token }),
  });
  if (!response.ok) throw await responseError(response);
  const result = confirmationSchema.safeParse(await response.json());
  if (!result.success) throw new Error("The clinic returned an unreadable confirmation. Please call the clinic before trying again.");
  return result.data;
}
