import type { LucideIcon } from "lucide-react";
import type { BackOfficePersona } from "@/shared/utils/backOffice";
import {
  Building2,
  Check,
  ChevronDown,
  Headphones,
  Users,
} from "lucide-react";
import { Button } from "@/components/shadcn/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/shadcn/dropdown-menu";
import { useBackOfficeStore } from "@/shared/stores/backOfficeStore";
import {
  BACK_OFFICE_PERSONAS, personaLabel,
} from "@/shared/utils/backOffice";

const FLEET_PROVIDER_ROLES: {
  key: BackOfficePersona | null;
  label: string;
  description: string;
  icon: LucideIcon;
}[] = [
  {
    key: null,
    label: "Platform Admin",
    description: "Read-only oversight of devices",
    icon: Building2,
  },
  ...BACK_OFFICE_PERSONAS.map(persona => ({
    ...persona,
    icon: persona.key === "customer_support_partner" ? Headphones : Building2,
  })),
];

/**
 * The design app's Quick Demo Access picker, limited to the roles this portal
 * serves (Fleet Provider Roles).
 *
 * ponytail: the design signs straight in as a demo user. Here a persona is a
 * restricted view of a real Platform Admin session, so picking one only
 * remembers the choice; the email form below still signs in, and the persona
 * applies once it does.
 */
export function QuickDemoAccess() {
  const pending = useBackOfficeStore(s => s.pending);
  const choose = useBackOfficeStore(s => s.choose);

  return (
    <div className="space-y-2">
      <div className="flex justify-center">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              className="w-full max-w-xs gap-2"
            >
              <Users className="h-4 w-4" />
              {pending ? personaLabel(pending) : "Quick Demo Access"}
              <ChevronDown className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-72 max-h-[min(70vh,26rem)] overflow-y-auto overscroll-contain">
            <DropdownMenuLabel className="px-2 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Fleet Provider Roles</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {FLEET_PROVIDER_ROLES.map(({
              key, label, description, icon: Icon,
            }) => (
              <DropdownMenuItem
                key={label}
                onSelect={() => choose(key)}
                className="flex flex-col items-start gap-0.5 cursor-pointer py-2"
              >
                <div className="flex w-full items-center gap-2">
                  <Icon className="h-4 w-4 text-primary" />
                  <span className="font-medium">{label}</span>
                  {pending === key && <Check className="ml-auto h-4 w-4 text-primary" />}
                </div>
                <span className="text-xs text-muted-foreground pl-6">{description}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {pending && (
        <p className="text-center text-xs text-muted-foreground">
          {`Sign in with a Platform Admin account to open the ${personaLabel(pending)} demo.`}
        </p>
      )}
    </div>
  );
}
