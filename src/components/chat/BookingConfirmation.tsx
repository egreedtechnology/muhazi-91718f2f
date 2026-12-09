import { useEffect, useState } from "react";
import { CalendarCheck, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CareBookingPart } from "@/lib/patientCare";

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "full" }).format(new Date(`${date}T12:00:00`));
}

interface BookingConfirmationProps {
  part: CareBookingPart;
  confirming: boolean;
  onConfirm: (part: CareBookingPart) => void;
}

export function BookingConfirmation({ part, confirming, onConfirm }: BookingConfirmationProps) {
  const { proposal } = part;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setTimeout(() => setNow(Date.now()), Math.max(0, proposal.expires - Date.now()));
    return () => window.clearTimeout(timer);
  }, [proposal.expires]);
  const expired = part.status !== "confirmed" && proposal.expires <= now;

  return (
    <section className="my-3 w-full rounded-xl border border-border bg-card p-4 shadow-sm" aria-label="Appointment request summary">
      <div className="mb-3 flex items-center gap-2 text-primary">
        {part.status === "confirmed" ? <CheckCircle2 className="size-5" /> : <CalendarCheck className="size-5" />}
        <h4 className="font-semibold text-foreground">{part.status === "confirmed" ? "Request received" : "Review appointment request"}</h4>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
        <dt className="text-muted-foreground">Service</dt><dd className="font-medium">{proposal.service_name}</dd>
        <dt className="text-muted-foreground">Date</dt><dd>{formatDate(proposal.date)}</dd>
        <dt className="text-muted-foreground">Time</dt><dd>{proposal.time} · Africa/Kigali</dd>
        <dt className="text-muted-foreground">Name</dt><dd>{proposal.full_name}</dd>
        <dt className="text-muted-foreground">Phone</dt><dd>{proposal.phone}</dd>
      </dl>

      {part.status === "confirmed" ? (
        <div className="mt-4 rounded-lg bg-primary-light p-3 text-sm text-primary-dark">
          <p className="font-medium">Pending staff confirmation</p>
          <p className="mt-1">Reference: <span className="font-mono text-xs">{part.reference}</span></p>
        </div>
      ) : expired ? (
        <p className="mt-4 text-sm text-muted-foreground">This summary has expired. Ask the assistant to check the appointment time again.</p>
      ) : (
        <>
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">Nothing is saved until you confirm. The clinic team must confirm the appointment afterwards.</p>
          {part.error && <p role="alert" className="mt-3 text-sm text-destructive">{part.error}</p>}
          <Button className="mt-3 w-full" onClick={() => onConfirm(part)} disabled={confirming}>
            {confirming && <Loader2 className="animate-spin" />}
            {confirming ? "Confirming…" : part.status === "error" ? "Try confirmation again" : "Confirm appointment request"}
          </Button>
        </>
      )}
    </section>
  );
}
