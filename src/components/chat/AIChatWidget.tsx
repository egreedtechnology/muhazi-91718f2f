import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { LockKeyhole, MessageCircle, RotateCcw, X } from "lucide-react";
import type { Json } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { CareToolCard } from "./CareToolCard";
import { BookingConfirmation } from "./BookingConfirmation";
import {
  careConversationSchema,
  confirmCareBooking,
  createCareMessage,
  createWelcomeMessage,
  streamCareChat,
  toCareHistory,
  type BookingProposal,
  type CareBookingPart,
  type CareMessage,
  type CarePart,
  type CareStatus,
} from "@/lib/patientCare";

const quickQuestions = [
  "Check appointment times",
  "What services do you offer?",
  "I have a toothache",
  "Where is the clinic?",
];

function appendText(messages: CareMessage[], id: string, text: string) {
  return messages.map((message) => {
    if (message.id !== id) return message;
    const parts = [...message.parts];
    const last = parts[parts.length - 1];
    if (last?.type === "text") parts[parts.length - 1] = { ...last, text: last.text + text };
    else parts.push({ type: "text", text });
    return { ...message, parts };
  });
}

export default function AIChatWidget() {
  const { user, isLoading: authLoading } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<CareMessage[]>(() => [createWelcomeMessage()]);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<CareStatus>("ready");
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [historyCanSave, setHistoryCanSave] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [activeAssistantId, setActiveAssistantId] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const busyRef = useRef(false);
  const identityRef = useRef(user?.id);
  identityRef.current = user?.id;
  const userId = user?.id;
  const isBusy = status === "submitted" || status === "streaming";
  const historyReady = !authLoading && loadedUserId === (user?.id ?? "anonymous");

  const focusComposer = useCallback(() => {
    requestAnimationFrame(() => textareaRef.current?.focus());
  }, []);

  useEffect(() => {
    if (isOpen && historyReady) focusComposer();
  }, [isOpen, historyReady, focusComposer]);

  useEffect(() => {
    if (authLoading) return;
    let active = true;
    abortRef.current?.abort();
    abortRef.current = null;
    busyRef.current = false;
    setLoadedUserId(null);
    setHistoryCanSave(false);
    setSaveError(null);
    setMessages([createWelcomeMessage()]);
    setStatus("ready");
    setActiveAssistantId(null);
    setConfirmingId(null);
    setInput("");

    if (!userId) {
      setLoadedUserId("anonymous");
      return () => { active = false; };
    }

    supabase
      .from("patient_care_conversations")
      .select("messages")
      .eq("user_id", userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          console.error("Could not load private care conversation", error);
          setSaveError("Your saved conversation could not be loaded. This session will not replace it. Reload to try again.");
        } else if (data) {
          const saved = careConversationSchema.safeParse(data.messages);
          if (saved.success) {
            if (saved.data.length) setMessages(saved.data as unknown as CareMessage[]);
            setHistoryCanSave(true);
          } else setSaveError("Your saved conversation could not be read. This session will not replace it. Contact the clinic for help.");
        } else setHistoryCanSave(true);
        setLoadedUserId(userId);
      });

    return () => { active = false; abortRef.current?.abort(); };
  }, [authLoading, userId]);

  useEffect(() => {
    if (!userId || loadedUserId !== userId || !historyCanSave || isBusy) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      const recentMessages = messages.slice(-100);
      const { error } = await supabase.from("patient_care_conversations").upsert({
        user_id: userId,
        messages: recentMessages as unknown as Json,
      }, { onConflict: "user_id" });
      if (!active) return;
      if (error) {
        console.error("Could not save private care conversation", error);
        setSaveError("This conversation could not be saved. Keep this page open and try sending another message later.");
      } else setSaveError(null);
    }, 350);
    return () => { active = false; window.clearTimeout(timer); };
  }, [messages, userId, loadedUserId, historyCanSave, isBusy]);

  const updateAssistant = useCallback((id: string, update: (parts: CarePart[]) => CarePart[]) => {
    setMessages((current) => current.map((message) => message.id === id ? { ...message, parts: update(message.parts) } : message));
  }, []);

  const sendMessage = useCallback(async (rawText: string) => {
    const text = rawText.trim();
    if (!text || busyRef.current || !historyReady) return;
    busyRef.current = true;
    setInput("");
    const userMessage = createCareMessage("user", [{ type: "text", text }]);
    const assistant = createCareMessage("assistant");
    const history = toCareHistory([...messages, userMessage]);
    setMessages((current) => [...current, userMessage, assistant]);
    setActiveAssistantId(assistant.id);
    setStatus("submitted");
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await streamCareChat(history, controller.signal, (event) => {
        if (event.type !== "done") setStatus("streaming");
        if (event.type === "text") {
          setMessages((current) => appendText(current, assistant.id, event.text));
        } else if (event.type === "tool") {
          updateAssistant(assistant.id, (parts) => {
            const index = parts.findIndex((part) => part.type === "tool" && part.toolCallId === event.id);
            const next: CarePart = {
              type: "tool",
              toolCallId: event.id,
              toolName: event.name,
              state: event.state,
              input: event.input,
              output: event.output,
            };
            if (index < 0) return [...parts, next];
            return parts.map((part, partIndex) => partIndex !== index ? part : {
              ...next,
              input: event.input !== undefined ? event.input : part.type === "tool" ? part.input : undefined,
              output: event.output !== undefined ? event.output : part.type === "tool" ? part.output : undefined,
            });
          });
        } else if (event.type === "proposal") {
          updateAssistant(assistant.id, (parts) => parts.some((part) => part.type === "booking" && part.proposal.booking_id === event.proposal.booking_id)
            ? parts
            : [...parts, { type: "booking", proposal: event.proposal as BookingProposal, status: "pending" }]);
        }
      });
      setStatus("ready");
    } catch (error) {
      if (controller.signal.aborted) {
        setMessages((current) => current.filter((message) => message.id !== assistant.id || message.parts.length > 0));
        setStatus("ready");
      } else {
        const message = error instanceof Error ? error.message : "Online assistance is unavailable. Please try again or call the clinic.";
        setMessages((current) => appendText(current, assistant.id, message));
        setStatus("error");
      }
    } finally {
      if (abortRef.current === controller) {
        busyRef.current = false;
        abortRef.current = null;
        setActiveAssistantId(null);
        focusComposer();
      }
    }
  }, [focusComposer, historyReady, messages, updateAssistant]);

  const stopResponse = useCallback(() => {
    abortRef.current?.abort();
    setStatus("ready");
    focusComposer();
  }, [focusComposer]);

  const clearConversation = () => {
    if (!window.confirm("Clear this care conversation? This cannot be undone.")) return;
    setMessages([createWelcomeMessage()]);
    setStatus("ready");
    setInput("");
    focusComposer();
  };

  const confirmBooking = async (part: CareBookingPart) => {
    if (confirmingId) return;
    const confirmingUser = identityRef.current;
    setConfirmingId(part.proposal.booking_id);
    try {
      const result = await confirmCareBooking(part.proposal.token);
      if (identityRef.current !== confirmingUser) return;
      setMessages((current) => {
        const updated = current.map((message) => ({
          ...message,
          parts: message.parts.map((item): CarePart => item.type === "booking" && item.proposal.booking_id === part.proposal.booking_id
            ? { ...item, status: "confirmed", reference: result.reference, error: undefined }
            : item),
        }));
        return [...updated, createCareMessage("assistant", [{
          type: "text",
          text: `Your appointment request for **${part.proposal.service_name}** on **${part.proposal.date} at ${part.proposal.time}** has been received. Reference: \`${result.reference}\`. It is **pending staff confirmation**.`,
        }])];
      });
    } catch (error) {
      if (identityRef.current !== confirmingUser) return;
      const message = error instanceof Error ? error.message : "The request could not be confirmed. Please call the clinic.";
      setMessages((current) => current.map((item) => ({
        ...item,
        parts: item.parts.map((entry): CarePart => entry.type === "booking" && entry.proposal.booking_id === part.proposal.booking_id
          ? { ...entry, status: "error", error: message }
          : entry),
      })));
    } finally {
      if (identityRef.current === confirmingUser) {
        setConfirmingId(null);
        focusComposer();
      }
    }
  };

  return (
    <>
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-4 right-4 z-50 flex h-14 items-center gap-2 rounded-full bg-primary px-5 text-primary-foreground shadow-lg transition-all duration-300 hover:-translate-y-0.5 hover:bg-primary-dark hover:shadow-xl sm:bottom-6 sm:right-6"
          aria-label="Open Muhazi Care chat"
        >
          <MessageCircle className="size-6" />
          <span className="text-sm font-semibold">Muhazi Care</span>
        </button>
      )}

      {isOpen && (
        <section
          role="dialog"
          aria-label="Muhazi Care AI assistant"
          className="fixed bottom-3 right-3 z-50 flex h-[min(720px,calc(100dvh-1.5rem))] w-[min(430px,calc(100vw-1.5rem))] animate-scale-in flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl sm:bottom-6 sm:right-6 sm:h-[min(720px,calc(100dvh-3rem))]"
        >
          <header className="flex items-center justify-between gap-2 bg-primary p-4 text-primary-foreground">
            <div className="flex min-w-0 items-center gap-3">
              <img src="/mdc-logo.jpg" alt="" className="size-10 shrink-0 rounded-full border border-primary-foreground/30 object-cover" />
              <div className="min-w-0">
                <h2 className="truncate text-base font-semibold">Muhazi Care</h2>
                <p className="text-xs text-primary-foreground/80">AI assistant · Online anytime</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button type="button" variant="ghost" size="icon-sm" onClick={clearConversation} disabled={isBusy} className="text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground" aria-label="Clear conversation" title="Clear conversation">
                <RotateCcw />
              </Button>
              <Button type="button" variant="ghost" size="icon-sm" onClick={() => setIsOpen(false)} className="text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground" aria-label="Close chat">
                <X />
              </Button>
            </div>
          </header>

          <div className="flex items-center gap-1.5 border-b border-border bg-muted/50 px-4 py-2 text-xs text-muted-foreground">
            <LockKeyhole className="size-3.5 shrink-0" />
            {user ? <span>One conversation, saved privately to your account.</span> : <span>This chat is session-only. <Link to="/patient-portal" className="font-medium text-primary underline underline-offset-2">Sign in to save it.</Link></span>}
          </div>

          <Conversation className="min-h-0 flex-1">
            <ConversationContent className="gap-5 p-4">
              {messages.map((message) => (
                <Message key={message.id} from={message.role}>
                  <MessageContent className={message.role === "user" ? "group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground" : "w-full max-w-full"}>
                    {message.parts.map((part, index) => {
                      if (part.type === "text") {
                        return message.role === "assistant"
                          ? <MessageResponse key={`${message.id}-${index}`} isAnimating={status === "streaming" && message.id === activeAssistantId}>{part.text}</MessageResponse>
                          : <p key={`${message.id}-${index}`} className="whitespace-pre-wrap break-words">{part.text}</p>;
                      }
                      if (part.type === "tool") return <CareToolCard key={part.toolCallId} part={part} />;
                      return <BookingConfirmation key={part.proposal.booking_id} part={part} confirming={confirmingId === part.proposal.booking_id} onConfirm={confirmBooking} />;
                    })}
                    {message.id === activeAssistantId && message.parts.length === 0 && <Shimmer className="text-sm">Thinking…</Shimmer>}
                  </MessageContent>
                </Message>
              ))}
            </ConversationContent>
            <ConversationScrollButton aria-label="Scroll to latest message" />
          </Conversation>

          {messages.length === 1 && !isBusy && (
            <div className="flex gap-2 overflow-x-auto px-4 pb-3" aria-label="Suggested questions">
              {quickQuestions.map((question) => (
                <button key={question} type="button" onClick={() => void sendMessage(question)} disabled={!historyReady} className="shrink-0 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-50">
                  {question}
                </button>
              ))}
            </div>
          )}

          {saveError && <p role="status" className="bg-secondary-light px-4 py-2 text-xs text-secondary-foreground">{saveError}</p>}

          <div className="border-t border-border p-3">
            <PromptInput onSubmit={({ text }) => { void sendMessage(text); }}>
              <PromptInputTextarea
                ref={textareaRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder={historyReady ? "Ask about care or appointment times…" : "Loading your conversation…"}
                disabled={!historyReady}
                maxLength={4000}
                aria-label="Message Muhazi Care"
                className="max-h-32 min-h-14 text-sm"
              />
              <PromptInputFooter className="justify-end px-2 pb-2">
                <PromptInputSubmit
                  status={status}
                  onStop={stopResponse}
                  disabled={isBusy ? false : !input.trim() || !historyReady}
                  className="size-9 rounded-full"
                />
              </PromptInputFooter>
            </PromptInput>
            <p className="mt-2 text-center text-[11px] leading-relaxed text-muted-foreground">AI can make mistakes and is not a dentist. For breathing or swallowing difficulty, seek hospital emergency care now.</p>
          </div>
        </section>
      )}
    </>
  );
}
