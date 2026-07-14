import { Routes, Route } from 'react-router-dom';
import MainLayout from './components/layout/MainLayout';
import ErrorBoundary from './components/shared/ErrorBoundary';
import Dashboard from './pages/Dashboard';
import Scanner from './pages/Scanner';
import TokenDetail from './pages/TokenDetail';

export default function App() {
  return (
    <ErrorBoundary>
      <MainLayout>
        <Routes>
          <Route path="/" element={<ErrorBoundary><Dashboard /></ErrorBoundary>} />
          <Route path="/scanner" element={<ErrorBoundary><Scanner /></ErrorBoundary>} />
          <Route path="/token/:address" element={<ErrorBoundary><TokenDetail /></ErrorBoundary>} />
        </Routes>
      </MainLayout>
    </ErrorBoundary>
  );
}
