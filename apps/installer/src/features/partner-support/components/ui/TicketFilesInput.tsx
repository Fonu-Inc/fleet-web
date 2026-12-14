import { formatBytes } from "@truckmoov/app-core/utils/general-utils";
import { toast } from "sonner";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  MAX_TICKET_FILES, TICKET_FILE_ACCEPT,
} from "@/features/partner-support/utils/support";

const MAX_BYTES = 10 * 1024 * 1024;

function pick(list: FileList | null) {
  const all = Array.from(list ?? []);
  const fit = all.filter(f => f.size <= MAX_BYTES);
  if (fit.length < all.length)
    toast.error("Files over 10 MB were left out.");
  if (fit.length > MAX_TICKET_FILES)
    toast.error(`Only the first ${MAX_TICKET_FILES} files are attached.`);
  return fit.slice(
    0,
    MAX_TICKET_FILES,
  );
}

/** Up to five files, sent once the ticket is raised. */
export function TicketFilesInput({
  id, files, onChange,
}: {
  id: string;
  files: File[];
  onChange: (files: File[]) => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>Attachments</Label>
      <Input
        id={id}
        type="file"
        multiple
        accept={TICKET_FILE_ACCEPT}
        onChange={e => onChange(pick(e.target.files))}
      />
      <p className="text-xs text-muted-foreground">{`Up to ${MAX_TICKET_FILES} files, 10 MB each: images, PDF, Word, Excel, CSV or text.`}</p>
      {files.length > 0 && (
        <div className="space-y-1">
          {files.map(f => (
            <p
              key={`${f.name}-${f.size}`}
              className="rounded-lg border px-3 py-2 text-xs"
            >
              {`${f.name} · ${formatBytes(f.size)}`}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
