import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import DashboardLayout from './components/layout/DashboardLayout';
import SuperAdminLayout from './components/layout/SuperAdminLayout';
import PageLoading from './components/PageLoading';
import Login from './pages/Login';
import AccesRefuse from './pages/superadmin/AccesRefuse';

const Cycles = lazy(() => import('./pages/Cycles'));
const CreateCycle = lazy(() => import('./pages/CreateCycle'));
const CycleDetail = lazy(() => import('./pages/CycleDetail'));
const Depenses = lazy(() => import('./pages/Depenses'));
const Parametrage = lazy(() => import('./pages/Parametrage'));
const Ventes = lazy(() => import('./pages/Ventes'));
const Clients = lazy(() => import('./pages/Clients'));
const ClientDetail = lazy(() => import('./pages/ClientDetail'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Risques = lazy(() => import('./pages/Risques'));
const Stocks = lazy(() => import('./pages/Stocks'));
const ProduitsVeterinaires = lazy(() => import('./pages/ProduitsVeterinaires'));
const Sante = lazy(() => import('./pages/Sante'));
const Rapports = lazy(() => import('./pages/Rapports'));
const Cloture = lazy(() => import('./pages/Cloture'));
const Utilisateurs = lazy(() => import('./pages/Utilisateurs'));
const Validations = lazy(() => import('./pages/Validations'));
const RapportPreview = lazy(() => import('./pages/RapportPreview'));
const FacturePreview = lazy(() => import('./pages/FacturePreview'));
const FactureGroupeePreview = lazy(() => import('./pages/FactureGroupeePreview'));
const NotFound = lazy(() => import('./pages/NotFound'));

const SuperAdminOverview = lazy(() => import('./pages/superadmin/Overview'));
const SuperAdminFermes = lazy(() => import('./pages/superadmin/Fermes'));
const SuperAdminAdmins = lazy(() => import('./pages/superadmin/Admins'));
const SuperAdminSupport = lazy(() => import('./pages/superadmin/Support'));
const SuperAdminJournal = lazy(() => import('./pages/superadmin/JournalSupport'));
const Inscription = lazy(() => import('./pages/Inscription'));

function ProtectedRoute() {
  const { token, user, loading } = useAuth();

  if (loading) {
    return null;
  }

  if (!token) return <Navigate to="/login" replace />;
  if (user?.role === 'superadmin') return <Navigate to="/superadmin" replace />;
  return <DashboardLayout />;
}

function AdminRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return null;
  }

  if (!user || user.role !== 'admin') return <Navigate to="/cycles" replace />;
  return <DashboardLayout />;
}

function SuperAdminRoute() {
  const { user, token, loading } = useAuth();

  if (loading) {
    return null;
  }

  if (!token) return <Navigate to="/login" replace />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'superadmin') return <AccesRefuse />;
  return <SuperAdminLayout />;
}

export default function App() {
  return (
    <Suspense fallback={<PageLoading fillHeight />}>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/inscription" element={<Inscription />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/cycles" element={<Cycles />} />
          <Route path="/cycles/nouveau" element={<CreateCycle />} />
          <Route path="/cycles/:id" element={<CycleDetail />} />
          <Route path="/parametrage" element={<Parametrage />} />
          <Route path="/depenses" element={<Depenses />} />
          <Route path="/ventes/:cycleId?" element={<Ventes />} />
          <Route path="/clients" element={<Clients />} />
          <Route path="/clients/:id" element={<ClientDetail />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/risques" element={<Risques />} />
          <Route path="/stocks" element={<Stocks />} />
          <Route path="/produits-veterinaires" element={<ProduitsVeterinaires />} />
          <Route path="/sante" element={<Sante />} />
          <Route path="/rapports" element={<Rapports />} />
          <Route path="/cycles/:id/cloture" element={<Cloture />} />
          <Route path="/a-valider" element={<Validations />} />
          <Route path="/cycles/:id/rapport" element={<RapportPreview />} />
          <Route path="/ventes/:id/facture" element={<FacturePreview />} />
          <Route path="/clients/:clientId/cycles/:cycleId/facture" element={<FactureGroupeePreview />} />
        </Route>
        <Route element={<AdminRoute />}>
          <Route path="/utilisateurs" element={<Utilisateurs />} />
        </Route>
        <Route element={<SuperAdminRoute />}>
          <Route path="/superadmin" element={<SuperAdminOverview />} />
          <Route path="/superadmin/fermes" element={<SuperAdminFermes />} />
          <Route path="/superadmin/admins" element={<SuperAdminAdmins />} />
          <Route path="/superadmin/support" element={<SuperAdminSupport />} />
          <Route path="/superadmin/support/journal" element={<SuperAdminJournal />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
