import type { PartnerNotificationPreferences } from "@truckmoov/api/auth/device-partner";
import { SESSION_TIMEOUT_MINUTES } from "@truckmoov/api/auth";

export type NotificationGroup = {
  title: string;
  description: string;
  items: {
    key: keyof PartnerNotificationPreferences;
    label: string;
    description: string;
  }[];
};

export const NOTIFICATION_GROUPS: NotificationGroup[] = [
  {
    title: "Devices & Stock",
    description: "Updates about your device models and the stock you hold.",
    items: [
      {
        key: "modelDecisions",
        label: "Device model decisions",
        description: "Tell me when a device model is approved, rejected or blocked.",
      },
      {
        key: "lowStock",
        label: "Low stock",
        description: "Alert me when available stock for a model is running low.",
      },
      {
        key: "stockWaitlist",
        label: "Stock waitlist",
        description: "Tell me when customers are waiting for a model that is out of stock.",
      },
    ],
  },
  {
    title: "Installations",
    description: "Updates about installations handled by your installers.",
    items: [
      {
        key: "newInstallations",
        label: "New installations",
        description: "Tell me when a new installation is scheduled for my devices.",
      },
      {
        key: "requiresAttention",
        label: "Installations requiring attention",
        description: "Alert me when no installer is available for an installation.",
      },
      {
        key: "installationIssues",
        label: "Issues reported",
        description: "Tell me when an installer reports an issue on an installation.",
      },
      {
        key: "installationsCompleted",
        label: "Completed installations",
        description: "Tell me when an installation is completed.",
      },
    ],
  },
  {
    title: "Installers",
    description: "Updates about the installers in your pool.",
    items: [
      {
        key: "installerVerification",
        label: "Installer verification",
        description: "Tell me when an invited installer completes their verification.",
      },
      {
        key: "offerResponses",
        label: "Offer responses",
        description: "Tell me when an installer accepts or rejects an installation offer.",
      },
    ],
  },
  {
    title: "Support",
    description: "Updates about the tickets you raise with FleetPro.",
    items: [
      {
        key: "support",
        label: "Support ticket updates",
        description: "Tell me when FleetPro responds to a support ticket.",
      },
    ],
  },
  {
    title: "How You Are Notified",
    description: "Choose where your notifications reach you.",
    items: [
      {
        key: "email",
        label: "Email alerts",
        description: "Receive a digest email of new notifications, sent at most every 15 minutes.",
      },
      {
        key: "inPlatform",
        label: "In-platform alerts",
        description: "Show notifications in the notification bell.",
      },
    ],
  },
];

const TIMEOUT_LABELS: Record<number, string> = {
  15: "15 minutes",
  30: "30 minutes",
  60: "1 hour",
  120: "2 hours",
  240: "4 hours",
  480: "8 hours",
};

export const SESSION_TIMEOUTS = SESSION_TIMEOUT_MINUTES.map(m => ({
  value: String(m),
  label: TIMEOUT_LABELS[m],
}));
