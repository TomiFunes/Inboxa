import { Suspense } from "react";
import { verifySession } from "@/lib/auth/session";
import { getTexts } from "@/lib/i18n/server";
import { PrismaSenderStore } from "@/lib/senders/prisma-store";
import { Skeleton } from "../../skeleton";
import { addSender, removeSender } from "../sender-actions";
import { saveSchedule } from "../schedule-actions";
import { ScheduleView } from "../schedule-view";
import { SendersView } from "../senders-view";
import { SettingsView } from "./settings-view";

// Reads the session and the language: everything goes inside <Suspense>.
export default function SettingsPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Settings />
    </Suspense>
  );
}

async function Settings() {
  // Real check against the database: without a valid session, it redirects.
  const { user } = await verifySession();
  const [texts, senders] = await Promise.all([
    getTexts(),
    new PrismaSenderStore().list(user.id),
  ]);
  return (
    <SettingsView title={texts.nav.settings}>
      <ScheduleView
        workStartTime={user.workStartTime}
        timeZone={user.timeZone}
        zones={Intl.supportedValuesOf("timeZone")}
        texts={texts.schedule}
        save={saveSchedule}
      />
      <SendersView
        senders={senders}
        texts={texts.senders}
        add={addSender}
        remove={removeSender}
      />
    </SettingsView>
  );
}
