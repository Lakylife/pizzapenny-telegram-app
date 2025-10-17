import React, { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface SlideUpModalProps {
  title: string;
  children: React.ReactNode;
  isOpen: boolean;
  onClose: () => void;
  size?: 'sm' | 'md' | 'lg';
}

export const SlideUpModal: React.FC<SlideUpModalProps> = ({ 
  title, 
  children, 
  isOpen, 
  onClose,
  size = 'md'
}) => {
  const [isAnimating, setIsAnimating] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);
  const previousActiveElement = useRef<HTMLElement | null>(null);
  
  // Control visibility and animation
  useEffect(() => {
    if (isOpen) {
      // Store currently focused element
      previousActiveElement.current = document.activeElement as HTMLElement;
      
      // Show modal
      setIsVisible(true);
      document.body.style.overflow = 'hidden';
      
      // Force browser to apply styles before animation
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setIsAnimating(true);
        });
      });
      
      // Focus trap
      const handleTabKey = (e: KeyboardEvent) => {
        if (e.key === 'Tab' && modalRef.current) {
          const focusableElements = modalRef.current.querySelectorAll(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
          );
          const firstElement = focusableElements[0] as HTMLElement;
          const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;
          
          if (e.shiftKey && document.activeElement === firstElement) {
            lastElement.focus();
            e.preventDefault();
          } else if (!e.shiftKey && document.activeElement === lastElement) {
            firstElement.focus();
            e.preventDefault();
          }
        }
      };
      
      // Handle escape key
      const handleEscapeKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          handleClose();
        }
      };
      
      document.addEventListener('keydown', handleTabKey);
      document.addEventListener('keydown', handleEscapeKey);
      
      return () => {
        document.removeEventListener('keydown', handleTabKey);
        document.removeEventListener('keydown', handleEscapeKey);
      };
    } else {
      // Close animation
      setIsAnimating(false);
      setTimeout(() => {
        setIsVisible(false);
        document.body.style.overflow = '';
        // Restore focus to previous element
        if (previousActiveElement.current && previousActiveElement.current.focus) {
          previousActiveElement.current.focus();
        }
      }, 300);
    }
  }, [isOpen]);
  
  const handleClose = () => {
    console.log('[MODAL] Close triggered');
    onClose();
  };
  
  const handleBackdropClick = (e: React.MouseEvent) => {
    // Only close if clicking the backdrop itself
    if (e.target === e.currentTarget) {
      handleClose();
    }
  };

  if (!isVisible) return null;
  
  const sizeClass = size === 'lg' ? 'max-w-2xl' : size === 'sm' ? 'max-w-md' : 'max-w-lg';
  
  return (
    <>
      {/* Hidden element to announce modal state to screen readers */}
      <div 
        role="status" 
        aria-live="polite" 
        aria-atomic="true" 
        className="sr-only"
      >
        {isOpen ? 'Modal opened' : 'Modal closed'}
      </div>
      
      {/* Modal Portal */}
      <div 
        className="fixed inset-0 flex items-end justify-center"
        style={{ 
          zIndex: 2147483647, // Maximum safe z-index
          isolation: 'isolate' // Create new stacking context
        }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        ref={modalRef}
      >
        {/* Backdrop with animation */}
        <div 
          className={`absolute inset-0 bg-black/90 backdrop-blur-xl transition-opacity duration-300 ${
            isAnimating ? 'opacity-100' : 'opacity-0'
          }`}
          onClick={handleBackdropClick}
          aria-hidden="true"
        />
        
        {/* Modal container that slides up */}
        <div 
          className={`w-full ${sizeClass} transition-all duration-300 ease-out transform ${
            isAnimating ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0'
          }`}
          style={{ 
            zIndex: 2147483647,
            position: 'relative'
          }}
        >
          <div className="bg-gradient-to-br from-gray-900/98 via-purple-900/40 to-gray-900/98 shadow-[0_-10px_40px_rgba(124,58,237,0.3)] border-t border-x border-purple-500/30 rounded-t-3xl w-full overflow-hidden flex flex-col max-h-[90vh]">
            {/* Drag handle */}
            <div className="w-16 h-1.5 bg-gradient-to-r from-purple-500/40 via-cyan-500/40 to-purple-500/40 rounded-full mx-auto mt-3 cursor-grab active:cursor-grabbing"></div>
            
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-gray-800/50">
              <h2 
                id="modal-title"
                className="text-2xl font-bold bg-gradient-to-r from-cyan-400 to-purple-400 bg-clip-text text-transparent"
              >
                {title}
              </h2>
              <button
                onClick={handleClose}
                className="p-2 rounded-full bg-gradient-to-br from-gray-800/90 to-gray-900/90 hover:from-gray-700 hover:to-gray-800 transition-all duration-300 shadow-lg hover:shadow-purple-500/30 border border-gray-700/60 hover:scale-110 active:scale-95"
                aria-label="Close modal"
                type="button"
              >
                <X className="w-5 h-5 text-cyan-400" />
              </button>
            </div>
            
            {/* Content - scrollable with custom scrollbar */}
            <div 
              className="flex-1 overflow-y-auto p-4 pb-8 custom-scrollbar" 
              style={{ 
                overscrollBehavior: 'contain',
                WebkitOverflowScrolling: 'touch'
              }}
            >
              {children}
            </div>
            
            {/* Optional footer gradient fade */}
            <div className="absolute bottom-0 left-0 right-0 h-8 bg-gradient-to-t from-gray-900/80 to-transparent pointer-events-none"></div>
          </div>
        </div>
      </div>
    </>
  );
};