import {
  Clock,
  Mail,
  Phone,
} from "lucide-react";
import { SectionContainer } from "@/shared/components/layout/SectionContainer";
import { SectionHeader } from "@/shared/components/layout/SectionHeader";
import { env } from "@/shared/env/env";

type SupportContacts = {
  email: string;
  phone: string | null;
  responseTimeHours: number;
};

const FALLBACK: SupportContacts = {
  email: "support@truckmoov.com",
  phone: null,
  responseTimeHours: 24,
};

/** The contacts admins set in Support Preferences; refreshed every five minutes. */
async function supportContacts(): Promise<SupportContacts> {
  try {
    const res = await fetch(
      `${env.NEXT_PUBLIC_BACKEND_URL}/auth/onboarding/support-contacts`,
      { next: { revalidate: 300 } },
    );
    if (!res.ok)
      return FALLBACK;
    const body = await res.json() as { data?: SupportContacts };
    return body.data ?? FALLBACK;
  }
  catch {
    return FALLBACK;
  }
}

export async function SupportSection() {
  const contacts = await supportContacts();
  const items = [
    {
      icon: Mail,
      label: "Email",
      value: contacts.email,
      href: `mailto:${contacts.email}`,
    },
    ...(contacts.phone
      ? [
          {
            icon: Phone,
            label: "Phone",
            value: contacts.phone,
            href: `tel:${contacts.phone.replace(
              /\s/g,
              "",
            )}`,
          },
        ]
      : []),
    {
      icon: Clock,
      label: "First response",
      value: `Within ${contacts.responseTimeHours} hours`,
      href: null,
    },
  ];

  return (
    <SectionContainer rootClassName="py-16 lg:py-[55px]">
      <div
        id="support"
        className="mx-auto max-w-[1100px] scroll-mt-24"
      >
        <SectionHeader
          eyebrow="Support"
          title="We're here when you need us"
          description="Questions about your account, devices or billing? Reach our support team directly."
        />
        <ul className="mt-10 grid gap-4 sm:grid-cols-3">
          {items.map(item => (
            <li
              key={item.label}
              className="rounded-2xl border border-black/10 p-6"
            >
              <item.icon className="size-5 text-brand" />
              <p className="mt-4 text-sm text-black/60">{item.label}</p>
              {item.href
                ? (
                    <a
                      href={item.href}
                      className="mt-1 block break-words text-lg font-semibold text-heading hover:text-brand-deep"
                    >
                      {item.value}
                    </a>
                  )
                : <p className="mt-1 text-lg font-semibold text-heading">{item.value}</p>}
            </li>
          ))}
        </ul>
      </div>
    </SectionContainer>
  );
}
