import React, { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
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
  const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(null);
  
  // Create portal container on mount
  useEffect(() => {
    // Check if portal container already exists
    let container = document.getElementById('modal-portal');
    if (!container) {
      container = document.createElement('div');
      container.id = 'modal-portal';
      container.style.position = 'fixed';
      container.style.top = '0';
      container.style.left = '0';
      container.style.width = '0';
      container.style.height = '0';
      container.style.zIndex = '2147483647';
      document.body.appendChild(container);
    }
    setPortalContainer(container);
    
    return () => {
      // Don't remove the container as other modals might be using it
    };
  }, []);
  
  // Control visibility and animation
  useEffect(() => {
    console.log('[MODAL] isOpen changed to:', isOpen, 'title:', title);
    if (isOpen) {
      // Store currently focused element
      previousActiveElement.current = document.activeElement as HTMLElement;
      
      // Store current scroll position
      const scrollY = window.scrollY;
      
      // Show modal
      setIsVisible(true);
      
      // Prevent body scrolling - comprehensive approach
      document.body.style.overflow = 'hidden';
      document.body.style.position = 'fixed';
      document.body.style.top = `-${scrollY}px`;
      document.body.style.width = '100%';
      document.body.style.touchAction = 'none';
      document.body.classList.add('modal-open');
      
      // Also prevent scrolling on documentElement for iOS
      document.documentElement.style.overflow = 'hidden';
      
      // Fix viewport height for mobile keyboards
      const vh = window.innerHeight * 0.01;
      document.documentElement.style.setProperty('--vh', `${vh}px`);
      
      // Handle viewport resize for mobile keyboards
      const handleResize = () => {
        const vh = window.innerHeight * 0.01;
        document.documentElement.style.setProperty('--vh', `${vh}px`);
      };
      
      window.addEventListener('resize', handleResize);
      window.addEventListener('orientationchange', handleResize);
      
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
      
      // Prevent touch events from propagating to body
      const handleTouchMove = (e: TouchEvent) => {
        // Only allow scrolling within the modal content
        const target = e.target as HTMLElement;
        const modalContent = modalRef.current?.querySelector('.custom-scrollbar');
        
        // Allow touch events on input fields for copy/paste
        if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
          return;
        }
        
        if (modalContent && modalContent.contains(target)) {
          // Allow scrolling within modal content
          return;
        }
        
        // Prevent all other scrolling
        e.preventDefault();
        e.stopPropagation();
      };
      
      document.addEventListener('keydown', handleTabKey);
      document.addEventListener('keydown', handleEscapeKey);
      document.addEventListener('touchmove', handleTouchMove, { passive: false });
      
      return () => {
        document.removeEventListener('keydown', handleTabKey);
        document.removeEventListener('keydown', handleEscapeKey);
        document.removeEventListener('touchmove', handleTouchMove);
        window.removeEventListener('resize', handleResize);
        window.removeEventListener('orientationchange', handleResize);
      };
    } else {
      // Close animation
      setIsAnimating(false);
      setTimeout(() => {
        setIsVisible(false);
        
        // Restore body scroll position
        const scrollY = document.body.style.top;
        document.body.style.overflow = '';
        document.body.style.position = '';
        document.body.style.top = '';
        document.body.style.width = '';
        document.body.style.touchAction = '';
        document.body.classList.remove('modal-open');
        
        // Restore documentElement overflow
        document.documentElement.style.overflow = '';
        
        // Restore scroll position
        if (scrollY) {
          window.scrollTo(0, parseInt(scrollY || '0') * -1);
        }
        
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
    console.log('[MODAL] Backdrop clicked', e.target, e.currentTarget);
    // Only close if clicking the backdrop itself
    if (e.target === e.currentTarget) {
      handleClose();
    }
  };
  
  const handleXButtonClick = (e: React.MouseEvent) => {
    console.log('[MODAL] X button clicked');
    e.preventDefault();
    e.stopPropagation();
    handleClose();
  };
  
  const handleBackdropTouchMove = (e: React.TouchEvent) => {
    // Prevent scrolling when touching the backdrop
    e.preventDefault();
    e.stopPropagation();
  };

  if (!isVisible || !portalContainer) {
    console.log('[MODAL] Not rendering - isVisible:', isVisible, 'portalContainer:', !!portalContainer, 'title:', title);
    return null;
  }
  
  console.log('[MODAL] Rendering modal:', title, 'isAnimating:', isAnimating);
  
  const sizeClass = size === 'lg' ? 'max-w-2xl' : size === 'sm' ? 'max-w-md' : 'max-w-lg';
  
  const modalContent = (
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
        className="fixed inset-0 flex items-end justify-center slideup-modal-backdrop telegram-web-app"
        style={{ 
          isolation: 'isolate', // Create new stacking context
          zIndex: 999999, // Inline style as backup
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          touchAction: 'none' // Prevent touch scrolling
        }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        ref={modalRef}
        onTouchMove={handleBackdropTouchMove}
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
          className={`w-full ${sizeClass} slideup-modal-content transition-all duration-300 ease-out transform ${
            isAnimating ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0'
          }`}
          style={{
            zIndex: 1000000, // Inline style as backup
            position: 'relative'
          }}
        >
          <div 
            className="bg-gradient-to-br from-gray-900/98 via-purple-900/40 to-gray-900/98 shadow-[0_-10px_40px_rgba(124,58,237,0.3)] border-t border-x border-purple-500/30 rounded-t-3xl w-full overflow-hidden flex flex-col"
            style={{
              maxHeight: 'calc(var(--vh, 1vh) * 90)', // Use custom viewport height
              minHeight: '300px' // Ensure minimum height for keyboard interactions
            }}
          >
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
                onClick={handleXButtonClick}
                onTouchEnd={handleXButtonClick}
                className="close-button p-2 rounded-full bg-gradient-to-br from-gray-800/90 to-gray-900/90 hover:from-gray-700 hover:to-gray-800 transition-all duration-300 shadow-lg hover:shadow-purple-500/30 border border-gray-700/60 hover:scale-110 active:scale-95"
                aria-label="Close modal"
                type="button"
                style={{ 
                  pointerEvents: 'auto',
                  touchAction: 'manipulation',
                  zIndex: 1000001,
                  position: 'relative'
                }}
              >
                <X className="w-5 h-5 text-cyan-400" />
              </button>
            </div>
            
            {/* Content - scrollable with custom scrollbar */}
            <div 
              className="flex-1 overflow-y-auto p-4 pb-8 custom-scrollbar" 
              style={{ 
                overscrollBehavior: 'contain',
                WebkitOverflowScrolling: 'touch',
                touchAction: 'pan-y',
                pointerEvents: 'auto',
                minHeight: '200px' // Ensure minimum height for keyboard interactions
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
  
  // Render modal through portal
  return ReactDOM.createPortal(modalContent, portalContainer);
};