import { Suspense } from "react";
import { verifySession } from "@/lib/auth/session";
import { getTexts } from "@/lib/i18n/server";
import { PrismaProcessingStore } from "@/lib/processing/prisma-store";
import { PrismaSenderStore } from "@/lib/senders/prisma-store";
import { zoneChoice, zoneOptions } from "@/lib/schedule/zones";
import { Skeleton } from "../../skeleton";
import { saveFolders } from "../folder-actions";
import { FoldersView } from "../folders-view";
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
  const [texts, senders, folders] = await Promise.all([
    getTexts(),
    new PrismaSenderStore().list(user.id),
    new PrismaProcessingStore().folderSettings(user.id),
  ]);
  // Offsets depend on the date (daylight saving time): computed for now.
  const now = new Date();
  const zones = zoneChoice(user.timeZone, zoneOptions(Intl.supportedValuesOf("timeZone"), now), now);
  return (
    <SettingsView title={texts.nav.settings}>
      <ScheduleView
        workStartTime={user.workStartTime}
        options={zones.options.map(({ value, label }) => ({ value, label }))}
        selected={zones.selected}
        texts={texts.schedule}
        save={saveSchedule}
      />
      <FoldersView settings={folders} texts={texts} save={saveFolders} />
      <SendersView
        senders={senders}
        texts={texts.senders}
        add={addSender}
        remove={removeSender}
      />
    </SettingsView>
  );
}
