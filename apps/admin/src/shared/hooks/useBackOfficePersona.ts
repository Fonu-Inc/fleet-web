import { useBackOfficeStore } from "@/shared/stores/backOfficeStore";
import { personaOfRole } from "@/shared/utils/backOffice";
import { useAuthStore } from "@/stores/authStore";

/** The active persona: fixed by a back-office role, else the Platform Admin's Quick Demo Access choice. */
export function useBackOfficePersona() {
  const role = useAuthStore(s => s.user?.role);
  const demo = useBackOfficeStore(s => s.persona);
  return personaOfRole(role) ?? demo;
}
