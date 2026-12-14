import type { DriverFormData } from "@/components/drivers/DriverFormDialog";
import type { DriverRow } from "@/features/drivers/utils/driverRows";
import { useQueryClient } from "@tanstack/react-query";
import {
  FLEET_QUERY_KEY, useDeleteDriver, useUpdateDriver,
} from "@truckmoov/api/fleet";
import { useMemo } from "react";
import { toast } from "sonner";
import { DriverFormDialog } from "@/components/drivers/DriverFormDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/shadcn/alert-dialog";
import {
  toDriverFormValues, toDriverInput,
} from "@/features/drivers/utils/driverRows";

/** The add-driver form, prefilled, saving through PATCH /fleet/drivers/:id. */
export function EditDriverDialog({
  driver, onClose,
}: {
  driver: DriverRow | null;
  onClose: () => void;
}) {
  const updateDriver = useUpdateDriver();
  const formDriver = useMemo(
    () => (driver ? toDriverFormValues(driver) : null),
    [driver],
  );

  const handleSubmit = async (data: DriverFormData) => {
    if (!driver)
      return false;
    try {
      await updateDriver.mutateAsync({
        id: driver.id,
        data: toDriverInput(data),
      });
      toast.success("Driver updated");
      return true;
    }
    catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save driver");
      return false;
    }
  };

  return (
    <DriverFormDialog
      open={Boolean(driver)}
      onOpenChange={(open) => {
        if (!open)
          onClose();
      }}
      driver={formDriver}
      onSubmit={handleSubmit}
      isSubmitting={updateDriver.isPending}
    />
  );
}

/** Confirms, then deletes the driver. Their vehicle is unassigned and they leave their group. */
export function DeleteDriverDialog({
  driver, onClose,
}: {
  driver: DriverRow | null;
  onClose: () => void;
}) {
  const deleteDriver = useDeleteDriver();
  const queryClient = useQueryClient();

  const handleDelete = () => {
    if (!driver)
      return;
    deleteDriver.mutate(
      { id: driver.id },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({ queryKey: FLEET_QUERY_KEY.driverGroups });
          toast.success(`${driver.name} deleted`);
          onClose();
        },
        onError: error => toast.error(error.message),
      },
    );
  };

  return (
    <AlertDialog
      open={Boolean(driver)}
      onOpenChange={(open) => {
        if (!open && !deleteDriver.isPending)
          onClose();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this driver?</AlertDialogTitle>
          <AlertDialogDescription>
            {driver?.name}
            {" "}
            will be removed from your drivers, unassigned from their vehicle and taken out of their driver group. This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleteDriver.isPending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            disabled={deleteDriver.isPending}
            onClick={(event) => {
              event.preventDefault();
              handleDelete();
            }}
          >
            Delete Driver
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
