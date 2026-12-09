import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AIChatWidget from "./AIChatWidget";

const mocks = vi.hoisted(() => ({
  user: { id: "patient-a" } as { id: string } | null,
  saved: null as unknown,
  loadError: null as unknown,
  upsert: vi.fn(),
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: mocks.user, isLoading: false }) }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({
    select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: mocks.saved, error: mocks.loadError }) }) }),
    upsert: mocks.upsert,
  }) },
}));
vi.mock("@/lib/patientCare", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/patientCare")>(),
  streamCareChat: vi.fn(async (_history, _signal, onEvent) => {
    onEvent({ type: "text", text: "Saved assistant reply" });
    onEvent({ type: "done" });
  }),
}));
vi.mock("@/components/ai-elements/conversation", () => ({
  Conversation: ({ children }) => <div>{children}</div>,
  ConversationContent: ({ children }) => <div>{children}</div>,
  ConversationScrollButton: () => null,
}));
vi.mock("@/components/ai-elements/message", () => ({
  Message: ({ children }) => <div>{children}</div>,
  MessageContent: ({ children }) => <div>{children}</div>,
  MessageResponse: ({ children }) => <p>{children}</p>,
}));
vi.mock("@/components/ai-elements/prompt-input", async () => {
  const { forwardRef } = await import("react");
  return {
    PromptInput: ({ children, onSubmit }) => <form onSubmit={(event) => {
      event.preventDefault();
      onSubmit({ text: event.currentTarget.querySelector("textarea")?.value ?? "" });
    }}>{children}</form>,
    PromptInputTextarea: forwardRef<HTMLTextAreaElement, React.ComponentProps<"textarea">>((props, ref) => <textarea {...props} ref={ref} />),
    PromptInputFooter: ({ children }) => <div>{children}</div>,
    PromptInputSubmit: ({ disabled }) => <button type="submit" disabled={disabled}>Submit</button>,
  };
});

beforeEach(() => {
  vi.useFakeTimers();
  mocks.user = { id: "patient-a" };
  mocks.saved = null;
  mocks.loadError = null;
  mocks.upsert.mockReset().mockImplementation(async (row) => {
    mocks.saved = { messages: row.messages };
    return { error: null };
  });
});
afterEach(() => vi.useRealTimers());

function mount() {
  return render(<MemoryRouter><AIChatWidget /></MemoryRouter>);
}
async function settle() {
  await act(async () => { await Promise.resolve(); });
  await act(async () => { await vi.advanceTimersByTimeAsync(500); });
}

describe("One private care conversation", () => {
  it("saves a signed-in patient's conversation and restores it after remounting", async () => {
    const view = mount();
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Open Muhazi Care chat" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Message Muhazi Care" }), { target: { value: "Save this conversation" } });
    fireEvent.click(screen.getByRole("button", { name: /^Submit$/ }));
    await settle();
    expect(mocks.upsert).toHaveBeenLastCalledWith(expect.objectContaining({
      user_id: "patient-a",
      messages: expect.arrayContaining([expect.objectContaining({ role: "user", parts: [{ type: "text", text: "Save this conversation" }] })]),
    }), { onConflict: "user_id" });
    view.unmount();
    mount();
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Open Muhazi Care chat" }));
    expect(screen.getByText("Save this conversation")).toBeVisible();
    expect(screen.getByText("Saved assistant reply")).toBeVisible();
  });
  it("never overwrites private history if its load fails", async () => {
    mocks.loadError = { message: "Test-only load failure" };
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      mount();
      await settle();
      fireEvent.click(screen.getByRole("button", { name: "Open Muhazi Care chat" }));
      expect(screen.getByRole("status")).toHaveTextContent("This session will not replace it");
      expect(mocks.upsert).not.toHaveBeenCalled();
    } finally { log.mockRestore(); }
  });
  it("does not save unsigned visitors' messages and clears private context on sign-out", async () => {
    const view = mount();
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Open Muhazi Care chat" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Message Muhazi Care" }), { target: { value: "Private patient question" } });
    fireEvent.click(screen.getByRole("button", { name: /^Submit$/ }));
    await settle();
    mocks.upsert.mockClear();
    mocks.user = null;
    view.rerender(<MemoryRouter><AIChatWidget /></MemoryRouter>);
    await settle();
    expect(screen.queryByText("Private patient question")).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "Message Muhazi Care" }), { target: { value: "Anonymous question" } });
    fireEvent.click(screen.getByRole("button", { name: /^Submit$/ }));
    await settle();
    expect(screen.getByText("Anonymous question")).toBeVisible();
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
});