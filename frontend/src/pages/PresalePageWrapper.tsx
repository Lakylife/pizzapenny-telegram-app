import React from 'react';
import { LevelProtectedRoute } from '../components/LevelProtectedRoute';
import { PresalePage } from './PresalePage';

export const PresalePageWrapper: React.FC = () => {
  const REQUIRED_LEVEL = 5; // Level 5 required for presale access
  
  return (
    <LevelProtectedRoute 
      requiredLevel={REQUIRED_LEVEL} 
      featureName="Presale" 
      fallbackPath="/"
    >
      <PresalePage />
    </LevelProtectedRoute>
  );
};