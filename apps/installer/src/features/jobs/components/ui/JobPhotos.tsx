import type { JobEvidence } from "@/features/jobs/utils/evidenceUpload";
import {
  formatDateInTimezone,
  formatTime12InTimezone,
} from "@truckmoov/app-core/utils/time-utils";
import {
  ChevronLeft,
  ChevronRight,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Skeleton } from "@/components/shadcn/skeleton";
import { useEvidenceLink } from "@/features/jobs/hooks/useEvidenceLink";
import { cn } from "@/lib/utils";

/** One vehicle's photos. Selecting one opens it larger; `onRemove` adds the file name and the bin. */
export function JobPhotos({
  jobId, photos, zone, name, className, removeDisabled, onRemove,
}: {
  jobId: string;
  photos: JobEvidence[];
  zone: string;
  /** The plate, or the group's name when the photos belong to no vehicle. */
  name: string;
  className?: string;
  removeDisabled?: boolean;
  onRemove?: (photo: JobEvidence) => void;
}) {
  const [
    openId,
    setOpenId,
  ] = useState<string | null>(null);
  const index = photos.findIndex(p => p.id === openId);
  return (
    <>
      <div
        className={cn(
          "mt-3 grid gap-3",
          className,
        )}
      >
        {photos.map((photo, i) => (
          <div
            key={photo.id}
            className="overflow-hidden rounded-xl border"
          >
            <Thumbnail
              jobId={jobId}
              photo={photo}
              label={`Open photo ${i + 1} of ${photos.length}, ${name}`}
              onOpen={() => setOpenId(photo.id)}
            />
            {onRemove && (
              <div className="flex items-center justify-between gap-1 p-1.5">
                <p className="truncate text-[11px] text-muted-foreground">{photo.fileName}</p>
                <button
                  type="button"
                  aria-label={`Delete photo ${i + 1} of ${photos.length}, ${name}`}
                  disabled={removeDisabled}
                  onClick={() => onRemove(photo)}
                  className="text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
      <Dialog
        open={index >= 0}
        onOpenChange={open => !open && setOpenId(null)}
      >
        {index >= 0 && (
          <PhotoView
            jobId={jobId}
            photos={photos}
            zone={zone}
            index={index}
            name={name}
            onSelect={setOpenId}
          />
        )}
      </Dialog>
    </>
  );
}

function Thumbnail({
  jobId, photo, label, onOpen,
}: {
  jobId: string;
  photo: JobEvidence;
  label: string;
  onOpen: () => void;
}) {
  const link = useEvidenceLink(
    jobId,
    photo.id,
  );
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onOpen}
      className="block w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      {link.data
        ? (
            <img
              src={link.data}
              alt=""
              className="h-24 w-full object-cover"
            />
          )
        : <Skeleton className="h-24 w-full rounded-none" />}
    </button>
  );
}

function PhotoView({
  jobId, photos, zone, index, name, onSelect,
}: {
  jobId: string;
  photos: JobEvidence[];
  zone: string;
  index: number;
  name: string;
  onSelect: (id: string) => void;
}) {
  const photo = photos[index];
  const link = useEvidenceLink(
    jobId,
    photo.id,
  );
  // The link is short-lived, so a good answer can still point at a photo that no longer loads.
  const [
    brokenUrl,
    setBrokenUrl,
  ] = useState<string | null>(null);
  const failed = !link.isFetching && (link.isError || (!!link.data && link.data === brokenUrl));
  const day = formatDateInTimezone(
    photo.createdAt,
    zone,
    {
      year: undefined, hour: undefined, minute: undefined,
    },
  );
  const time = formatTime12InTimezone(
    photo.createdAt,
    zone,
  );
  return (
    <DialogContent className="max-w-2xl">
      <DialogHeader className="pr-8 text-left">
        <DialogTitle>{name}</DialogTitle>
        <DialogDescription>{`Photo ${index + 1} of ${photos.length} · ${day}, ${time}`}</DialogDescription>
      </DialogHeader>
      <div className="flex h-[60dvh] max-h-[430px] items-center justify-center overflow-hidden rounded-xl border bg-muted/40">
        {failed
          ? (
              <div className="space-y-3 p-4 text-center">
                <p className="text-sm text-muted-foreground">This photo could not be loaded.</p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setBrokenUrl(null);
                    void link.refetch();
                  }}
                >
                  Try again
                </Button>
              </div>
            )
          : link.data
            ? (
                <img
                  key={link.data}
                  src={link.data}
                  alt={`${name}, photo ${index + 1}`}
                  className="h-full w-full object-contain"
                  onError={() => setBrokenUrl(link.data)}
                />
              )
            : <Skeleton className="h-full w-full rounded-none" />}
      </div>
      <div className="flex justify-between gap-3">
        <Button
          variant="outline"
          disabled={index === 0}
          onClick={() => onSelect(photos[index - 1].id)}
        >
          <ChevronLeft className="mr-1.5 h-4 w-4" />
          Previous
        </Button>
        <Button
          variant="outline"
          disabled={index === photos.length - 1}
          onClick={() => onSelect(photos[index + 1].id)}
        >
          Next
          <ChevronRight className="ml-1.5 h-4 w-4" />
        </Button>
      </div>
    </DialogContent>
  );
}
