import type { InstallerJobDetail } from "@truckmoov/api/auth";
import type { JobEvidence } from "@/features/jobs/utils/evidenceUpload";
import {
  useDeleteInstallerEvidence,
  useInstallerOptions,
  useUploadInstallerEvidence,
} from "@truckmoov/api/auth";
import {
  Trash2,
  Upload,
} from "lucide-react";
import {
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import { Button } from "@/components/shadcn/button";
import { Skeleton } from "@/components/shadcn/skeleton";
import { useEvidenceLink } from "@/features/jobs/hooks/useEvidenceLink";
import {
  DEFAULT_EVIDENCE_CATEGORY,
  EVIDENCE_TYPES,
  evidenceErrorMessage,
  evidenceFileKey,
  MAX_EVIDENCE_BYTES,
  removeErrorMessage,
} from "@/features/jobs/utils/evidenceUpload";
import { unitDeviceLabel } from "@/features/jobs/utils/jobRows";
import {
  Card, CardContent, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";

/** The design's Installation Evidence card: one picker, count and photo grid per vehicle. */
export function EvidenceCard({ job }: { job: InstallerJobDetail }) {
  const upload = useUploadInstallerEvidence();
  const remove = useDeleteInstallerEvidence();
  const category = useInstallerOptions().data?.data.evidenceCategories[0]?.key ?? DEFAULT_EVIDENCE_CATEGORY;
  const fileRef = useRef<HTMLInputElement>(null);
  const vehicleRef = useRef("");
  const [
    sendingVehicle,
    setSendingVehicle,
  ] = useState<string | null>(null);
  const canUpload = job.actions.canUploadEvidence;

  // One request per photo, in turn, so each photo gets its own result.
  async function send(vehicleId: string, files: File[]) {
    const unique = [
      ...new Map(files.map(f => [
        evidenceFileKey(f),
        f,
      ])).values(),
    ];
    const valid = unique.filter((file) => {
      if (!EVIDENCE_TYPES.includes(file.type)) {
        toast.error(`${file.name}: use a JPG, PNG or WebP photo.`);
        return false;
      }
      if (file.size > MAX_EVIDENCE_BYTES) {
        toast.error(`${file.name}: the photo must be 10 MB or smaller.`);
        return false;
      }
      return true;
    });
    if (!valid.length)
      return;
    setSendingVehicle(vehicleId);
    let uploaded = 0;
    for (const file of valid) {
      try {
        await upload.mutateAsync({
          jobId: job.id,
          vehicleId,
          file,
          category,
        });
        uploaded += 1;
      }
      catch (error) {
        toast.error(`${file.name}: ${evidenceErrorMessage((error as { statusCode?: number }).statusCode)}`);
      }
    }
    setSendingVehicle(null);
    if (uploaded) {
      const plate = job.units.find(u => u.vehicleId === vehicleId)?.vehicle?.registrationNumber ?? "this vehicle";
      toast.success(`Photos added for ${plate}.`);
    }
  }

  function removePhoto(evidenceId: string) {
    remove.mutate(
      {
        jobId: job.id,
        evidenceId,
      },
      { onError: error => toast.error(removeErrorMessage(error.statusCode)) },
    );
  }

  const photoGrid = (items: JobEvidence[], plate: string) => (
    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
      {items.map(e => (
        <EvidencePhoto
          key={e.id}
          jobId={job.id}
          evidence={e}
          plate={plate}
          canRemove={canUpload && !remove.isPending}
          onRemove={() => removePhoto(e.id)}
        />
      ))}
    </div>
  );

  const legacy = job.evidence.filter(e => !e.vehicleId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Installation Evidence</CardTitle>
        <p className="text-sm text-muted-foreground">Upload photos of the completed fitting for each vehicle.</p>
      </CardHeader>
      <CardContent className="space-y-3">
        <input
          ref={fileRef}
          type="file"
          accept={EVIDENCE_TYPES.join(",")}
          multiple
          hidden
          onChange={(e) => {
            const vehicleId = vehicleRef.current;
            vehicleRef.current = "";
            if (vehicleId && e.target.files?.length) {
              void send(
                vehicleId,
                Array.from(e.target.files),
              );
            }
            e.target.value = "";
          }}
        />
        {job.units.filter(u => u.vehicleId).map((u) => {
          const vehicleId = u.vehicleId as string;
          const plate = u.vehicle?.registrationNumber ?? `Unit ${u.index + 1}`;
          const own = job.evidence.filter(e => e.vehicleId === vehicleId);
          return (
            <div
              key={u.index}
              className="rounded-xl border p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">{plate}</p>
                  <p className="text-xs text-muted-foreground">
                    {u.vehicle ? `${u.vehicle.make} ${u.vehicle.model}` : "-"}
                    {" · "}
                    {unitDeviceLabel(u)}
                    {" · "}
                    {own.length}
                    {" photo(s)"}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-2"
                  disabled={!canUpload || sendingVehicle !== null}
                  loading={sendingVehicle === vehicleId}
                  onClick={() => {
                    vehicleRef.current = vehicleId;
                    fileRef.current?.click();
                  }}
                >
                  <Upload className="h-4 w-4" />
                  {" "}
                  Attach Photos
                </Button>
              </div>
              {own.length > 0 && photoGrid(
                own,
                plate,
              )}
            </div>
          );
        })}
        {/* Photos uploaded before evidence was kept per vehicle; they count for every vehicle. */}
        {legacy.length > 0 && (
          <div className="rounded-xl border p-4">
            <p className="text-sm font-semibold">Earlier photos</p>
            {photoGrid(
              legacy,
              "Earlier photo",
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function EvidencePhoto({
  jobId, evidence, plate, canRemove, onRemove,
}: {
  jobId: string;
  evidence: JobEvidence;
  plate: string;
  canRemove: boolean;
  onRemove: () => void;
}) {
  const link = useEvidenceLink(
    jobId,
    evidence.id,
  );
  return (
    <div className="overflow-hidden rounded-xl border">
      {link.data
        ? (
            <img
              src={link.data}
              alt={`${plate}, ${evidence.fileName}`}
              className="h-24 w-full object-cover"
            />
          )
        : <Skeleton className="h-24 w-full rounded-none" />}
      <div className="flex items-center justify-between gap-1 p-1.5">
        <p className="truncate text-[11px] text-muted-foreground">{evidence.fileName}</p>
        <button
          type="button"
          aria-label="Remove photo"
          disabled={!canRemove}
          onClick={onRemove}
          className="text-destructive"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
