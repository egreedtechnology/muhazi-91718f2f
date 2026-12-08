import { z } from "zod";
import { CalendarCheck, ClipboardList, FileCheck2 } from "lucide-react";
import {
  Tool,
  ToolContent,
  ToolHeader,
  ToolInput,
  ToolOutput,
} from "@/components/ai-elements/tool";
import type { CareToolPart } from "@/lib/patientCare";

const labels = {
  list_services: "Checked clinic services",
  check_availability: "Checked real appointment times",
  prepare_booking: "Prepared appointment summary",
};

const icons = {
  list_services: <ClipboardList className="size-4 text-muted-foreground" />,
  check_availability: <CalendarCheck className="size-4 text-muted-foreground" />,
  prepare_booking: <FileCheck2 className="size-4 text-muted-foreground" />,
};

const stateMap = {
  running: "input-available",
  complete: "output-available",
  error: "output-error",
} as const;

function CareToolResult({ part }: { part: CareToolPart }) {
  if (part.state === "error") {
    const parsed = z.object({ error: z.string() }).safeParse(part.output);
    return <ToolOutput output={undefined} errorText={parsed.success ? parsed.data.error : "This clinic action could not be completed."} />;
  }

  if (part.toolName === "list_services") {
    const result = z.array(z.object({ name: z.string(), duration_minutes: z.number() })).safeParse(part.output);
    if (result.success) {
      return (
        <div className="space-y-2 text-sm">
          <p className="font-medium text-muted-foreground text-xs uppercase tracking-wide">Active services</p>
          <ul className="grid gap-1.5">
            {result.data.map((service) => <li key={service.name}>{service.name} <span className="text-muted-foreground">· {service.duration_minutes} min</span></li>)}
          </ul>
        </div>
      );
    }
  }

  if (part.toolName === "check_availability") {
    const result = z.object({ service_name: z.string(), date: z.string(), slots: z.array(z.string()) }).safeParse(part.output);
    if (result.success) {
      return (
        <div className="space-y-2 text-sm">
          <p className="font-medium text-muted-foreground text-xs uppercase tracking-wide">Free start times · Africa/Kigali</p>
          <p>{result.data.service_name} · {result.data.date}</p>
          {result.data.slots.length ? (
            <div className="flex flex-wrap gap-1.5">
              {result.data.slots.map((slot) => <span key={slot} className="rounded-md bg-primary-light px-2 py-1 text-xs font-medium text-primary-dark">{slot}</span>)}
            </div>
          ) : <p className="text-muted-foreground">No free times on this date.</p>}
        </div>
      );
    }
  }

  if (part.toolName === "prepare_booking") {
    const result = z.object({ prepared: z.literal(true), saved: z.literal(false) }).safeParse(part.output);
    if (result.success) return <p className="text-sm">Summary ready. Nothing is saved until the patient confirms.</p>;
  }

  return <ToolOutput output={part.output} errorText={undefined} />;
}

export function CareToolCard({ part }: { part: CareToolPart }) {
  return (
    <Tool defaultOpen={false} className="my-2 w-full bg-muted/30">
      <ToolHeader
        type="dynamic-tool"
        toolName={part.toolName}
        title={labels[part.toolName]}
        icon={icons[part.toolName]}
        state={stateMap[part.state]}
      />
      <ToolContent>
        {part.input !== undefined && <ToolInput input={part.input} />}
        {(part.state !== "running" || part.output !== undefined) && <CareToolResult part={part} />}
      </ToolContent>
    </Tool>
  );
}
