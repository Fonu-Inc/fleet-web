import { Cpu } from "lucide-react";
import { useNavigate } from "react-router";
import { Button } from "@/components/shadcn/button";
import { SignInForm } from "@/features/auth/components/forms/SignInForm";
import {
  DEMO_SESSION_ENABLED, useAuthStore,
} from "@/features/auth/stores/authStore";

/** Rendered inside AuthLayout, which supplies the branding panel and mobile logo. */
export default function AuthPage() {
  const navigate = useNavigate();
  const startDemoSession = useAuthStore(s => s.startDemoSession);

  return (
    <div className="w-full max-w-sm space-y-6">
      <div className="text-left">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Cpu className="h-5 w-5" />
        </div>
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">Device partner sign in</h2>
        <p className="mt-1 text-sm text-muted-foreground">Sign in to manage your device stock, installers and installations.</p>
      </div>

      <SignInForm />

      {DEMO_SESSION_ENABLED && (
        <div className="space-y-2 border-t border-border pt-4">
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => {
              startDemoSession();
              navigate(
                "/get-started",
                { replace: true },
              );
            }}
          >
            Continue with demo data
          </Button>
          <p className="text-center text-xs text-muted-foreground">Dev only. Opens the portal with sample data and no account.</p>
        </div>
      )}
    </div>
  );
}
