import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './context/AuthContext.jsx';
import { AppLayout } from './components/layout/AppLayout.jsx';
import {
  DashboardRedirect,
  GuestOnlyRoute,
  ProtectedRoute,
} from './routes/ProtectedRoute.jsx';
import { HomePage } from './pages/public/HomePage.jsx';
import { JobsPage } from './pages/public/JobsPage.jsx';
import { JobDetailPage } from './pages/public/JobDetailPage.jsx';
import { PublicFreelancerPage } from './pages/public/PublicFreelancerPage.jsx';
import { NotFoundPage } from './pages/public/NotFoundPage.jsx';
import { LoginPage } from './pages/auth/LoginPage.jsx';
import { RegisterPage } from './pages/auth/RegisterPage.jsx';
import { ClientDashboardPage } from './pages/client/ClientDashboardPage.jsx';
import { PostJobPage } from './pages/client/PostJobPage.jsx';
import { EditJobPage } from './pages/client/EditJobPage.jsx';
import { JobBidsPage } from './pages/client/JobBidsPage.jsx';
import { FreelancerDashboardPage } from './pages/freelancer/FreelancerDashboardPage.jsx';
import { FreelancerBidsPage } from './pages/freelancer/FreelancerBidsPage.jsx';
import { ContractsPage } from './pages/shared/ContractsPage.jsx';
import { ContractDetailPage } from './pages/shared/ContractDetailPage.jsx';
import { MessagesPage } from './pages/shared/MessagesPage.jsx';
import { NotificationsPage } from './pages/shared/NotificationsPage.jsx';
import { ProfilePage } from './pages/shared/ProfilePage.jsx';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 15_000,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route element={<AppLayout />}>
              {/* Public */}
              <Route path="/" element={<HomePage />} />
              <Route path="/jobs" element={<JobsPage />} />
              <Route path="/jobs/:id" element={<JobDetailPage />} />
              <Route path="/freelancers/:id" element={<PublicFreelancerPage />} />

              {/* Guest only */}
              <Route element={<GuestOnlyRoute />}>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
              </Route>

              {/* Authenticated (any role) */}
              <Route element={<ProtectedRoute />}>
                <Route path="/dashboard" element={<DashboardRedirect />} />
                <Route path="/contracts" element={<ContractsPage />} />
                <Route path="/contracts/:id" element={<ContractDetailPage />} />
                <Route path="/messages" element={<MessagesPage />} />
                <Route path="/messages/:contractId" element={<MessagesPage />} />
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="/profile" element={<ProfilePage />} />
              </Route>

              {/* Client only */}
              <Route element={<ProtectedRoute allowedRole="client" />}>
                <Route path="/client/dashboard" element={<ClientDashboardPage />} />
                <Route path="/client/jobs/new" element={<PostJobPage />} />
                <Route path="/client/jobs/:id/edit" element={<EditJobPage />} />
                <Route path="/client/jobs/:id/bids" element={<JobBidsPage />} />
              </Route>

              {/* Freelancer only */}
              <Route element={<ProtectedRoute allowedRole="freelancer" />}>
                <Route path="/freelancer/dashboard" element={<FreelancerDashboardPage />} />
                <Route path="/freelancer/bids" element={<FreelancerBidsPage />} />
              </Route>

              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
