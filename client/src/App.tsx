import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthPage } from './features/auth/AuthPage';
import { OnboardingPage } from './features/onboarding/OnboardingPage';
import { DiscoveryPage } from './features/discovery/DiscoveryPage';
import { ExploreRoomsPage } from './features/discovery/ExploreRoomsPage';
import { MapExplorePage } from './features/discovery/MapExplorePage';
import { SavedProfilesPage } from './features/discovery/SavedProfilesPage';
import { ComparePage } from './features/discovery/ComparePage';
import { InterestedInYouPage } from './features/matches/InterestedInYouPage';
import { MatchesPage } from './features/matches/MatchesPage';
import { MatchWorkspacePage } from './features/matches/MatchWorkspacePage';
import { MessagesPage } from './features/messages/MessagesPage';
import { NotificationsPage } from './features/notifications/NotificationsPage';
import { FinancialCalculatorPage } from './features/agreements/FinancialCalculatorPage';
import { ProfilePage } from './features/profile/ProfilePage';
import { ProfileDetailsPage } from './features/profile/ProfileDetailsPage';
import { MethodologyPage } from './features/profile/MethodologyPage';
import { useAuth } from './hooks/useAuth';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return <div className="p-12 text-center text-sm text-muted">Loading VibeLease...</div>;
  }
  if (!user) {
    return <Navigate to="/auth" replace />;
  }
  return <>{children}</>;
}

function OnboardedRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return <div className="p-12 text-center text-sm text-muted">Loading VibeLease...</div>;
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
      </ErrorBoundary>
    </AppShell>
  );
}

export default App;
