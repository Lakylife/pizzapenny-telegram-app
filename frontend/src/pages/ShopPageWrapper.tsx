import React from 'react';
import { LevelProtectedRoute } from '../components/LevelProtectedRoute';
import { ShopPageStars } from './ShopPageStars';

export const ShopPageWrapper: React.FC = () => {
  const REQUIRED_LEVEL = 3; // Level 3 required for shop access
  
  return (
    <LevelProtectedRoute 
      requiredLevel={REQUIRED_LEVEL} 
      featureName="Shop" 
      fallbackPath="/"
    >
      <ShopPageStars />
    </LevelProtectedRoute>
  );
};