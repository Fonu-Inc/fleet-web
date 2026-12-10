import { SimInventoryTab } from "@/features/sims/components/ui/inventory/SimInventoryTab";
import { PageTitle } from "@/shared/components/layout/PageTitle";

/**
 * Fleetflow's IoT SIMs page. The design dropped its Activation tab on 10 Dec,
 * so this is the SIM inventory alone, with no tab bar.
 */
export default function PlatformSIMs() {
  return (
    <div className="space-y-6">
      <PageTitle
        title="SIM Inventory"
        description="View and manage available IoT SIM cards, monitor stock levels, and track SIM inventory across the platform."
      />
      <SimInventoryTab />
    </div>
  );
}
