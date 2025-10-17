import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import api from '../utils/api';
import { IoWarning } from 'react-icons/io5';
import { FaUser } from 'react-icons/fa';

interface UsernameRequiredModalProps {
  user: any;
  deadline: string | null;
}

const UsernameRequiredModal: React.FC<UsernameRequiredModalProps> = ({  deadline }) => {
  const [username, setUsername] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const queryClient = useQueryClient();

  const daysLeft = deadline ? Math.ceil((new Date(deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24)) : 30;

  const validateUsername = (value: string) => {
    if (value.length < 3) return 'Username must be at least 3 characters';
    if (value.length > 20) return 'Username must be less than 20 characters';
    if (!/^[a-zA-Z0-9_]+$/.test(value)) return 'Username can only contain letters, numbers, and underscores';
    return '';
  };

  const handleSubmit = async () => {
    const validationError = validateUsername(username);
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      const response = await api.put('/user/username', { username });
      if (response.data.success) {
        // Refresh user data
        queryClient.invalidateQueries({ queryKey: ['userProfile'] });
        window.location.reload(); // Force reload to update all components
      } else {
        setError(response.data.message || 'Failed to update username');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'An error occurred');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
      <div className="bg-gradient-to-br from-red-900 via-orange-900 to-yellow-900 rounded-2xl p-6 max-w-md w-full shadow-2xl border-2 border-red-500">
        <div className="flex items-center justify-center mb-4">
          <IoWarning className="text-5xl text-red-500 animate-pulse" />
        </div>
        
        <h2 className="text-2xl font-bold text-white text-center mb-2">
          Username Required!
        </h2>
        
        <p className="text-red-200 text-center mb-4">
          You must set a username to continue using PizzaPenny
        </p>
        
        <div className="bg-red-950/50 rounded-lg p-4 mb-6">
          <p className="text-yellow-300 text-center font-bold mb-2">
            ⚠️ WARNING ⚠️
          </p>
          <p className="text-white text-sm text-center">
            You have <span className="font-bold text-red-400">{daysLeft} days</span> to set your username.
            After that, your account and all tokens will be deleted and redistributed!
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="text-white text-sm mb-2 block">Choose your username:</label>
            <div className="relative">
              <FaUser className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setError('');
                }}
                placeholder="Enter username"
                className="w-full bg-black/50 text-white pl-10 pr-4 py-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                maxLength={20}
              />
            </div>
            {error && (
              <p className="text-red-400 text-sm mt-1">{error}</p>
            )}
          </div>

          <button
            onClick={handleSubmit}
            disabled={isSubmitting || !username}
            className="w-full bg-gradient-to-r from-orange-600 to-red-600 text-white py-3 rounded-lg font-bold 
                     hover:from-orange-700 hover:to-red-700 transition-all duration-200 
                     disabled:opacity-50 disabled:cursor-not-allowed
                     shadow-lg hover:shadow-xl"
          >
            {isSubmitting ? 'Setting Username...' : 'Set Username'}
          </button>
        </div>

        <p className="text-gray-400 text-xs text-center mt-4">
          Username cannot be changed once set
        </p>
      </div>
    </div>
  );
};

export default UsernameRequiredModal;