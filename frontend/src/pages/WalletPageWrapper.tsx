import React from 'react';
import { LevelProtectedRoute } from '../components/LevelProtectedRoute';
import WalletPage from './WalletPage';

const WalletPageWrapper: React.FC = () => {
  return (
    <LevelProtectedRoute requiredLevel={1} featureName="Wallet">
      <WalletPage />
    </LevelProtectedRoute>
  );
};

export default WalletPageWrapper;