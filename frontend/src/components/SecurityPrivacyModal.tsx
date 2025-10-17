import React, { useState, useEffect } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Shield, Smartphone, LogOut } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../utils/api';
import { SlideUpModal } from './modals/SlideUpModal';

interface Session {
  id: string;
  device_name: string;
  ip_address: string;
  last_activity: string;
  created_at: string;
}

interface SecuritySettings {
  two_factor_enabled: boolean;
  last_login_at: string;
  login_attempts: number;
  last_ip_address: string;
  privacy_mode: string;
  active_sessions: Session[];
}

interface SecurityPrivacyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SecurityPrivacyModal: React.FC<SecurityPrivacyModalProps> = ({ isOpen, onClose }) => {
  const [formData, setFormData] = useState<Partial<SecuritySettings>>({
    two_factor_enabled: false,
    privacy_mode: 'public',
  });

  const { data: settings, isLoading, refetch } = useQuery<{ success: boolean; data: SecuritySettings }>({
    queryKey: ['securitySettings'],
    queryFn: async () => {
      const response = await api.get('/user/security');
      return response.data;
    },
    enabled: isOpen,
  });

  const updateSettingsMutation = useMutation({
    mutationFn: async (data: Partial<SecuritySettings>) => {
      const response = await api.put('/user/security', data);
      return response.data;
    },
    onSuccess: () => {
      toast.success('Security settings updated');
      refetch();
    },
    onError: () => {
      toast.error('Failed to update security settings');
    },
  });

  const disconnectSessionMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      const response = await api.delete(`/user/session/${sessionId}`);
      return response.data;
    },
    onSuccess: () => {
      toast.success('Session disconnected');
      refetch();
    },
    onError: () => {
      toast.error('Failed to disconnect session');
    },
  });

  useEffect(() => {
    if (settings?.data) {
      setFormData({
        two_factor_enabled: settings.data.two_factor_enabled,
        privacy_mode: settings.data.privacy_mode || 'public',
      });
    }
  }, [settings]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettingsMutation.mutate(formData);
  };

  return (
    <SlideUpModal
      isOpen={isOpen}
      onClose={onClose}
      title="Security & Privacy"
      size="lg"
    >
      <div className="max-w-2xl mx-auto">

          {isLoading ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-500"></div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Login Info */}
              <div className="bg-gray-800/50 backdrop-blur p-4 rounded-xl border border-gray-700">
                <h3 className="text-white font-semibold mb-3">Login Information</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Last Login</span>
                    <span className="text-white">
                      {settings?.data.last_login_at ? new Date(settings.data.last_login_at).toLocaleString() : 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Last IP Address</span>
                    <span className="text-white">{settings?.data.last_ip_address || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Failed Login Attempts</span>
                    <span className="text-white">{settings?.data.login_attempts || 0}</span>
                  </div>
                </div>
              </div>

              {/* Security Settings */}
              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Two-Factor Authentication */}
                <div className="flex items-center justify-between bg-gray-800/50 backdrop-blur p-4 rounded-xl border border-gray-700">
                  <div>
                    <h3 className="text-white font-semibold">Two-Factor Authentication</h3>
                    <p className="text-gray-400 text-sm mt-1">Add an extra layer of security</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, two_factor_enabled: !formData.two_factor_enabled })}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      formData.two_factor_enabled ? 'bg-cyan-500' : 'bg-gray-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        formData.two_factor_enabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {/* Privacy Mode */}
                <div className="bg-gray-800/50 backdrop-blur p-4 rounded-xl border border-gray-700">
                  <h3 className="text-white font-semibold mb-3">Privacy Mode</h3>
                  <div className="space-y-2">
                    <label className="flex items-center space-x-3">
                      <input
                        type="radio"
                        name="privacy"
                        value="public"
                        checked={formData.privacy_mode === 'public'}
                        onChange={(e) => setFormData({ ...formData, privacy_mode: e.target.value })}
                        className="text-cyan-500"
                      />
                      <div>
                        <span className="text-white">Public</span>
                        <p className="text-gray-400 text-sm">Profile visible to everyone</p>
                      </div>
                    </label>
                    <label className="flex items-center space-x-3">
                      <input
                        type="radio"
                        name="privacy"
                        value="friends"
                        checked={formData.privacy_mode === 'friends'}
                        onChange={(e) => setFormData({ ...formData, privacy_mode: e.target.value })}
                        className="text-cyan-500"
                      />
                      <div>
                        <span className="text-white">Friends Only</span>
                        <p className="text-gray-400 text-sm">Profile visible to friends</p>
                      </div>
                    </label>
                    <label className="flex items-center space-x-3">
                      <input
                        type="radio"
                        name="privacy"
                        value="private"
                        checked={formData.privacy_mode === 'private'}
                        onChange={(e) => setFormData({ ...formData, privacy_mode: e.target.value })}
                        className="text-cyan-500"
                      />
                      <div>
                        <span className="text-white">Private</span>
                        <p className="text-gray-400 text-sm">Profile hidden from everyone</p>
                      </div>
                    </label>
                  </div>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={updateSettingsMutation.isPending}
                  className="w-full bg-gradient-to-r from-cyan-600 to-purple-600 hover:from-cyan-500 hover:to-purple-500 text-white font-bold py-3 rounded-lg transition-all duration-300 flex items-center justify-center space-x-2"
                >
                  <Shield className="w-4 h-4" />
                  <span>Update Security Settings</span>
                </button>
              </form>

              {/* Active Sessions */}
              {settings?.data.active_sessions && settings.data.active_sessions.length > 0 && (
                <div className="bg-gray-800/50 backdrop-blur p-4 rounded-xl border border-gray-700">
                  <h3 className="text-white font-semibold mb-3">Active Sessions</h3>
                  <div className="space-y-3">
                    {settings.data.active_sessions.map((session) => (
                      <div key={session.id} className="flex items-center justify-between p-3 bg-gray-700/50 rounded-lg">
                        <div className="flex items-center space-x-3">
                          <Smartphone className="w-5 h-5 text-cyan-400" />
                          <div>
                            <p className="text-white text-sm">{session.device_name}</p>
                            <p className="text-gray-400 text-xs">{session.ip_address}</p>
                            <p className="text-gray-400 text-xs">
                              Last active: {new Date(session.last_activity).toLocaleString()}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => disconnectSessionMutation.mutate(session.id)}
                          className="text-red-400 hover:text-red-300"
                        >
                          <LogOut className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
      </div>
    </SlideUpModal>
  );
};