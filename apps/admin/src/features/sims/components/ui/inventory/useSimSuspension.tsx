import type { SimRow } from "./simInventoryShared";
import { useSuspendSystemSim } from "@truckmoov/api/auth";
import { toast } from "sonner";
import { useConfirmAction } from "@/shared/hooks/useConfirmAction";

const NETWORK_NOTE = "Marked in our system only; the mobile network has not been told.";

export function useSimSuspension() {
  const suspendMutation = useSuspendSystemSim();
  const {
    confirm, confirmDialog,
  } = useConfirmAction();

  const applyOne = async (sim: SimRow, suspend: boolean) => {
    try {
      await suspendMutation.mutateAsync({
        id: sim.id,
        data: { suspend },
      });
      toast.success(
        suspend ? "SIM suspended" : "SIM reinstated",
        { description: NETWORK_NOTE },
      );
    }
    catch (error) {
      toast.error(error instanceof Error ? error.message : "Request failed");
    }
  };

  const suspendOne = (sim: SimRow) => confirm({
    title: "Suspend SIM?",
    description: `SIM ${sim.iccid} will be marked suspended in our system. The mobile network will not be told.`,
    confirmLabel: "Suspend",
    onConfirm: () => applyOne(
      sim,
      true,
    ),
  });

  const reinstateOne = (sim: SimRow) => applyOne(
    sim,
    false,
  );

  return {
    suspendOne,
    reinstateOne,
    confirmDialog,
    isPending: suspendMutation.isPending,
  };
}
