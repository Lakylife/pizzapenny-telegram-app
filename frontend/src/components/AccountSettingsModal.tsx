import React, { useState, useEffect } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Save, User, Mail, Globe, Bell, Image, Shield, Copy, Eye, EyeOff, QrCode } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../utils/api';
import { useAuth } from '../hooks/useAuth';
import { useBlockchainWallet } from '../hooks/useBlockchainWallet';
import { SlideUpModal } from './modals/SlideUpModal';
import { QRCodeModal } from './modals/QRCodeModal';

interface AccountSettings {
  username: string;
  email: string;
  avatar: string;
  bio: string;
  language: string;
  notifications_enabled: boolean;
}

interface AccountSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AccountSettingsModal: React.FC<AccountSettingsModalProps> = ({ isOpen, onClose }) => {
  const { refreshUser } = useAuth();
  const { primaryWallet } = useBlockchainWallet();
  const [showSensitiveInfo, setShowSensitiveInfo] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);
  const [qrData, setQrData] = useState('');
  const [formData, setFormData] = useState<AccountSettings>({
    username: '',
    email: '',
    avatar: '🍕',
    bio: '',
    language: 'en',
    notifications_enabled: true,
  });

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard!`);
  };

  const { data: settings, isLoading } = useQuery<{ success: boolean; data: AccountSettings }>({
    queryKey: ['accountSettings'],
    queryFn: async () => {
      const response = await api.get('/user/settings');
      console.log('Account settings response:', response.data);
      return response.data;
    },
    enabled: isOpen,
  });

  const updateSettingsMutation = useMutation({
    mutationFn: async (data: Partial<AccountSettings>) => {
      const response = await api.put('/user/settings', data);
      return response.data;
    },
    onSuccess: () => {
      toast.success('Settings updated successfully');
      refreshUser(); // Refresh user data to update UI
      onClose();
    },
    onError: () => {
      toast.error('Failed to update settings');
    },
  });

  useEffect(() => {
    if (settings?.data) {
      console.log('Updating form data with settings:', settings.data);
      setFormData({
        username: settings.data.username || '',
        email: settings.data.email || '',
        avatar: settings.data.avatar || '🍕',
        bio: settings.data.bio || '',
        language: settings.data.language || 'en',
        notifications_enabled: settings.data.notifications_enabled !== undefined ? settings.data.notifications_enabled : true,
      });
    }
  }, [settings]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettingsMutation.mutate(formData);
  };

  const avatarOptions = ['🍕', '🚀', '⭐', '💎', '🎯', '🎮', '🏆', '🌟'];

  return (
    <SlideUpModal
      isOpen={isOpen}
      onClose={onClose}
      title="Account Settings"
      size="lg"
    >
      <div className="max-w-2xl mx-auto">

          {isLoading ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-500"></div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Avatar Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  <Image className="w-4 h-4 inline mr-1" />
                  Avatar
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {avatarOptions.map((avatar) => (
                    <button
                      key={avatar}
                      type="button"
                      onClick={() => setFormData({ ...formData, avatar })}
                      className={`w-full h-14 rounded-lg flex items-center justify-center text-2xl border-2 transition-all ${
                        formData.avatar === avatar
                          ? 'border-cyan-500 bg-cyan-500/20'
                          : 'border-gray-700 hover:border-gray-600'
                      }`}
                    >
                      {avatar}
                    </button>
                  ))}
                </div>
              </div>

              {/* Username */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  <User className="w-4 h-4 inline mr-1" />
                  Username
                </label>
                <input
                  type="text"
                  value={formData.username}
                  readOnly
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2 text-gray-400 cursor-not-allowed"
                />
              </div>

              {/* Email */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  <Mail className="w-4 h-4 inline mr-1" />
                  Email
                </label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2 text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>

              {/* Bio */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Bio
                </label>
                <textarea
                  value={formData.bio}
                  onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                  rows={3}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2 text-white focus:border-cyan-500 focus:outline-none resize-none"
                  placeholder="Tell us about yourself..."
                />
              </div>

              {/* Language */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  <Globe className="w-4 h-4 inline mr-1" />
                  Language
                </label>
                <select
                  value={formData.language}
                  onChange={(e) => setFormData({ ...formData, language: e.target.value })}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2 text-white focus:border-cyan-500 focus:outline-none"
                >
                  <option value="en">English</option>
                  <option value="ru">Русский</option>
                  <option value="es">Español</option>
                  <option value="fr">Français</option>
                </select>
              </div>

              {/* Notifications */}
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-gray-300">
                  <Bell className="w-4 h-4 inline mr-1" />
                  Enable Notifications
                </label>
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, notifications_enabled: !formData.notifications_enabled })}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    formData.notifications_enabled ? 'bg-cyan-500' : 'bg-gray-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      formData.notifications_enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Wallet Details removed - available in Wallet page */}
              {false && primaryWallet && (
                <div className="border-t border-gray-700 pt-6 mt-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-white flex items-center">
                      <Shield className="w-5 h-5 mr-2" />
                      Wallet Details
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowSensitiveInfo(!showSensitiveInfo)}
                      className="p-2 text-gray-400 hover:text-white transition-colors rounded-lg hover:bg-gray-600/50"
                      title={showSensitiveInfo ? "Hide sensitive info" : "Show sensitive info"}
                    >
                      {showSensitiveInfo ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>

                  <div className="space-y-4">
                    {/* Wallet Address */}
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2">
                        Wallet Address
                      </label>
                      <div className="bg-gray-700/50 border border-gray-600/30 rounded-lg p-3 flex items-center justify-between">
                        <span className="text-white font-mono text-sm break-all">
                          {primaryWallet.wallet_address}
                        </span>
                        <div className="flex space-x-2 ml-3">
                          <button
                            type="button"
                            onClick={() => copyToClipboard(primaryWallet.wallet_address, 'Wallet address')}
                            className="p-2 text-gray-400 hover:text-white transition-colors rounded-lg hover:bg-gray-600/50"
                            title="Copy address"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setQrData(primaryWallet.wallet_address);
                              setShowQRModal(true);
                            }}
                            className="p-2 text-gray-400 hover:text-white transition-colors rounded-lg hover:bg-gray-600/50"
                            title="Show QR code"
                          >
                            <QrCode className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Public Key */}
                    {primaryWallet.public_key && (
                      <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">
                          Public Key
                        </label>
                        <div className="bg-gray-700/50 border border-gray-600/30 rounded-lg p-3 flex items-center justify-between">
                          <span className="text-white font-mono text-sm break-all">
                            {primaryWallet.public_key}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(primaryWallet.public_key || '', 'Public key')}
                            className="ml-3 p-2 text-gray-400 hover:text-white transition-colors rounded-lg hover:bg-gray-600/50"
                            title="Copy public key"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Miner ID */}
                    {primaryWallet.miner_id && (
                      <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">
                          Miner ID
                        </label>
                        <div className="bg-gray-700/50 border border-gray-600/30 rounded-lg p-3 flex items-center justify-between">
                          <span className="text-white font-mono text-sm">
                            {primaryWallet.miner_id}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(primaryWallet.miner_id || '', 'Miner ID')}
                            className="ml-3 p-2 text-gray-400 hover:text-white transition-colors rounded-lg hover:bg-gray-600/50"
                            title="Copy miner ID"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}

                    {/* API Secret */}
                    {primaryWallet.api_secret && (
                      <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">
                          API Secret
                        </label>
                        <div className="bg-gray-700/50 border border-gray-600/30 rounded-lg p-3 flex items-center justify-between">
                          <span className="text-white font-mono text-sm break-all">
                            {'•'.repeat(32)}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(primaryWallet.api_secret || '', 'API Secret')}
                            className="ml-3 p-2 text-gray-400 hover:text-white transition-colors rounded-lg hover:bg-gray-600/50"
                            title="Copy API secret"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={updateSettingsMutation.isPending}
                className="w-full bg-gradient-to-r from-cyan-600 to-purple-600 hover:from-cyan-500 hover:to-purple-500 text-white font-bold py-3 rounded-lg transition-all duration-300 flex items-center justify-center space-x-2"
              >
                <Save className="w-4 h-4" />
                <span>Save Changes</span>
              </button>
            </form>
          )}
      </div>

      {/* QR Code Modal */}
      <QRCodeModal
        isOpen={showQRModal}
        onClose={() => setShowQRModal(false)}
        title="Wallet Address"
        data={qrData}
        description="Scan this QR code to share your wallet address"
      />
    </SlideUpModal>
  );
};