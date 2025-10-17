import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useTelegram } from '../hooks/useTelegram';

export const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading, error } = useAuth();
  const { webApp } = useTelegram();
  const location = useLocation();
  
  // Check if we have auth state from navigation
  const hasAuthStateFromNavigation = location.state && 
    location.state.authenticated === true &&
    location.state.timestamp &&
    (Date.now() - location.state.timestamp < 30000); // Valid for 30 seconds

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 to-black flex items-center justify-center">
        <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-purple-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 to-black flex items-center justify-center">
        <div className="text-center text-white">
          <h1 className="text-2xl font-bold mb-4">Error</h1>
          <p className="text-gray-400 mb-4">{error}</p>
          {error.includes('Too many requests') && (
            <button 
              onClick={() => window.location.reload()} 
              className="px-4 py-2 bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors"
            >
              Try Again
            </button>
          )}
        </div>
      </div>
    );
  }

  // TEMPORARILY DISABLED - Allow access outside Telegram for debugging
  // if (!webApp) {
  //   return (
  //     <div className="min-h-screen bg-gradient-to-br from-gray-900 to-black flex items-center justify-center">
  //       <div className="text-center text-white">
  //         <h1 className="text-2xl font-bold mb-4">Please open this app in Telegram</h1>
  //         <p className="text-gray-400">This app can only be accessed through Telegram Mini App</p>
  //       </div>
  //     </div>
  //   );
  // }

  // If not authenticated, check alternative auth methods before redirecting
  if (!user) {
    // Check if we are already on login page to prevent redirect loops
    if (location.pathname === '/login') {
      return <>{children}</>;
    }
    
    // If we have valid auth state from navigation, let the user proceed temporarily
    // This gives time for the auth check to complete in the background
    if (hasAuthStateFromNavigation) {
      console.log('Using temporary auth state from navigation while waiting for user data');
      return <>{children}</>;
    }
    
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};