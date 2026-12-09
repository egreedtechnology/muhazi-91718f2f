import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BookingConfirmation } from "./BookingConfirmation";
import type { CareBookingPart } from "@/lib/patientCare";

function proposal(overrides: Partial<CareBookingPart> = {}): CareBookingPart {
  return {
    type: "booking", status: "pending",
    proposal: {
      full_name: "Test Patient", phone: "+250700000000",
      service_id: "2b3db88d-36d2-495a-9ace-e17479aa3a27",
      service_name: "Dental Checkup", date: "2026-12-10", time: "09:00",
      booking_id: "e1a8b201-1939-4165-a95a-c56a568c0b64",
      expires: Date.now() + 900000, token: "test-only",
    }, ...overrides,
  };
}

afterEach(() => vi.useRealTimers());
describe("Patient approval before requesting an appointment", () => {
  it("never submits a prepared summary until the patient explicitly confirms", () => {
    const onConfirm = vi.fn();
    const part = proposal();
    render(<BookingConfirmation part={part} confirming={false} onConfirm={onConfirm} />);
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Confirm appointment request" }));
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith(part);
  });
  it("prevents another confirmation while a request is being saved", () => {
    const onConfirm = vi.fn();
    render(<BookingConfirmation part={proposal()} confirming={true} onConfirm={onConfirm} />);
    fireEvent.click(screen.getByRole("button", { name: "Confirming…" }));
    expect(onConfirm).not.toHaveBeenCalled();
  });
  it("expires an open summary and does not let a previous error bypass expiry", () => {
    vi.useFakeTimers();
    const onConfirm = vi.fn();
    render(<BookingConfirmation part={proposal({ status: "error", error: "Try again" })} confirming={false} onConfirm={onConfirm} />);
    expect(screen.getByRole("button", { name: "Try confirmation again" })).toBeEnabled();
    act(() => vi.advanceTimersByTime(900001));
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });
  it("keeps a received request awaiting staff and prevents resubmission", () => {
    const onConfirm = vi.fn();
    render(<BookingConfirmation part={proposal({ status: "confirmed", reference: "e1a8b201-1939-4165-a95a-c56a568c0b64" })} confirming={false} onConfirm={onConfirm} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText("Pending staff confirmation")).toBeVisible();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});