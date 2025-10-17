import React from 'react';
import { LevelProtectedRoute } from '../components/LevelProtectedRoute';
import { GamesPage } from './GamesPage';

export const GamesPageWrapper: React.FC = () => {
  const REQUIRED_LEVEL = 1; // Level 1 required for games access (everyone can play)
  
  return (
    <LevelProtectedRoute 
      requiredLevel={REQUIRED_LEVEL} 
      featureName="Games" 
      fallbackPath="/"
    >
      <GamesPage />
    </LevelProtectedRoute>
  );
};