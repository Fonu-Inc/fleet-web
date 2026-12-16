import type { MessageCostEstimate } from "@truckmoov/api/auth";
import { useQuery } from "@tanstack/react-query";
import { getMessageCostEstimateQueryOptions } from "@truckmoov/api/auth";
import { formatNgn } from "@/features/data-bundle/utils/dataBundle";

/** True when the estimate says the send can go ahead. */
export function canSendAt(estimate?: MessageCostEstimate) {
  return Boolean(estimate?.available && estimate.enoughBalance);
}

/** The price button label for a send: "Send for ₦6.00", or "Send (included in your plan)". */
export function sendLabel(estimate?: MessageCostEstimate) {
  if (!estimate?.available)
    return "Send";
  return estimate.totalKobo > 0 ? `Send for ${formatNgn(estimate.totalKobo / 100)}` : "Send (included in your plan)";
}

export function useMessageCost(channel: "sms" | "whatsapp", quantity = 1) {
  return useQuery(getMessageCostEstimateQueryOptions(
    channel,
    quantity,
  ));
}
