import { Helmet } from 'react-helmet';

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { StaticRouter } from 'react-router-dom/server.js';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { RequireAuth, RedirectIfLoggedIn } from './components/AuthGuard';
import StickyHeader from './components/StickyHeader';
import WhatsAppFloat from './components/WhatsAppFloat';
import Layout from './components/Layout';
import PublicLayout from './components/PublicLayout';

import Login from './pages/Login';
import About from './pages/About';
import ResetPassword from './pages/ResetPassword';
import Register from './pages/Register';
import PendingApproval from './pages/PendingApproval';
import Terms from './pages/Terms';

import AdminDashboard from './pages/admin/Dashboard';
import Vetting from './pages/admin/Vetting';
import UpdateRequests from './pages/admin/UpdateRequests';
import Matcher from './pages/admin/Matcher';
import Assignments from './pages/admin/Assignments';
import AdminFees from './pages/admin/Fees';
import LocationDemand from './pages/admin/LocationDemand';
import AdminStudents from './pages/admin/Students';
import AdminTeachers from './pages/admin/Teachers';

import TeacherDashboard from './pages/teacher/Dashboard';
import TeacherProfile from './pages/teacher/Profile';
import Portfolio from './pages/teacher/Portfolio';
import TeacherFees from './pages/teacher/Fees';

import StudentDashboard from './pages/student/Dashboard';
import StudentProfile from './pages/student/Profile';
import StudentFees from './pages/student/Fees';

import HowItWorks from './pages/HowItWorks';
import OurRules from './pages/OurRules';
import LocationPage from './pages/LocationPage';
import CareerPage from './pages/CareerPage';
import LocationsIndex from './pages/LocationsIndex';
import Mathematics from './pages/Mathematics';
import Science from './pages/Science';
import English from './pages/English';

export default function App({ ssrPath } = {}) {
  const Router = ssrPath ? StaticRouter : BrowserRouter;
  const routerProps = ssrPath ? { location: ssrPath } : {};
  return (
    <ThemeProvider>
      <AuthProvider>
        <Router {...routerProps}>
          <StickyHeader />
          <WhatsAppFloat />
          <Routes>
            {/* PUBLIC MARKETING PAGES — Footer added via PublicLayout so Our Rules/Terms/etc. are always reachable */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<About />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="/about" element={<Navigate to="/" replace />} />
              <Route path="/how-it-works" element={<HowItWorks />} />
              <Route path="/our-rules" element={<OurRules />} />
              <Route path="/subjects/mathematics" element={<Mathematics />} />
              <Route path="/subjects/science" element={<Science />} />
              <Route path="/subjects/english" element={<English />} />
              <Route path="/locations" element={<LocationsIndex />} />
              <Route path="/locations/:country/:city" element={<LocationPage />} />
              <Route path="/tutor-jobs/:country/:city" element={<CareerPage />} />
            </Route>

            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/pending" element={<PendingApproval />} />
            <Route path="/rejected" element={<PendingApproval />} />

            <Route element={<RedirectIfLoggedIn />}>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
            </Route>

            {/* ADMIN */}
            <Route element={<RequireAuth allowedRoles={['admin']} />}>
              <Route element={<Layout />}>
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/admin/vetting" element={<Vetting />} />
                <Route path="/admin/updates" element={<UpdateRequests />} />
                <Route path="/admin/matcher" element={<Matcher />} />
                <Route path="/admin/assignments" element={<Assignments />} />
                <Route path="/admin/students" element={<AdminStudents />} />
                <Route path="/admin/teachers" element={<AdminTeachers />} />
                <Route path="/admin/fees" element={<AdminFees />} />
                <Route path="/admin/locations" element={<LocationDemand />} />
              </Route>
            </Route>

            {/* TEACHER */}
            <Route element={<RequireAuth allowedRoles={['teacher']} />}>
              <Route element={<Layout />}>
                <Route path="/teacher" element={<TeacherDashboard />} />
                <Route path="/teacher/profile" element={<TeacherProfile />} />
                <Route path="/teacher/portfolio" element={<Portfolio />} />
                <Route path="/teacher/fees" element={<TeacherFees />} />
              </Route>
            </Route>

            {/* STUDENT */}
            <Route element={<RequireAuth allowedRoles={['student']} />}>
              <Route element={<Layout />}>
                <Route path="/student" element={<StudentDashboard />} />
                <Route path="/student/profile" element={<StudentProfile />} />
                <Route path="/student/fees" element={<StudentFees />} />
              </Route>
            </Route>

            <Route
              path="*"
              element={
                <>
                  <Helmet>
                    <meta name="robots" content="noindex" />
                  </Helmet>
                  <div className="min-h-screen flex items-center justify-center" style={{ paddingTop: '56px', background: '#0f0a06' }}>
                    <div className="text-center">
                      <img src="/fox-logo.png" alt="" className="w-20 h-20 mx-auto object-contain mb-4 opacity-40" />
                      <h1 className="font-display text-3xl font-bold text-white mb-2">Page Not Found</h1>
                      <a href="/" className="btn-primary inline-block mt-4">Go Home</a>
                    </div>
                  </div>
                </>
              }
            />
          </Routes>
        </Router>
      </AuthProvider>
    </ThemeProvider>
  );
}
