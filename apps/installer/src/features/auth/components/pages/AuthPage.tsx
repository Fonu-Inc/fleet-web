import { Link } from "react-router";
import { InstallerSignInForm } from "@/features/auth/components/forms/InstallerSignInForm";
import {
  signInPath, useSignInAccount,
} from "@/features/auth/utils/signInAccount";

/** Rendered inside AuthLayout, which supplies the branding panel and mobile logo. */
export default function AuthPage() {
  const account = useSignInAccount();

  return (
    <div className="w-full max-w-sm space-y-6">
      <div className="text-left">
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">
          {account === "partner" ? "Device partner sign in" : "Installer sign in"}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {account === "partner" ? "Sign in to manage your devices, stock and installers." : "Sign in to manage your installation jobs."}
        </p>
      </div>

      <InstallerSignInForm />
      <p className="text-center text-sm text-muted-foreground">
        {account === "partner" ? "Installer? " : "Device partner? "}
        <Link
          to={signInPath(account === "partner" ? "installer" : "partner")}
          className="font-medium text-primary hover:underline"
        >
          Sign in here
        </Link>
      </p>
    </div>
  );
}
