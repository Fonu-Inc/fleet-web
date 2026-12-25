import type { InstallerPasskey } from "@truckmoov/api/auth/installer-passkeys";
import type { ServerErrorResponse } from "@truckmoov/api/lib/types";
import { useQuery } from "@tanstack/react-query";
import {
  installerPasskeysQueryOptions, useRemoveInstallerPasskey,
} from "@truckmoov/api/auth/installer-passkeys";
import { formatDayMonthYear } from "@truckmoov/app-core/utils/time-utils";
import {
  Laptop, Plus,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import { useAddPasskey } from "@/features/auth/hooks/useAddPasskey";
import { useConfirmAction } from "@/shared/hooks/useConfirmAction";

function usedLabel({ lastUsedAt }: InstallerPasskey) {
  if (!lastUsedAt)
    return "";
  const used = formatDayMonthYear(lastUsedAt);
  return `, used ${used === formatDayMonthYear(new Date()) ? "today" : used}`;
}

/** The installer's passkeys, in Account & Security. Render only when `canUsePasskeys()`. */
export function PasskeysCard({ hasAuthenticator }: { hasAuthenticator: boolean }) {
  const passkeys = useQuery(installerPasskeysQueryOptions());
  const remove = useRemoveInstallerPasskey();
  const {
    addPasskey, adding, passkeyDialog,
  } = useAddPasskey();
  const {
    confirm, confirmDialog,
  } = useConfirmAction();
  const others = (passkeys.data?.length ?? 0) - 1;

  function askToRemove({
    id, name,
  }: InstallerPasskey) {
    const after = others > 0
      ? `You can still use your other passkey${others > 1 ? "s" : ""}.`
      : hasAuthenticator
        ? "You can still use your authenticator app."
        : "You'll only need your password to sign in, and your recovery codes will stop working.";
    confirm({
      title: "Remove this passkey?",
      description: `${name} can no longer confirm your sign-in. ${after}`,
      confirmLabel: "Remove passkey",
      cancelLabel: "Keep it",
      onConfirm: () => remove.mutateAsync(id).then(
        () => void toast.success("Passkey removed."),
        (error: ServerErrorResponse) => void toast.error(error.message),
      ),
    });
  }

  return (
    <div className="rounded-xl border p-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-medium">Passkeys</p>
          <p className="text-xs text-muted-foreground">After your password, use your face, fingerprint or computer lock.</p>
        </div>
        <Button
          variant="outline"
          className="shrink-0 gap-2"
          loading={adding}
          onClick={addPasskey}
        >
          <Plus className="h-4 w-4" />
          Add a passkey
        </Button>
      </div>
      {passkeys.isLoadingError && (
        <p
          role="alert"
          className="mt-4 border-t pt-4 text-sm text-destructive"
        >
          Your passkeys could not be loaded.
          {" "}
          <button
            type="button"
            className="font-medium underline"
            onClick={() => passkeys.refetch()}
          >
            Try again
          </button>
        </p>
      )}
      {!!passkeys.data?.length && (
        <ul
          aria-label="Your passkeys"
          className="mt-4 divide-y border-t"
        >
          {passkeys.data.map(passkey => (
            <li
              key={passkey.id}
              className="flex items-center gap-3 py-3 last:pb-0"
            >
              <Laptop className="h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{passkey.name}</p>
                <p className="text-xs text-muted-foreground">{`Added ${formatDayMonthYear(passkey.createdAt)}${usedLabel(passkey)}`}</p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive"
                aria-label={`Remove ${passkey.name}`}
                onClick={() => askToRemove(passkey)}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
      {confirmDialog}
      {passkeyDialog}
    </div>
  );
}
