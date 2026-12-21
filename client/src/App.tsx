import { Switch, Route, useLocation } from "wouter";
import { Suspense, lazy, useEffect } from "react";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/use-auth";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { PublicRoute } from "@/components/auth/PublicRoute";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { ThemeProvider } from "@/components/theme-provider";
import NotFound from "@/pages/not-found";
import Home from "@/pages/Home";
import AuthPage from "@/pages/AuthPage";
import Dashboard from "@/pages/Dashboard";
import About from "@/pages/About";
import Courses from "@/pages/Courses";
import Pricing from "@/pages/Pricing";
import HonourRoll from "@/pages/HonourRoll";
import SubscriptionSuccess from "@/pages/SubscriptionSuccess";
import Account from "@/pages/Account";
import Practice from "@/pages/Practice";
import PracticeCategory from "@/pages/PracticeCategory";
import PracticeSetup from "@/pages/PracticeSetup";
import PracticeConfirm from "@/pages/PracticeConfirm";
import PracticeSession from "@/pages/PracticeSession";
import PracticeHistory from "@/pages/PracticeHistory";
import { PracticeAccessGate } from "@/components/practice/PracticeAccessGate";
import { AdminGate } from "@/components/admin/AdminGate";

// The question editor (TipTap, drag and drop, ...) is only ever needed by admins, so it loads on demand.
const QuestionBankList = lazy(() => import("@/pages/admin/QuestionBankList"));
const NewQuestionSet = lazy(() => import("@/pages/admin/NewQuestionSet"));
const ImportQuestionSets = lazy(() => import("@/pages/admin/ImportQuestionSets"));
const QuestionSetEditorPage = lazy(() => import("@/pages/admin/QuestionSetEditorPage"));
const PreviewFrame = lazy(() => import("@/pages/admin/PreviewFrame"));

function AdminPage({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <ThemeProvider defaultTheme="dark" storageKey="dashboard-theme">
        <AdminGate>
          <Suspense fallback={<div className="p-10 text-sm text-muted-foreground">Loading editor…</div>}>{children}</Suspense>
        </AdminGate>
      </ThemeProvider>
    </ProtectedRoute>
  );
}

const LANDING_PATHS = ["/", "/about", "/courses", "/pricing", "/honour-roll"];

function isLandingPath(path: string) {
  return LANDING_PATHS.includes(path);
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/auth">
        <PublicRoute>
          <ThemeProvider defaultTheme="dark" storageKey="dashboard-theme">
            <AuthPage />
          </ThemeProvider>
        </PublicRoute>
      </Route>
      <Route path="/dashboard">
        <ProtectedRoute>
          <ThemeProvider defaultTheme="dark" storageKey="dashboard-theme">
            <Dashboard />
          </ThemeProvider>
        </ProtectedRoute>
      </Route>
      <Route path="/dashboard/history">
        <ProtectedRoute>
          <ThemeProvider defaultTheme="dark" storageKey="dashboard-theme">
            <PracticeAccessGate>
              <PracticeHistory />
            </PracticeAccessGate>
          </ThemeProvider>
        </ProtectedRoute>
      </Route>
      <Route path="/dashboard/practice">
        <ProtectedRoute>
          <ThemeProvider defaultTheme="dark" storageKey="dashboard-theme">
            <Practice />
          </ThemeProvider>
        </ProtectedRoute>
      </Route>
      <Route path="/dashboard/practice/:category">
        <ProtectedRoute>
          <ThemeProvider defaultTheme="dark" storageKey="dashboard-theme">
            <PracticeCategory />
          </ThemeProvider>
        </ProtectedRoute>
      </Route>
      <Route path="/dashboard/practice/:category/:subcategory/setup">
        <ProtectedRoute>
          <ThemeProvider defaultTheme="dark" storageKey="dashboard-theme">
            <PracticeAccessGate>
              <PracticeSetup />
            </PracticeAccessGate>
          </ThemeProvider>
        </ProtectedRoute>
      </Route>
      <Route path="/dashboard/practice/:category/:subcategory/confirm">
        <ProtectedRoute>
          <ThemeProvider defaultTheme="dark" storageKey="dashboard-theme">
            <PracticeAccessGate>
              <PracticeConfirm />
            </PracticeAccessGate>
          </ThemeProvider>
        </ProtectedRoute>
      </Route>
      <Route path="/dashboard/practice/:category/:subcategory/session">
        <ProtectedRoute>
          <ThemeProvider defaultTheme="dark" storageKey="dashboard-theme">
            <PracticeAccessGate>
              <PracticeSession />
            </PracticeAccessGate>
          </ThemeProvider>
        </ProtectedRoute>
      </Route>
      <Route path="/admin/question-bank">
        <AdminPage>
          <QuestionBankList />
        </AdminPage>
      </Route>
      <Route path="/admin/question-bank/new">
        <AdminPage>
          <NewQuestionSet />
        </AdminPage>
      </Route>
      <Route path="/admin/question-bank/import">
        <AdminPage>
          <ImportQuestionSets />
        </AdminPage>
      </Route>
      <Route path="/admin/preview-frame">
        {/* No login needed: it only draws a draft its parent editor window hands it. */}
        <ThemeProvider defaultTheme="dark" storageKey="dashboard-theme">
          <Suspense fallback={null}>
            <PreviewFrame />
          </Suspense>
        </ThemeProvider>
      </Route>
      <Route path="/admin/question-bank/:setId">
        <AdminPage>
          <QuestionSetEditorPage />
        </AdminPage>
      </Route>
      <Route path="/about" component={About} />
      <Route path="/courses" component={Courses} />
      <Route path="/pricing" component={Pricing} />
      <Route path="/honour-roll" component={HonourRoll} />
      <Route path="/subscription/success">
        <ProtectedRoute>
          <SubscriptionSuccess />
        </ProtectedRoute>
      </Route>
      <Route path="/account">
        <ProtectedRoute>
          <Account />
        </ProtectedRoute>
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  const [location] = useLocation();
  // The dashboard and the auth screen are standalone: no marketing navbar/footer.
  const isDashboard = location.startsWith("/dashboard") || location.startsWith("/admin");
  const hideSiteChrome = isDashboard || location === "/auth";

  // Force light mode on landing pages so dark CSS variables don't bleed in
  useEffect(() => {
    if (isLandingPath(location)) {
      document.documentElement.classList.remove("dark");
      document.documentElement.classList.add("light");
    }
  }, [location]);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <div className="flex flex-col min-h-screen">
          {!hideSiteChrome && <Navbar />}
          <main className="flex-grow">
            <Router />
          </main>
          {!hideSiteChrome && <Footer />}
        </div>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
