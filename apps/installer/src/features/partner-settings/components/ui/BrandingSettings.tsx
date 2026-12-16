import type {
  BrandColorKey, BrandColors,
} from "@/shared/utils/branding";
import {
  Image, Palette, RotateCcw, Save, Upload,
} from "lucide-react";
import {
  Fragment, useRef, useState,
} from "react";
import { toast } from "sonner";
import {
  Avatar, AvatarFallback, AvatarImage,
} from "@/components/shadcn/avatar";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { Separator } from "@/components/shadcn/separator";
import { useImageUpload } from "@/features/partner-settings/hooks/useImageUpload";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/shared/components/ui/Card";
import { usePartnerProfileStore } from "@/shared/stores/partnerProfileStore";
import {
  DEFAULT_BRAND_COLORS, invalidColorKeys,
} from "@/shared/utils/branding";

const GROUPS: {
  title: string;
  fields: {
    key: BrandColorKey;
    label: string;
    description: string;
  }[];
}[] = [
  {
    title: "Primary Colors",
    fields: [
      {
        key: "primary_color",
        label: "Primary",
        description: "Main brand color for buttons and links",
      },
      {
        key: "accent_color",
        label: "Accent",
        description: "Highlights and subtle accents",
      },
    ],
  },
  {
    title: "Status Colors",
    fields: [
      {
        key: "success_color",
        label: "Success",
        description: "Online, completed states",
      },
      {
        key: "warning_color",
        label: "Warning",
        description: "Caution, idle states",
      },
      {
        key: "destructive_color",
        label: "Destructive",
        description: "Errors, danger actions",
      },
    ],
  },
  {
    title: "Sidebar Colors",
    fields: [
      {
        key: "sidebar_bg_color",
        label: "Background",
        description: "Sidebar background",
      },
      {
        key: "sidebar_text_color",
        label: "Text",
        description: "Sidebar text and icons",
      },
      {
        key: "sidebar_accent_color",
        label: "Accent",
        description: "Active item highlight",
      },
    ],
  },
];

function ColorField({
  label, value, description, onChange,
}: {
  label: string;
  value: string;
  description: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-sm">{label}</Label>
      <div className="flex items-center gap-3">
        <div className="relative">
          <input
            type="color"
            aria-label={`${label} color`}
            value={value}
            onChange={e => onChange(e.target.value)}
            className="w-10 h-10 rounded-md border border-border cursor-pointer appearance-none bg-transparent p-0"
            style={{ WebkitAppearance: "none" }}
          />
        </div>
        <Input
          value={value}
          aria-label={`${label} hex code`}
          onChange={e => onChange(e.target.value)}
          className="w-28 font-mono text-xs uppercase"
          maxLength={7}
        />
      </div>
      <p className="text-xs text-muted-foreground">{description}</p>
    </div>
  );
}

/** Settings → Branding: the header profile picture and the portal colour palette. */
export function BrandingSettings() {
  const profileImage = usePartnerProfileStore(s => s.profileImage);
  const setProfileImage = usePartnerProfileStore(s => s.setProfileImage);
  const colors = usePartnerProfileStore(s => s.colors);
  const setColors = usePartnerProfileStore(s => s.setColors);
  const photo = useImageUpload(
    setProfileImage,
    "Profile picture",
  );
  const fileRef = useRef<HTMLInputElement>(null);
  const [
    edits,
    setEdits,
  ] = useState<BrandColors>({});
  const value = (k: BrandColorKey) => edits[k] ?? colors[k] ?? DEFAULT_BRAND_COLORS[k];
  const dirty = Object.keys(edits).length > 0;

  const save = () => {
    if (invalidColorKeys(edits).length) {
      toast.error("Enter each color as a 6-digit code, for example #E6A817.");
      return;
    }
    setColors({
      ...colors,
      ...edits,
    }).then(
      () => {
        setEdits({});
        toast.success("Branding saved.");
      },
      (error: Error) => toast.error(error.message),
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <Card className="bg-card/50 border-border/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Image className="h-5 w-5" />
              Profile Picture
            </CardTitle>
            <CardDescription>Upload your profile picture. It appears beside your name at the top of the portal.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-6">
              <Avatar className="h-20 w-20 rounded-lg">
                {profileImage && (
                  <AvatarImage
                    src={profileImage}
                    alt="Profile Picture"
                    className="object-contain"
                  />
                )}
                <AvatarFallback className="bg-primary/20 text-primary text-xl rounded-lg">Photo</AvatarFallback>
              </Avatar>
              <div className="space-y-2">
                <input
                  ref={fileRef}
                  type="file"
                  aria-label="Upload Photo"
                  accept="image/png,image/jpeg,image/svg+xml,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    void photo.upload(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <Button
                  variant="outline"
                  size="sm"
                  disabled={photo.busy}
                  onClick={() => fileRef.current?.click()}
                >
                  <Upload className="h-4 w-4 mr-2" />
                  {photo.busy ? "Uploading..." : "Upload Photo"}
                </Button>
                <p className="text-xs text-muted-foreground">PNG, JPG, SVG or WebP. Max 2MB.</p>
                {profileImage && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs text-destructive"
                    onClick={photo.remove}
                  >
                    Remove photo
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-6">
        <Card className="bg-card/50 border-border/50">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Palette className="h-5 w-5" />
                  Color Palette
                </CardTitle>
                <CardDescription>Customize your portal colors. Changes apply to your Device Partner portal.</CardDescription>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setEdits({});
                    setColors({}).then(
                      () => toast.success("Colors reset to the FleetPro defaults."),
                      (error: Error) => toast.error(error.message),
                    );
                  }}
                >
                  <RotateCcw className="h-4 w-4 mr-2" />
                  Reset
                </Button>
                <Button
                  size="sm"
                  disabled={!dirty}
                  onClick={save}
                >
                  <Save className="h-4 w-4 mr-2" />
                  Save Colors
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {GROUPS.map(group => (
              <Fragment key={group.title}>
                <div>
                  <h4 className="text-sm font-medium mb-3">{group.title}</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {group.fields.map(f => (
                      <ColorField
                        key={f.key}
                        label={f.label}
                        description={f.description}
                        value={value(f.key)}
                        onChange={v => setEdits(e => ({
                          ...e,
                          [f.key]: v,
                        }))}
                      />
                    ))}
                  </div>
                </div>
                <Separator />
              </Fragment>
            ))}
            <div>
              <h4 className="text-sm font-medium mb-3">Live Preview</h4>
              <div className="rounded-lg border border-border overflow-hidden">
                <div className="flex h-32">
                  <div
                    className="w-16 p-2 flex flex-col items-center gap-2"
                    style={{ backgroundColor: value("sidebar_bg_color") }}
                  >
                    <div
                      className="w-8 h-8 rounded-md flex items-center justify-center text-xs font-bold"
                      style={{
                        backgroundColor: value("primary_color"),
                        color: "#fff",
                      }}
                    >
                      T
                    </div>
                    <div
                      className="w-8 h-1 rounded"
                      style={{
                        backgroundColor: value("sidebar_text_color"),
                        opacity: 0.5,
                      }}
                    />
                    <div
                      className="w-10 h-6 rounded"
                      style={{ backgroundColor: value("sidebar_accent_color") }}
                    />
                    <div
                      className="w-8 h-1 rounded"
                      style={{
                        backgroundColor: value("sidebar_text_color"),
                        opacity: 0.3,
                      }}
                    />
                  </div>
                  <div className="flex-1 p-3 bg-background">
                    <div className="flex gap-2 mb-2">
                      <div
                        className="px-3 py-1 rounded text-xs text-white font-medium"
                        style={{ backgroundColor: value("primary_color") }}
                      >
                        Primary
                      </div>
                      <div
                        className="px-3 py-1 rounded text-xs text-white font-medium"
                        style={{ backgroundColor: value("accent_color") }}
                      >
                        Accent
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {([
                        [
                          "success_color",
                          "Online",
                        ],
                        [
                          "warning_color",
                          "Idle",
                        ],
                        [
                          "destructive_color",
                          "Error",
                        ],
                      ] as const).map(([
                        key,
                        label,
                      ]) => (
                        <div
                          key={key}
                          className="flex items-center gap-1"
                        >
                          <div
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: value(key) }}
                          />
                          <span className="text-[10px] text-muted-foreground">{label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
