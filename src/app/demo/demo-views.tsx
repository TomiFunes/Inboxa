import Link from "next/link";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import {
  DEMO_TIME_ZONE,
  DEMO_WORK_START,
  demoFolderSettings,
  demoHistory,
  demoMails,
  demoRunState,
  demoSenders,
  demoSummaries,
  demoUser,
} from "@/lib/demo/data";
import { groupByDay, type HistoryFilter } from "@/lib/history/group";
import type { Language } from "@/lib/i18n/languages";
import type { Texts } from "@/lib/i18n/texts";
import { FOLDER_KEYS } from "@/lib/processing/folders";
import { zoneChoice, zoneOptions } from "@/lib/schedule/zones";
import { FoldersView } from "../panel/folders-view";
import { HistoryView } from "../panel/history/history-view";
import { MailList } from "../panel/mail-view";
import { PanelHeader } from "../panel/panel-header";
import { PanelView } from "../panel/panel-view";
import { ProcessButton } from "../panel/process-button";
import { RunStatus } from "../panel/run-status";
import { ScheduleView } from "../panel/schedule-view";
import { SendersView } from "../panel/senders-view";
import { SettingsView } from "../panel/settings/settings-view";
import { SummariesView } from "../panel/summaries-view";
import { addDemoSender, processDemo, removeDemoSender, saveDemoFolders, saveDemoSchedule } from "./actions";

/*
 * The demo's views: the panel's own views, fed with sample data and with
 * actions that save nothing. Synchronous, so they are testable; `now` is the
 * demo's clock (`demoNow`).
 */

export function DemoHeader({ texts, controls }: { texts: Texts; controls: ReactNode }) {
  return (
    <>
      <p className="border-b border-border bg-muted px-6 py-2 text-center text-sm text-muted-foreground">
        {texts.demo.banner}
      </p>
      <PanelHeader
        texts={texts}
        controls={controls}
        basePath="/demo"
        exit={
          <Link href="/" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            {texts.demo.exit}
          </Link>
        }
      />
    </>
  );
}

export function DemoToday({ language, texts, now }: { language: Language; texts: Texts; now: Date }) {
  return (
    <PanelView name={demoUser().name} texts={texts.panel}>
      <div className="flex flex-col gap-4">
        <RunStatus state={demoRunState()} texts={texts.runStatus} />
        <ProcessButton
          action={processDemo}
          text={texts.processNow.button}
          processingText={texts.processNow.processing}
          reconnectNotice={null}
        />
      </div>
      <SummariesView summaries={demoSummaries(language, now)} language={language} texts={texts} />
      <MailList mails={demoMails(language, now)} timeZone={DEMO_TIME_ZONE} language={language} texts={texts.mail} />
    </PanelView>
  );
}

export function DemoHistory({
  language,
  texts,
  now,
  filter,
}: {
  language: Language;
  texts: Texts;
  now: Date;
  filter: HistoryFilter;
}) {
  return (
    <HistoryView
      days={groupByDay(demoHistory(language, now, filter), DEMO_TIME_ZONE)}
      filter={filter}
      nextCursor={null}
      folders={[...FOLDER_KEYS]}
      language={language}
      texts={texts}
      basePath="/demo"
    />
  );
}

export function DemoSettings({ texts, now }: { texts: Texts; now: Date }) {
  const zones = zoneChoice(DEMO_TIME_ZONE, zoneOptions(Intl.supportedValuesOf("timeZone"), now), now);
  return (
    <SettingsView title={texts.nav.settings}>
      <ScheduleView
        workStartTime={DEMO_WORK_START}
        options={zones.options.map(({ value, label }) => ({ value, label }))}
        selected={zones.selected}
        texts={texts.schedule}
        save={saveDemoSchedule}
      />
      <FoldersView settings={demoFolderSettings()} texts={texts} save={saveDemoFolders} />
      <SendersView senders={demoSenders()} texts={texts.senders} add={addDemoSender} remove={removeDemoSender} />
    </SettingsView>
  );
}
