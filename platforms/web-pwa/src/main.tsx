import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from 'react-query';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';

import App from './App';
import { RSConnectProvider } from './contexts/RSConnectContext';
import { createTheme } from './theme/theme';
import { registerSW } from './utils/sw-registration';
import { PWAInstallPrompt } from './components/PWAInstallPrompt';

// Import global styles
import './styles/global.css';

// Create React Query client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 3,
      retryDelay: attemptIndex => Math.min(1000 * 2 ** attemptIndex, 30000),
      staleTime: 5 * 60 * 1000, // 5 minutes
      cacheTime: 10 * 60 * 1000, // 10 minutes
      refetchOnWindowFocus: false,
      refetchOnReconnect: 'always',
    },
    mutations: {
      retry: 3,
      retryDelay: attemptIndex => Math.min(1000 * 2 ** attemptIndex, 30000),
    }
  }
});

// Create MUI theme
const theme = createTheme();

// Register service worker for PWA functionality
registerSW();

// Main App Component
const AppWithProviders: React.FC = () => {
  return (
    <React.StrictMode>
      <BrowserRouter>
        <QueryClientProvider client={queryClient}>
          <RSConnectProvider>
            <ThemeProvider theme={theme}>
              <CssBaseline />
              <App />
              <PWAInstallPrompt />
            </ThemeProvider>
          </RSConnectProvider>
        </QueryClientProvider>
      </BrowserRouter>
    </React.StrictMode>
  );
};

// Render the app
const container = document.getElementById('root');
if (container) {
  const root = ReactDOM.createRoot(container);
  root.render(<AppWithProviders />);
} else {
  console.error('Root container not found');
}

// Performance monitoring
if (typeof window !== 'undefined') {
  // Track page load performance
  window.addEventListener('load', () => {
    const perfData = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
    const loadTime = perfData.loadEventEnd - perfData.fetchStart;
    
    console.log('Page load time:', loadTime, 'ms');
    
    // Could send to analytics service
    // analytics.track('page_load_time', { duration: loadTime });
  });

  // Track largest contentful paint
  if ('PerformanceObserver' in window) {
    const observer = new PerformanceObserver((list) => {
      const entries = list.getEntries();
      for (const entry of entries) {
        if (entry.entryType === 'largest-contentful-paint') {
          console.log('Largest Contentful Paint:', entry.startTime, 'ms');
          // analytics.track('largest_contentful_paint', { time: entry.startTime });
        }
      }
    });
    
    observer.observe({ entryTypes: ['largest-contentful-paint'] });
  }

  // Track first input delay
  if ('PerformanceObserver' in window) {
    const observer = new PerformanceObserver((list) => {
      const entries = list.getEntries();
      for (const entry of entries) {
        if (entry.entryType === 'first-input') {
          const fid = (entry as any).processingStart - entry.startTime;
          console.log('First Input Delay:', fid, 'ms');
          // analytics.track('first_input_delay', { delay: fid });
        }
      }
    });
    
    observer.observe({ entryTypes: ['first-input'] });
  }
}

// Hot module replacement for development
if (import.meta.hot) {
  import.meta.hot.accept('./App', () => {
    console.log('Hot module replacement: App updated');
  });
}