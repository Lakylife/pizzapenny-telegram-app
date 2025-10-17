import React from 'react';
import { Ticket } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { api } from '../utils/api';

interface TicketInfo {
  tickets: number;
  max_tickets: number;
  time_until_refresh: number;
  refresh_interval_seconds: number;
  can_refresh: boolean;
  is_premium: boolean;
}

interface TicketCounterProps {
  minimal?: boolean;
  onClick?: () => void;
}

const TicketCounter: React.FC<TicketCounterProps> = ({ minimal = false, onClick }) => {
  const navigate = useNavigate();

  // Get ticket information
  const { data: ticketInfo } = useQuery<TicketInfo>({
    queryKey: ['gameTickets'],
    queryFn: async () => {
      const response = await api.get('/games/tickets');
      return response.data.data;
    },
  });

  const handleClick = () => {
    if (onClick) {
      onClick();
    } else {
      navigate('/games');
    }
  };

  if (!ticketInfo) {
    return null;
  }

  if (minimal) {
    return (
      <div 
        onClick={handleClick}
        className="flex items-center px-2 py-1 bg-purple-500/20 border border-purple-500/30 rounded-full cursor-pointer hover:bg-purple-500/30 transition-colors"
      >
        <Ticket className="w-3.5 h-3.5 text-purple-400 mr-1" />
        <span className="text-white text-xs font-semibold">{ticketInfo.tickets}</span>
      </div>
    );
  }

  return (
    <div 
      onClick={handleClick}
      className="flex items-center px-3 py-1.5 bg-purple-500/20 border border-purple-500/30 rounded-full cursor-pointer hover:bg-purple-500/30 transition-colors"
    >
      <Ticket className="w-4 h-4 text-purple-400 mr-2" />
      <span className="text-white font-semibold">{ticketInfo.tickets}</span>
      <span className="text-gray-400 mx-1">/{ticketInfo.max_tickets}</span>
      <span className="text-purple-300 text-sm">Tickets</span>
    </div>
  );
};

export default TicketCounter;