import { Link } from "wouter";
import { ShieldAlert } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";

/**
 * Renders its children only for admin accounts. This is a courtesy for the page: the server
 * checks admin rights again on every /api/admin request, so hiding the page is not the protection.
 */
export function AdminGate({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();

  if (isLoading) return null;
  if (user?.isAdmin) return <>{children}</>;

  return (
    <DashboardLayout>
      <div className="max-w-md mx-auto py-24 text-center space-y-5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-muted">
          <ShieldAlert className="h-6 w-6 text-muted-foreground" />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-semibold text-foreground">Admins only</h1>
          <p className="text-sm text-muted-foreground">Your account doesn't have access to the question editor.</p>
        </div>
        <Button variant="outline" asChild>
          <Link href="/dashboard">Back to dashboard</Link>
        </Button>
      </div>
    </DashboardLayout>
  );
}
