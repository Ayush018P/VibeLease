import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthPage } from './features/auth/AuthPage';
import { useAuth } from './hooks/useAuth';

const OnboardingPage = lazy(() =>
  import('./features/onboarding/OnboardingPage').then((module) => ({ default: module.OnboardingPage }))
);
const DiscoveryPage = lazy(() =>
  import('./features/discovery/DiscoveryPage').then((module) => ({ default: module.DiscoveryPage }))
);
const ExploreRoomsPage = lazy(() =>
  import('./features/discovery/ExploreRoomsPage').then((module) => ({ default: module.ExploreRoomsPage }))
);
const MapExplorePage = lazy(() =>
  import('./features/discovery/MapExplorePage').then((module) => ({ default: module.MapExplorePage }))
);
const SavedProfilesPage = lazy(() =>
  import('./features/discovery/SavedProfilesPage').then((module) => ({ default: module.SavedProfilesPage }))
);
const ComparePage = lazy(() =>
  import('./features/discovery/ComparePage').then((module) => ({ default: module.ComparePage }))
);
const InterestedInYouPage = lazy(() =>
  import('./features/matches/InterestedInYouPage').then((module) => ({ default: module.InterestedInYouPage }))
);
const MatchesPage = lazy(() =>
  import('./features/matches/MatchesPage').then((module) => ({ default: module.MatchesPage }))
);
const MatchWorkspacePage = lazy(() =>
  import('./features/matches/MatchWorkspacePage').then((module) => ({ default: module.MatchWorkspacePage }))
);
const MessagesPage = lazy(() =>
  import('./features/messages/MessagesPage').then((module) => ({ default: module.MessagesPage }))
);
const NotificationsPage = lazy(() =>
  import('./features/notifications/NotificationsPage').then((module) => ({ default: module.NotificationsPage }))
);
const FinancialCalculatorPage = lazy(() =>
  import('./features/agreements/FinancialCalculatorPage').then((module) => ({ default: module.FinancialCalculatorPage }))
);
const ProfilePage = lazy(() =>
  import('./features/profile/ProfilePage').then((module) => ({ default: module.ProfilePage }))
);
const ProfileDetailsPage = lazy(() =>
  import('./features/profile/ProfileDetailsPage').then((module) => ({ default: module.ProfileDetailsPage }))
);
const MethodologyPage = lazy(() =>
  import('./features/profile/MethodologyPage').then((module) => ({ default: module.MethodologyPage }))
);

function LoadingPage() {
  return <div className="p-12 text-center text-sm text-muted">Loading VibeLease...</div>;
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return <LoadingPage />;
  }
  if (!user) {
    return <Navigate to="/auth" replace />;
  }
  return <>{children}</>;
}

function OnboardedRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return <LoadingPage />;
  }
  if (!user) {
    return <Navigate to="/auth" replace />;
  }
  if (!user.onboardingCompleted) {
    return <Navigate to="/onboarding" replace />;
  }
  return <>{children}</>;
}

export function App() {
  const { user } = useAuth();

  return (
    <AppShell>
      <ErrorBoundary>
        <Suspense fallback={<LoadingPage />}>
          <Routes>
            <Route
              path="/"
              element={
                user ? (
                  <Navigate to={user.onboardingCompleted ? '/discover' : '/onboarding'} replace />
                ) : (
                  <AuthPage />
                )
              }
            />
            <Route
              path="/auth"
              element={
                user ? (
                  <Navigate to={user.onboardingCompleted ? '/discover' : '/onboarding'} replace />
                ) : (
                  <AuthPage />
                )
              }
            />
            <Route
              path="/onboarding"
              element={
                <ProtectedRoute>
                  <OnboardingPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/discover"
              element={
                <OnboardedRoute>
                  <DiscoveryPage />
                </OnboardedRoute>
              }
            />
            <Route
              path="/rooms"
              element={
                <OnboardedRoute>
                  <ExploreRoomsPage />
                </OnboardedRoute>
              }
            />
            <Route
              path="/map"
              element={
                <OnboardedRoute>
                  <MapExplorePage />
                </OnboardedRoute>
              }
            />
            <Route
              path="/saved"
              element={
                <OnboardedRoute>
                  <SavedProfilesPage />
                </OnboardedRoute>
              }
            />
            <Route
              path="/compare"
              element={
                <OnboardedRoute>
                  <ComparePage />
                </OnboardedRoute>
              }
            />
            <Route
              path="/interested"
              element={
                <OnboardedRoute>
                  <InterestedInYouPage />
                </OnboardedRoute>
              }
            />
            <Route
              path="/profiles/:id"
              element={
                <OnboardedRoute>
                  <ProfileDetailsPage />
                </OnboardedRoute>
              }
            />
            <Route
              path="/matches"
              element={
                <OnboardedRoute>
                  <MatchesPage />
                </OnboardedRoute>
              }
            />
            <Route
              path="/matches/:matchId"
              element={
                <OnboardedRoute>
                  <MatchWorkspacePage />
                </OnboardedRoute>
              }
            />
            <Route
              path="/messages"
              element={
                <OnboardedRoute>
                  <MessagesPage />
                </OnboardedRoute>
              }
            />
            <Route
              path="/messages/:matchId"
              element={
                <OnboardedRoute>
                  <MessagesPage />
                </OnboardedRoute>
              }
            />
            <Route
              path="/notifications"
              element={
                <ProtectedRoute>
                  <NotificationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/calculator"
              element={
                <ProtectedRoute>
                  <FinancialCalculatorPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/methodology"
              element={
                <ProtectedRoute>
                  <MethodologyPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </AppShell>
  );
}

export default App;
