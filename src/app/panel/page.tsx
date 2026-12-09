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
import { ProcessButton } from "./process-button";
import { PanelView } from "./panel-view";
import { SendersView } from "./senders-view";
import { SummariesView } from "./summaries-view";
import { ConnectGmail, MailList } from "./mail-view";

// "Procesar ahora" clasifica hasta 200 mails con IA: puede tardar más que el
// límite por defecto de la plataforma. maxDuration de la página también rige
// para sus Server Actions (guía de Next: route-segment-config/maxDuration).
export const maxDuration = 300;

export default function PanelPage({ searchParams }: PageProps<"/panel">) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Panel searchParams={searchParams} />
    </Suspense>
  );
}

async function Panel({ searchParams }: Pick<PageProps<"/panel">, "searchParams">) {
  // Verificación real contra la base: si no hay sesión válida, redirige.
  const { user } = await verifySession();
  const [{ error }, language, texts] = await Promise.all([
    searchParams,
    getLanguage(),
    getTexts(),
  ]);
  return (
    <PanelView name={user.name} workStartTime={user.workStartTime} texts={texts.panel}>
      {/* Gmail puede tardar: el saludo se muestra ya y los mails llegan después. */}
      <Suspense fallback={<Skeleton variant="bloque" />}>
        <MailSection
          userId={user.id}
          timeZone={user.timeZone}
          returnedWithError={error === "gmail"}
          language={language}
          texts={texts}
        />
      </Suspense>
      <Suspense fallback={<Skeleton variant="bloque" />}>
        <SendersSection userId={user.id} texts={texts} />
      </Suspense>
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
    return <ConnectGmail reason={returnedWithError ? "error" : "nuevo"} texts={texts} />;
  }
  const result = await mailsFromLast24Hours(connector);
  if (result.status === "reconectar") {
    return <ConnectGmail reason="reconectar" texts={texts} />;
  }
  return (
    <>
      <ProcessButton
        action={processNow}
        text={texts.processNow.button}
        processingText={texts.processNow.processing}
        reconnectNotice={<ConnectGmail reason="reconectar" texts={texts} />}
      />
      <Suspense fallback={<Skeleton variant="bloque" />}>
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
