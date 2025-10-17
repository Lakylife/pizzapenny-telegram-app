import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';

interface FullscreenModalProps {
  title?: string;
  children: React.ReactNode;
  onClose: () => void;
  isOpen: boolean;
  className?: string;
}

export const FullscreenModal: React.FC<FullscreenModalProps> = ({ 
  title, 
  children, 
  onClose, 
  isOpen,
  className = ''
}) => {
  const [isAnimating, setIsAnimating] = useState(false);
  
  // Prevent body scroll when modal is open and handle animation
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      // Also prevent scrolling on main content container
      const mainContent = document.querySelector('.flex-1.pb-24.pt-2');
      if (mainContent) {
        (mainContent as HTMLElement).style.overflow = 'hidden';
      }
      // Start animation after a short delay
      const timer = setTimeout(() => setIsAnimating(true), 10);
      return () => clearTimeout(timer);
    } else {
      document.body.style.overflow = 'unset';
      // Restore scrolling on main content container
      const mainContent = document.querySelector('.flex-1.pb-24.pt-2');
      if (mainContent) {
        (mainContent as HTMLElement).style.overflowY = 'auto';
      }
      setIsAnimating(false);
    }
    
    return () => {
      document.body.style.overflow = 'unset';
      const mainContent = document.querySelector('.flex-1.pb-24.pt-2');
      if (mainContent) {
        (mainContent as HTMLElement).style.overflowY = 'auto';
      }
    };
  }, [isOpen]);

  const handleClose = () => {
    setIsAnimating(false);
    setTimeout(onClose, 300); // Wait for animation to complete
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 fullscreen-modal" data-modal="true">
      {/* Background overlay */}
      <div 
        className={`absolute inset-0 bg-black/95 backdrop-blur-xl transition-opacity duration-300 ${isAnimating ? 'opacity-100' : 'opacity-0'}`} 
        onClick={handleClose} 
      />
      
      {/* Modal content - slides from bottom */}
      <div 
        className={`fixed bottom-0 left-0 w-full transition-transform duration-300 ease-out transform 
          ${isAnimating ? 'translate-y-0' : 'translate-y-full'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative w-full flex flex-col bg-gradient-to-br from-gray-900 via-purple-900/20 to-gray-900 rounded-t-3xl max-h-[92vh] overflow-hidden">
          {/* Animated background elements */}
          <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
            <div className="absolute -top-40 -left-40 w-80 h-80 bg-cyan-400/10 rounded-full blur-3xl animate-pulse"></div>
            <div className="absolute -bottom-40 -right-40 w-80 h-80 bg-purple-400/10 rounded-full blur-3xl animate-pulse delay-1000"></div>
          </div>
          
          {/* Drag handle */}
          <div className="w-12 h-1 bg-white/20 rounded-full mx-auto mt-3"></div>
          
          {/* Header */}
          <div className="relative z-10 flex items-center justify-between p-4 border-b border-gray-800">
            {title && (
              <h2 className="text-2xl font-bold bg-gradient-to-r from-cyan-400 to-purple-400 bg-clip-text text-transparent">
                {title}
              </h2>
            )}
            <button
              onClick={handleClose}
              className="ml-auto p-2 rounded-full bg-gradient-to-br from-gray-800 to-gray-900 hover:from-gray-700 hover:to-gray-800 transition-all duration-300 shadow-lg hover:shadow-purple-500/20 border border-gray-700/50 hover:scale-110"
            >
              <X className="w-6 h-6 text-cyan-400" />
            </button>
          </div>
          
          {/* Content - scrollable */}
          <div className="relative z-10 flex-1 overflow-y-auto" style={{ overscrollBehavior: 'contain' }}>
            <div className={`p-4 pb-8 ${className}`}>
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};