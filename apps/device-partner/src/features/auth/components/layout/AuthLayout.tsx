import { AuthBrandingPanel } from "@truckmoov/reusables/components/layouts/AuthBrandingPanel";
import { Outlet } from "react-router";

/** Layout route for the device partner auth screen. */
export function AuthLayout() {
  return (
    <AuthBrandingPanel subtitle="Device Partner Portal">
      <Outlet />
    </AuthBrandingPanel>
  );
}
