import Sidebar from './Sidebar';
import Disclaimer from './Disclaimer';
import { useSocketConnection } from '../../hooks/useSocket';

export default function MainLayout({ children }) {
  // Initialize WebSocket connection and subscriptions
  useSocketConnection();

  return (
    <div className="flex h-screen bg-navy overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
        <Disclaimer />
      </div>
    </div>
  );
}
