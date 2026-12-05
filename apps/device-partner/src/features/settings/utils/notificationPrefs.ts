export type NotificationGroup = {
  title: string;
  description: string;
  items: {
    key: string;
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
        description: "Receive notifications by email.",
      },
      {
        key: "inPlatform",
        label: "In-platform alerts",
        description: "Show notifications in the notification bell.",
      },
    ],
  },
];

/** Everything on by default. */
export const DEFAULT_NOTIFICATION_PREFS: Record<string, boolean> = Object.fromEntries(NOTIFICATION_GROUPS.flatMap(g => g.items.map(i => [
  i.key,
  true,
])));

export const SESSION_TIMEOUTS = [
  {
    value: "15",
    label: "15 minutes",
  },
  {
    value: "30",
    label: "30 minutes",
  },
  {
    value: "60",
    label: "1 hour",
  },
  {
    value: "120",
    label: "2 hours",
  },
  {
    value: "240",
    label: "4 hours",
  },
  {
    value: "480",
    label: "8 hours",
  },
];
