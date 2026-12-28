/** What "Assign the rest for me" would do for a request, given the units the partner ticked. */
export type AssignRestPlan = {
  /** Shown while fewer units than requested are ticked. */
  show: boolean;
  label: string;
  /** Off when stock is short and the customer did not agree to wait, or nothing could go now. */
  enabled: boolean;
  byPartner: number;
  bySystem: number;
  /** Units the customer waits for; 0 unless they agreed to wait. */
  waitingFor: number;
  /** Units missing before the request can be approved in full; 0 when it can be. */
  moreNeeded: number;
};

export function planAssignRest({
  needed, available, picked, waitForRemainder,
}: {
  needed: number;
  available: number;
  picked: number;
  waitForRemainder: boolean;
}): AssignRestPlan {
  const goingNow = Math.min(
    needed,
    available,
  );
  const short = needed - goingNow;
  const enabled = goingNow > 0 && (short === 0 || waitForRemainder);
  const bySystem = Math.max(
    0,
    goingNow - picked,
  );
  return {
    // Nothing left for the system to pick once every unit in stock is ticked.
    show: picked < needed && (bySystem > 0 || !enabled),
    label: picked === 0 ? `Assign all ${needed} for me` : "Assign the rest for me",
    enabled,
    byPartner: picked,
    bySystem,
    waitingFor: waitForRemainder ? short : 0,
    moreNeeded: waitForRemainder ? 0 : short,
  };
}

export function assignRestSummary(plan: AssignRestPlan) {
  const units = (n: number) => `${n} unit${n === 1 ? "" : "s"}`;
  const split = `${plan.byPartner} chosen by you, ${plan.bySystem} by the system.`;
  if (!plan.waitingFor)
    return split;
  return `${split} ${units(plan.byPartner + plan.bySystem)} go now; the customer waits for the other ${plan.waitingFor}.`;
}
