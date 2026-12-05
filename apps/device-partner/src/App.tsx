import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@truckmoov/api/lib/query-client";
import { ErrorBoundary } from "@truckmoov/reusables/components/ErrorBoundary";
import { useEffect } from "react";
import { Outlet } from "react-router";
import { Toaster as Sonner } from "@/components/shadcn/sonner";
import { AuthGuard } from "@/features/auth/components/providers/AuthGuard";
import { useAuthStore } from "@/features/auth/stores/authStore";
import { ThemeProvider } from "@/shared/components/providers/ThemeProvider";

/** Root layout route (pathless): the provider tower and the auth gate. Routes live in shared/lib/route.tsx. */
function App() {
  useEffect(
    () => {
      void useAuthStore.getState().bootstrapFromSession();
    },
    [],
  );

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
      disableTransitionOnChange
    >
      <QueryClientProvider client={queryClient}>
        <Sonner />
        <AuthGuard>
          <ErrorBoundary variant="page">
            <Outlet />
          </ErrorBoundary>
        </AuthGuard>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
