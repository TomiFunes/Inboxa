import type { Texts } from "@/lib/i18n/texts";
import { formatMinutes } from "@/lib/schedule/clock";
import type { RunState } from "@/lib/schedule/run-state";
import { Notice } from "@/components/ui/notice";
import { MorningTrack } from "../morning-track";

const trackState = {
  done: "done",
  running: "running",
  failed: "failed",
  later: "pending",
  soon: "pending",
} as const;

/** Today's automatic run in one sentence, when the next one is, and the morning track. */
export function RunStatus({ state, texts }: { state: RunState; texts: Texts["runStatus"] }) {
  if (state.kind === "invalid") return <Notice tone="warning">{texts.invalid}</Notice>;

  const runTime = formatMinutes(state.runMinutes);
  let sentence;
  switch (state.kind) {
    case "done":
      sentence = <p className="text-lg">{texts.doneToday(state.at)}</p>;
      break;
    case "failed":
      sentence = (
        <Notice tone="warning" className="text-base">
          {state.failureKind === "reconnect" ? texts.failedReconnect : texts.failed}
        </Notice>
      );
      break;
    case "running":
      sentence = <p className="text-lg">{texts.running}</p>;
      break;
    case "later":
      sentence = <p className="text-lg">{texts.later(runTime)}</p>;
      break;
    case "soon":
      sentence = <p className="text-lg">{texts.soon}</p>;
      break;
  }
  // With today's run behind (done, failed or under way), the next one is tomorrow's.
  const hasRun = state.kind === "done" || state.kind === "failed" || state.kind === "running";

  return (
    <div className="flex flex-col gap-2">
      {sentence}
      {hasRun && <p className="text-sm text-muted-foreground">{texts.nextTomorrow(runTime)}</p>}
      <div className="mt-2">
        <MorningTrack
          runMinutes={state.runMinutes}
          startMinutes={state.startMinutes}
          nowMinutes={state.nowMinutes}
          state={trackState[state.kind]}
          startLabel={texts.trackStart}
        />
      </div>
    </div>
  );
}
