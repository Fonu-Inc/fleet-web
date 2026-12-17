import {
  Navigate, useSearchParams,
} from "react-router";
import { useAuthStore } from "@/features/auth/stores/authStore";

/** `/device-insights` from sent emails and pushes: the Device Summary tab of the role's Driver Insights, once the role is known. */
export default function DeviceInsightsRedirect() {
  const role = useAuthStore(s => s.user?.role);
  const [params] = useSearchParams();
  if (!role)
    return null;
  const day = params.get("day");
  const base = role === "OWNER_OPERATOR" ? "/driver-insights" : "/drivers/insights";
  return (
    <Navigate
      replace
      to={`${base}?insightTab=devices${day ? `&day=${day}` : ""}`}
    />
  );
}
