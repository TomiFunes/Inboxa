import type { CSSProperties } from "react";
import { formatMinutes } from "@/lib/schedule/clock";
import { cn } from "@/lib/utils";

type TrackState = "done" | "running" | "failed" | "pending";

/** A minute of the local day (0–1440) as a percentage of the line, with 2 decimals. */
export function trackPercent(minutes: number): number {
  return Math.round((minutes / 1440) * 10000) / 100;
}

/** Past 70% of the line a label grows to the left, so it does not overflow the edge. */
export function labelAnchor(percent: number): "start" | "end" {
  return percent > 70 ? "end" : "start";
}

function anchorAt(percent: number): CSSProperties {
  return labelAnchor(percent) === "end"
    ? { right: `${Math.round((100 - percent) * 100) / 100}%` }
    : { left: `${percent}%` };
}

const runDot: Record<TrackState, string> = {
  done: "border-dawn bg-dawn",
  running: "border-dawn bg-dawn animate-pulse",
  failed: "border-destructive bg-destructive",
  pending: "border-dawn bg-background",
};

/**
 * The user's day as a line from 00:00 to 24:00: the dawn segment is the 30
 * minutes when Inboxa works, ending at their start time. Decorative for screen
 * readers (aria-hidden): the sentence next to it says the same in words.
 */
export function MorningTrack({
  runMinutes,
  startMinutes,
  nowMinutes,
  state,
  startLabel,
}: {
  runMinutes: number;
  startMinutes: number;
  nowMinutes?: number;
  state: TrackState;
  startLabel: string;
}) {
  const run = trackPercent(runMinutes);
  const start = trackPercent(startMinutes);
  return (
    <div aria-hidden="true" className="relative h-14 w-full select-none text-xs tabular-nums">
      <span
        data-label="run"
        style={anchorAt(run)}
        className="absolute top-0 whitespace-nowrap font-medium text-foreground"
      >
        {`Inboxa ${formatMinutes(runMinutes)}`}
      </span>
      <div className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-border" />
      <div
        className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-dawn"
        style={{ left: `${run}%`, width: `${Math.max(start - run, 0)}%` }}
      />
      {nowMinutes !== undefined && (
        <span
          data-mark="now"
          className="absolute top-1/2 h-5 w-px -translate-y-1/2 bg-muted-foreground"
          style={{ left: `${trackPercent(nowMinutes)}%` }}
        />
      )}
      <span
        data-mark="start"
        className="absolute top-1/2 h-3.5 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground"
        style={{ left: `${start}%` }}
      />
      <span
        data-mark="run"
        className={cn(
          "absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2",
          runDot[state],
        )}
        // Half the dot's width from each edge: at 00:00 it stays inside the line.
        style={{ left: `clamp(0.375rem, ${run}%, calc(100% - 0.375rem))` }}
      />
      <span
        data-label="start"
        style={anchorAt(start)}
        className="absolute bottom-0 whitespace-nowrap text-muted-foreground"
      >
        {`${startLabel} ${formatMinutes(startMinutes)}`}
      </span>
    </div>
  );
}
