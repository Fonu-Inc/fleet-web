import {
  INSTALLER_KYC_TIME_SLOTS, INSTALLER_KYC_WORKING_DAYS,
} from "@truckmoov/api/auth/installer-kyc";

type WorkingDay = (typeof INSTALLER_KYC_WORKING_DAYS)[number];
type TimeSlot = (typeof INSTALLER_KYC_TIME_SLOTS)[number];

/** "mon" → "Mon". */
export const dayLabel = (day: string) => day.charAt(0).toUpperCase() + day.slice(1);
/** "08:00-10:00" → "08:00 - 10:00". */
export function slotLabel(slot: string) {
  return slot.replace(
    "-",
    " - ",
  );
}

/** The installer KYC lists, as the design spells them. */
export const WORKING_DAYS = INSTALLER_KYC_WORKING_DAYS.map(dayLabel);
export const TIME_SLOTS = INSTALLER_KYC_TIME_SLOTS.map(slotLabel);

export const dayValue = (label: string) => INSTALLER_KYC_WORKING_DAYS.find(d => dayLabel(d) === label) as WorkingDay;
export const slotValue = (label: string) => INSTALLER_KYC_TIME_SLOTS.find(s => slotLabel(s) === label) as TimeSlot;
