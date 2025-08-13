import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Box, CircularProgress } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';

// Contexts and hooks
import { useRSConnect } from './contexts/RSConnectContext';
import { useNetworkStatus } from './hooks/useNetworkStatus';
import { usePWAInstall } from './hooks/usePWAInstall';

// Layout components
import Layout from './components/Layout/Layout';
import AuthGuard from './components/Auth/AuthGuard';
import ErrorBoundary from './components/ErrorBoundary/ErrorBoundary';
import OfflineBanner from './components/Offline/OfflineBanner';
import UpdateAvailableBanner from './components/PWA/UpdateAvailableBanner';

// Lazy-loaded pages for code splitting
const HomePage = lazy(() => import('./pages/HomePage'));
const DevicesPage = lazy(() => import('./pages/DevicesPage'));
const DeviceDetailPage = lazy(() => import('./pages/DeviceDetailPage'));
const RoomsPage = lazy(() => import('./pages/RoomsPage'));
const RoomDetailPage = lazy(() => import('./pages/RoomDetailPage'));
const ScenesPage = lazy(() => import('./pages/ScenesPage'));
const AutomationsPage = lazy(() => import('./pages/AutomationsPage'));
const QuickActionsPage = lazy(() => import('./pages/QuickActionsPage'));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const LoginPage = lazy(() => import('./pages/Auth/LoginPage'));
const RegisterPage = lazy(() => import('./pages/Auth/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('./pages/Auth/ForgotPasswordPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

// Loading component
const PageLoader: React.FC = () => (
  <Box
    display="flex"
    justifyContent="center"
    alignItems="center"
    minHeight="60vh"
  >
    <CircularProgress size={40} />
  </Box>
);

// Page transition animations
const pageVariants = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -20 }
};

const pageTransition = {
  duration: 0.3,
  ease: "easeInOut"
};

const App: React.FC = () => {
  const { isAuthenticated, isLoading } = useRSConnect();
  const { isOnline } = useNetworkStatus();
  const { isInstallable, showInstallPrompt } = usePWAInstall();

  // Show loading screen while checking authentication
  if (isLoading) {
    return (
      <Box
        display="flex"
        justifyContent="center"
        alignItems="center"
        minHeight="100vh"
        bgcolor="background.default"
      >
        <CircularProgress size={60} />
      </Box>
    );
  }

  return (
    <ErrorBoundary>
      <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
        {/* Offline banner */}
        {!isOnline && <OfflineBanner />}
        
        {/* Update available banner */}
        <UpdateAvailableBanner />

        {/* Main app content */}
        <AnimatePresence mode="wait">
          <Routes>
            {/* Public routes */}
            <Route
              path="/login"
              element={
                <Suspense fallback={<PageLoader />}>
                  <motion.div
                    variants={pageVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    transition={pageTransition}
                  >
                    <LoginPage />
                  </motion.div>
                </Suspense>
              }
            />
            <Route
              path="/register"
              element={
                <Suspense fallback={<PageLoader />}>
                  <motion.div
                    variants={pageVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    transition={pageTransition}
                  >
                    <RegisterPage />
                  </motion.div>
                </Suspense>
              }
            />
            <Route
              path="/forgot-password"
              element={
                <Suspense fallback={<PageLoader />}>
                  <motion.div
                    variants={pageVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    transition={pageTransition}
                  >
                    <ForgotPasswordPage />
                  </motion.div>
                </Suspense>
              }
            />

            {/* Protected routes */}
            <Route
              path="/*"
              element={
                <AuthGuard>
                  <Layout>
                    <Suspense fallback={<PageLoader />}>
                      <Routes>
                        <Route
                          path="/"
                          element={
                            <motion.div
                              variants={pageVariants}
                              initial="initial"
                              animate="animate"
                              exit="exit"
                              transition={pageTransition}
                            >
                              <HomePage />
                            </motion.div>
                          }
                        />
                        <Route
                          path="/devices"
                          element={
                            <motion.div
                              variants={pageVariants}
                              initial="initial"
                              animate="animate"
                              exit="exit"
                              transition={pageTransition}
                            >
                              <DevicesPage />
                            </motion.div>
                          }
                        />
                        <Route
                          path="/devices/:deviceId"
                          element={
                            <motion.div
                              variants={pageVariants}
                              initial="initial"
                              animate="animate"
                              exit="exit"
                              transition={pageTransition}
                            >
                              <DeviceDetailPage />
                            </motion.div>
                          }
                        />
                        <Route
                          path="/rooms"
                          element={
                            <motion.div
                              variants={pageVariants}
                              initial="initial"
                              animate="animate"
                              exit="exit"
                              transition={pageTransition}
                            >
                              <RoomsPage />
                            </motion.div>
                          }
                        />
                        <Route
                          path="/rooms/:roomId"
                          element={
                            <motion.div
                              variants={pageVariants}
                              initial="initial"
                              animate="animate"
                              exit="exit"
                              transition={pageTransition}
                            >
                              <RoomDetailPage />
                            </motion.div>
                          }
                        />
                        <Route
                          path="/scenes"
                          element={
                            <motion.div
                              variants={pageVariants}
                              initial="initial"
                              animate="animate"
                              exit="exit"
                              transition={pageTransition}
                            >
                              <ScenesPage />
                            </motion.div>
                          }
                        />
                        <Route
                          path="/automations"
                          element={
                            <motion.div
                              variants={pageVariants}
                              initial="initial"
                              animate="animate"
                              exit="exit"
                              transition={pageTransition}
                            >
                              <AutomationsPage />
                            </motion.div>
                          }
                        />
                        <Route
                          path="/quick-actions"
                          element={
                            <motion.div
                              variants={pageVariants}
                              initial="initial"
                              animate="animate"
                              exit="exit"
                              transition={pageTransition}
                            >
                              <QuickActionsPage />
                            </motion.div>
                          }
                        />
                        <Route
                          path="/analytics"
                          element={
                            <motion.div
                              variants={pageVariants}
                              initial="initial"
                              animate="animate"
                              exit="exit"
                              transition={pageTransition}
                            >
                              <AnalyticsPage />
                            </motion.div>
                          }
                        />
                        <Route
                          path="/settings"
                          element={
                            <motion.div
                              variants={pageVariants}
                              initial="initial"
                              animate="animate"
                              exit="exit"
                              transition={pageTransition}
                            >
                              <SettingsPage />
                            </motion.div>
                          }
                        />
                        <Route
                          path="/profile"
                          element={
                            <motion.div
                              variants={pageVariants}
                              initial="initial"
                              animate="animate"
                              exit="exit"
                              transition={pageTransition}
                            >
                              <ProfilePage />
                            </motion.div>
                          }
                        />
                        <Route
                          path="/404"
                          element={
                            <motion.div
                              variants={pageVariants}
                              initial="initial"
                              animate="animate"
                              exit="exit"
                              transition={pageTransition}
                            >
                              <NotFoundPage />
                            </motion.div>
                          }
                        />
                        <Route path="*" element={<Navigate to="/404" replace />} />
                      </Routes>
                    </Suspense>
                  </Layout>
                </AuthGuard>
              }
            />
          </Routes>
        </AnimatePresence>
      </Box>
    </ErrorBoundary>
  );
};

export default App;