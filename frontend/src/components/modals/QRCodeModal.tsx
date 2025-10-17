// frontend/src/components/modals/QRCodeModal.tsx - QR Code modal component
import React from 'react';
import { SlideUpModal } from './SlideUpModal';
import { Copy, Download } from 'lucide-react';
import toast from 'react-hot-toast';

interface QRCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  data: string;
  description?: string;
}

export const QRCodeModal: React.FC<QRCodeModalProps> = ({ 
  isOpen, 
  onClose, 
  title, 
  data, 
  description 
}) => {
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(data)}`;
  
  const copyToClipboard = () => {
    navigator.clipboard.writeText(data);
    toast.success('Copied to clipboard!');
  };

  const downloadQR = () => {
    const link = document.createElement('a');
    link.href = qrCodeUrl;
    link.download = `${title.replace(/\s+/g, '_')}_QR.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('QR code downloaded!');
  };

  return (
    <SlideUpModal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      size="sm"
    >
      <div className="p-6 text-center">
        {/* QR Code Image */}
        <div className="bg-white rounded-2xl p-4 mx-auto mb-6 w-fit">
          <img 
            src={qrCodeUrl} 
            alt={`QR Code for ${title}`}
            className="w-64 h-64 mx-auto"
            onError={(e) => {
              const target = e.target as HTMLImageElement;
              target.src = `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300"><rect width="300" height="300" fill="%23f3f4f6"/><text x="150" y="150" text-anchor="middle" dy="0.35em" font-family="Arial" font-size="16" fill="%236b7280">QR Code Error</text></svg>`;
            }}
          />
        </div>

        {/* Description */}
        {description && (
          <p className="text-gray-400 text-sm mb-4">
            {description}
          </p>
        )}

        {/* Data Display */}
        <div className="bg-gray-800/50 border border-gray-600/30 rounded-lg p-3 mb-6">
          <p className="text-white font-mono text-sm break-all">
            {data}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex space-x-3">
          <button
            onClick={copyToClipboard}
            className="flex-1 bg-gray-700 hover:bg-gray-600 text-white py-3 rounded-lg transition-colors duration-200 flex items-center justify-center space-x-2"
          >
            <Copy className="w-4 h-4" />
            <span>Copy</span>
          </button>
          <button
            onClick={downloadQR}
            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg transition-colors duration-200 flex items-center justify-center space-x-2"
          >
            <Download className="w-4 h-4" />
            <span>Download</span>
          </button>
        </div>
      </div>
    </SlideUpModal>
  );
};