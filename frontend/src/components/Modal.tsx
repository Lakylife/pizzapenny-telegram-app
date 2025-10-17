// /src/components/Modal.tsx
import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  size?: 'sm' | 'lg';
}

const Modal: React.FC<ModalProps> = ({ title, children, onClose, size = 'sm' }) => {
  const [isOpen, setIsOpen] = useState(false);
  
  useEffect(() => {
    // Set a small delay to allow the animation to start
    const timer = setTimeout(() => setIsOpen(true), 10);
    
    // Add overflow hidden to body to prevent scrolling behind modal
    document.body.style.overflow = 'hidden';
    // Also prevent scrolling on main content container
    const mainContent = document.querySelector('.flex-1.pb-24.pt-2');
    if (mainContent) {
      (mainContent as HTMLElement).style.overflow = 'hidden';
    }
    
    return () => {
      clearTimeout(timer);
      document.body.style.overflow = '';
      const mainContent = document.querySelector('.flex-1.pb-24.pt-2');
      if (mainContent) {
        (mainContent as HTMLElement).style.overflowY = 'auto';
      }
    };
  }, []);
  
  const handleCloseButton = (e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    console.log('[MODAL DEBUG] Close button clicked');
    
    setIsOpen(false);
    // Keep a small timeout for smooth animation
    setTimeout(() => {
      onClose();
      document.body.style.overflow = '';
    }, 150);
  };
  
  const handleBackdropClick = (e: React.MouseEvent) => {
    // Only close if clicking the backdrop itself
    if (e.target === e.currentTarget) {
      handleCloseButton(e);
    }
  };
  
  return (
    <div 
      className="fixed inset-0 bg-black/90 backdrop-blur-xl flex items-center justify-center p-4 overflow-hidden modal-backdrop"
      onClick={handleBackdropClick}
      data-modal="true"
    >
      <div className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-full max-h-full flex items-center justify-center">
        {/* Static background elements for modal */}
        <div className="absolute -top-20 -left-20 w-40 h-40 bg-cyan-400/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute -bottom-20 -right-20 w-40 h-40 bg-purple-400/10 rounded-full blur-3xl pointer-events-none"></div>
        
        <div
          className={`relative bg-gradient-to-br from-gray-900/95 via-purple-900/30 to-gray-900/95 
          border border-cyan-500/30 rounded-3xl p-6 shadow-2xl backdrop-blur-md 
          transition-all duration-200
          ${isOpen ? 'opacity-100 scale-100' : 'opacity-0 scale-95'}
          ${size === 'lg' ? 'w-full max-w-2xl' : 'w-full max-w-md'}`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/5 via-purple-500/5 to-cyan-500/5 rounded-3xl"></div>
          
          <div className="relative">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold bg-gradient-to-r from-cyan-400 to-purple-400 bg-clip-text text-transparent">
                {title}
              </h2>
              <button
                onClick={handleCloseButton}
                className="p-3 rounded-full bg-gradient-to-br from-gray-800 to-gray-900 hover:from-red-600 hover:to-red-700 transition-all duration-100 shadow-lg hover:shadow-red-500/20 border border-gray-700/50 hover:scale-110 active:scale-95"
                style={{ 
                  minWidth: '44px', 
                  minHeight: '44px',
                  WebkitTapHighlightColor: 'transparent'
                }}
              >
                <X className="w-6 h-6 text-cyan-400 hover:text-white" />
              </button>
            </div>
            <div className="max-h-[75vh] overflow-y-auto overflow-x-hidden pb-4" style={{ overscrollBehavior: 'contain' }}>
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Modal;