import { Keyboard } from "lucide-react";
import {
  useEffect, useState,
} from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { SHORTCUTS } from "@/hooks/useKeyboardShortcuts";

const shortcuts: Array<{
  keys: string[]; description: string;
}> = [
  {
    keys: [
      SHORTCUTS.search.display(),
      "/",
    ],
    description: "Search pages",
  },
  {
    keys: ["?"],
    description: "Show keyboard shortcuts",
  },
  {
    keys: [SHORTCUTS.escape.display()],
    description: "Close a dialog or menu",
  },
];

type KeyboardShortcutsDialogProps = {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export function KeyboardShortcutsDialog({
  open: controlledOpen, onOpenChange,
}: KeyboardShortcutsDialogProps = {}) {
  const [
    internalOpen,
    setInternalOpen,
  ] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;
  const setOpen = (v: boolean) => {
    if (!isControlled)
      setInternalOpen(v);
    onOpenChange?.(v);
  };

  useEffect(
    () => {
      const handleKeyDown = (e: KeyboardEvent) => {
        const target = e.target as HTMLElement;
        if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
          return;
        if (e.key === "?") {
          e.preventDefault();
          setOpen(true);
        }
      };

      window.addEventListener(
        "keydown",
        handleKeyDown,
      );
      return () => window.removeEventListener(
        "keydown",
        handleKeyDown,
      );
    },
    [],
  );

  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Keyboard className="h-5 w-5 text-muted-foreground" />
            Keyboard shortcuts
          </DialogTitle>
          <DialogDescription>
            Work faster without the mouse.
          </DialogDescription>
        </DialogHeader>
        <ul className="divide-y divide-border/60 rounded-lg border border-border/60">
          {shortcuts.map(item => (
            <li
              key={item.description}
              className="flex items-center justify-between gap-4 px-3 py-2.5"
            >
              <span className="text-sm">{item.description}</span>
              <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                {item.keys.map((key, i) => (
                  <span
                    key={key}
                    className="flex items-center gap-1.5"
                  >
                    {i > 0 && "or"}
                    <kbd className="inline-flex h-6 min-w-6 items-center justify-center rounded border border-border bg-muted px-1.5 font-mono text-xs font-medium text-foreground">
                      {key}
                    </kbd>
                  </span>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
