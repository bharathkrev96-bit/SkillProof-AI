import { ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import DashboardLayout from './layouts/DashboardLayout';
import { useAuth } from './contexts/AuthContext';
import type { Role } from './types';
import { roleHome } from './utils/format';
import { Logo } from './components/ui';

import Landing from './pages/Landing';
import NotFound from './pages/NotFound';
import PublicPassport from './pages/PublicPassport';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';

import CandidateOverview from './pages/candidate/Overview';
import CandidateProfile from './pages/candidate/Profile';
import CandidateEvidence from './pages/candidate/Evidence';
import CandidateGitHub from './pages/candidate/GitHub';
import CandidateAISkills from './pages/candidate/AISkills';
import CandidateScore from './pages/candidate/Score';
import CandidatePassport from './pages/candidate/Passport';
import CandidateGap from './pages/candidate/Gap';
import CandidateNotifications from './pages/candidate/Notifications';
import CandidateSettings from './pages/candidate/Settings';

import RecruiterOverview from './pages/recruiter/Overview';
import RecruiterJobs from './pages/recruiter/Jobs';
import RecruiterCandidatePool from './pages/recruiter/CandidatePool';
import RecruiterCandidateDetail from './pages/recruiter/CandidateDetail';
import RecruiterCompare from './pages/recruiter/Compare';
import RecruiterShortlist from './pages/recruiter/Shortlist';
import RecruiterNotes from './pages/recruiter/Notes';
import RecruiterNotifications from './pages/recruiter/Notifications';
import RecruiterSettings from './pages/recruiter/Settings';

import AdminOverview from './pages/admin/Overview';
import AdminUsers from './pages/admin/Users';
import AdminEvidenceVerification from './pages/admin/EvidenceVerification';
import AdminCertificates from './pages/admin/Certificates';
import AdminFlagged from './pages/admin/Flagged';
import AdminRevealRequests from './pages/admin/RevealRequests';
import AdminVerificationHistory from './pages/admin/VerificationHistory';
import AdminScoringConfig from './pages/admin/ScoringConfig';
import AdminAuditLogs from './pages/admin/AuditLogs';
import AdminNotifications from './pages/admin/Notifications';

function FullPageLoader() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5">
      <Logo />
      <div className="h-1.5 w-44 overflow-hidden rounded-full bg-white/10">
        <div className="h-full w-1/2 animate-pulse rounded-full bg-gradient-to-r from-brand-600 to-brand-400" />
      </div>
      <p className="text-xs text-slate-500">Checking your session...</p>
    </div>
  );
}

function ProtectedRoute({ role, children }: { role: Role; children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullPageLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.role !== role) return <Navigate to={roleHome(user.role)} replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/passport/:shareToken" element={<PublicPassport />} />

      {/* Candidate */}
      <Route
        path="/candidate"
        element={
          <ProtectedRoute role="candidate">
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<CandidateOverview />} />
        <Route path="profile" element={<CandidateProfile />} />
        <Route path="evidence" element={<CandidateEvidence />} />
        <Route path="github" element={<CandidateGitHub />} />
        <Route path="ai" element={<CandidateAISkills />} />
        <Route path="score" element={<CandidateScore />} />
        <Route path="passport" element={<CandidatePassport />} />
        <Route path="gap" element={<CandidateGap />} />
        <Route path="notifications" element={<CandidateNotifications />} />
        <Route path="settings" element={<CandidateSettings />} />
        <Route path="*" element={<Navigate to="/candidate" replace />} />
      </Route>

      {/* Recruiter */}
      <Route
        path="/recruiter"
        element={
          <ProtectedRoute role="recruiter">
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<RecruiterOverview />} />
        <Route path="jobs" element={<RecruiterJobs />} />
        <Route path="candidates" element={<RecruiterCandidatePool />} />
        <Route path="candidates/compare" element={<RecruiterCompare />} />
        <Route path="candidates/:candidateId" element={<RecruiterCandidateDetail />} />
        <Route path="compare" element={<RecruiterCompare />} />
        <Route path="shortlist" element={<RecruiterShortlist />} />
        <Route path="notes" element={<RecruiterNotes />} />
        <Route path="notifications" element={<RecruiterNotifications />} />
        <Route path="settings" element={<RecruiterSettings />} />
        <Route path="*" element={<Navigate to="/recruiter" replace />} />
      </Route>

      {/* Admin */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute role="admin">
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminOverview />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="evidence" element={<AdminEvidenceVerification />} />
        <Route path="certificates" element={<AdminCertificates />} />
        <Route path="flagged" element={<AdminFlagged />} />
        <Route path="reveal-requests" element={<AdminRevealRequests />} />
        <Route path="verifications" element={<AdminVerificationHistory />} />
        <Route path="scoring" element={<AdminScoringConfig />} />
        <Route path="audit-logs" element={<AdminAuditLogs />} />
        <Route path="notifications" element={<AdminNotifications />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
