export type JobHistoryPerson = { id: string; name: string } | null;
export type JobHistoryEntryInput = {
  step: string;
  installer: { id: string; name: string | null } | null;
  actor: JobHistoryPerson;
  actorType?: string;
  reason: string | null;
  attentionReason: string | null;
  skipped: { installerId: string; name: string; why: string }[];
};

export const ATTENTION_REASON_WORDS: Record<string, string> = {
  no_ready_installer: "No installer was ready to take jobs",
  no_installer_in_area: "No installer covers this location",
  no_free_installer: "Every installer in the area was busy, fully booked or said no",
};

const WHY_WORDS: Record<string, [string, string]> = {
  busy: ["is busy then", "are busy then"],
  full: ["is fully booked", "are fully booked"],
  declined: ["said no", "said no"],
};

function names(list: string[]) {
  return list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`;
}

/** Who was passed over, grouped by why: "Chidi and Bola are busy then · Tunde said no". */
export function skippedWords(skipped: JobHistoryEntryInput["skipped"]) {
  const groups = new Map<string, string[]>();
  for (const s of skipped)
    groups.set(s.why, [...(groups.get(s.why) ?? []), s.name]);
  return [...groups].map(([why, who]) => {
    const [one, many] = WHY_WORDS[why] ?? ["was passed over", "were passed over"];
    return `${names(who)} ${who.length === 1 ? one : many}`;
  }).join(" · ");
}

const quoted = (reason: string | null) => (reason ? `"${reason}"` : null);

/** One history entry in plain words: a title and an optional detail line. */
export function jobHistoryWords(entry: JobHistoryEntryInput): { title: string; detail: string | null } {
  const who = entry.installer?.name ?? "The installer";
  // Partners never see FleetPro staff names: those steps come with actorType "platform" and no actor.
  const by = entry.actor?.name ?? (entry.actorType === "platform" ? "FleetPro support" : null);
  switch (entry.step) {
    case "booked": return { title: "Customer booked the installation", detail: null };
    case "asked": return { title: `${who} was asked to take the job`, detail: null };
    case "accepted": return { title: `${who} said yes`, detail: null };
    case "declined": return { title: `${who} said no`, detail: quoted(entry.reason) };
    case "no_one_left": {
      const why = [
        entry.attentionReason ? ATTENTION_REASON_WORDS[entry.attentionReason] ?? null : null,
        entry.skipped.length ? skippedWords(entry.skipped) : null,
      ].filter(Boolean).join(". ");
      return { title: "No one left to ask", detail: why || null };
    }
    case "picked": return {
      title: by ? `${by} chose ${entry.installer?.name ?? "an installer"}` : `${entry.installer?.name ?? "An installer"} was chosen by hand`,
      detail: null,
    };
    case "set_out": return { title: `${who} set out`, detail: null };
    case "started": return { title: `${who} started the installation`, detail: null };
    case "problem_reported": return { title: `${who} reported a problem`, detail: quoted(entry.reason) };
    case "resumed": return { title: by ? `${by} let work on the installation start again` : "Work on the installation started again", detail: null };
    case "overdue": return { title: "The booked time passed before the installation was finished", detail: null };
    case "rescheduled": return { title: by ? `${by} moved the installation to another time` : "The installation was moved to another time", detail: entry.reason };
    case "returned": return { title: "The job went back to be offered again", detail: entry.reason };
    case "completed": return { title: "Installation completed", detail: null };
    case "cancelled": return { title: by ? `${by} cancelled the installation` : "Installation cancelled", detail: entry.reason };
    default: return { title: "Update", detail: entry.reason };
  }
}
