import { Suspense } from "react";
import { verifySession } from "@/lib/auth/session";
import { getMailConnector } from "@/lib/mail/connector";
import { mailsFromLast24Hours } from "@/lib/mail/recent";
import type { Language } from "@/lib/i18n/languages";
import { getLanguage, getTexts } from "@/lib/i18n/server";
import type { Texts } from "@/lib/i18n/texts";
import { PrismaSenderStore } from "@/lib/senders/prisma-store";
import { latestSummaries } from "@/lib/summary/queries";
import { Skeleton } from "../skeleton";
import { processNow } from "./actions";
import { addSender, removeSender } from "./sender-actions";
import { saveSchedule } from "./schedule-actions";
import { ScheduleView } from "./schedule-view";
import { FailedRunNotice } from "./failed-run-notice";
import { PrismaScheduledRunStore } from "@/lib/schedule/prisma-store";
import { localDate } from "@/lib/summary/content";
import { ProcessButton } from "./process-button";
import { PanelView } from "./panel-view";
import { SendersView } from "./senders-view";
import { SummariesView } from "./summaries-view";
import { ConnectGmail, MailList } from "./mail-view";

// "Process now" classifies up to 200 emails with AI: it can take longer than the
// platform's default limit. The page's maxDuration also applies to its
// Server Actions (Next guide: route-segment-config/maxDuration).
export const maxDuration = 300;

export default function PanelPage({ searchParams }: PageProps<"/panel">) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Panel searchParams={searchParams} />
    </Suspense>
  );
}

async function Panel({ searchParams }: Pick<PageProps<"/panel">, "searchParams">) {
  // Real check against the database: without a valid session, it redirects.
  const { user } = await verifySession();
  const [{ error }, language, texts] = await Promise.all([
    searchParams,
    getLanguage(),
    getTexts(),
  ]);
  return (
    <PanelView name={user.name} workStartTime={user.workStartTime} texts={texts.panel}>
      <Suspense fallback={null}>
        <FailedRunSection
          userId={user.id}
          timeZone={user.timeZone}
          text={texts.schedule.failedToday}
        />
      </Suspense>
      {/* Gmail can be slow: the greeting shows right away and the emails arrive later. */}
      <Suspense fallback={<Skeleton variant="block" />}>
        <MailSection
          userId={user.id}
          timeZone={user.timeZone}
          returnedWithError={error === "gmail"}
          language={language}
          texts={texts}
        />
      </Suspense>
      <Suspense fallback={<Skeleton variant="block" />}>
        <SendersSection userId={user.id} texts={texts} />
      </Suspense>
      {/* Only needs the session user, already read: no Suspense of its own. */}
      <ScheduleView
        workStartTime={user.workStartTime}
        timeZone={user.timeZone}
        zones={Intl.supportedValuesOf("timeZone")}
        texts={texts.schedule}
        save={saveSchedule}
      />
    </PanelView>
  );
}

async function MailSection({
  userId,
  timeZone,
  returnedWithError,
  language,
  texts,
}: {
  userId: string;
  timeZone: string;
  returnedWithError: boolean;
  language: Language;
  texts: Texts;
}) {
  const connector = await getMailConnector(userId);
  if (!connector) {
    return <ConnectGmail reason={returnedWithError ? "error" : "new"} texts={texts} />;
  }
  const result = await mailsFromLast24Hours(connector);
  if (result.status === "reconnect") {
    return <ConnectGmail reason="reconnect" texts={texts} />;
  }
  return (
    <>
      <ProcessButton
        action={processNow}
        text={texts.processNow.button}
        processingText={texts.processNow.processing}
        reconnectNotice={<ConnectGmail reason="reconnect" texts={texts} />}
      />
      <Suspense fallback={<Skeleton variant="block" />}>
        <SummariesSection userId={userId} language={language} texts={texts} />
      </Suspense>
      <MailList
        mails={result.mails}
        timeZone={timeZone}
        language={language}
        texts={texts.mail}
      />
    </>
  );
}

async function SummariesSection({
  userId,
  language,
  texts,
}: {
  userId: string;
  language: Language;
  texts: Texts;
}) {
  const summaries = await latestSummaries(userId);
  return <SummariesView summaries={summaries} language={language} texts={texts} />;
}

async function SendersSection({ userId, texts }: { userId: string; texts: Texts }) {
  const senders = await new PrismaSenderStore().list(userId);
  return (
    <SendersView
      senders={senders}
      texts={texts.senders}
      add={addSender}
      remove={removeSender}
    />
  );
}

/** Today's automatic run, if it failed (on the user's local date). */
async function FailedRunSection({
  userId,
  timeZone,
  text,
}: {
  userId: string;
  timeZone: string;
  text: string;
}) {
  const run = await new PrismaScheduledRunStore().runOn(userId, localDate(new Date(), timeZone));
  return <FailedRunNotice kind={run?.status === "failed" ? run.failureKind : null} text={text} />;
}
