import { type Machine, type MachineStatus } from '../types';
import { Waves, Wind } from 'lucide-react';
import React from 'react';

interface MachineCardProps {
  machine: Machine;
  onReserve: (id: string) => void;
  onPay: (id: string, reservationId: string) => void;
  isProcessing?: boolean;
}

const statusConfig: Record<MachineStatus, { color: string; bg: string; text: string; label: string }> = {
  AVAILABLE: { color: 'text-green-800', bg: 'bg-green-100', text: 'border-green-200', label: 'Available' },
  RESERVED: { color: 'text-yellow-800', bg: 'bg-yellow-100', text: 'border-yellow-200', label: 'Reserved' },
  IN_USE: { color: 'text-blue-800', bg: 'bg-blue-100', text: 'border-blue-200', label: 'In Use' },
  COMPLETED: { color: 'text-purple-800', bg: 'bg-purple-100', text: 'border-purple-200', label: 'Completed' },
  MAINTENANCE: { color: 'text-gray-800', bg: 'bg-gray-100', text: 'border-gray-200', label: 'Maintenance' },
};

export function MachineCard({ machine, onReserve, onPay, isProcessing }: MachineCardProps) {
  const config = statusConfig[machine.status] || statusConfig.MAINTENANCE;
  
  return (
    <div className={`flex flex-col bg-white rounded-2xl border ${config.text} shadow-sm overflow-hidden hover:shadow-md transition-shadow duration-200`}>
      <div className={`p-4 border-b ${config.text} flex justify-between items-start`}>
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-lg ${config.bg}`}>
            {machine.type === 'WASHER' ? (
              <Waves className={`w-6 h-6 ${config.color}`} />
            ) : (
              <Wind className={`w-6 h-6 ${config.color}`} />
            )}
          </div>
          <div>
            <h3 className="font-semibold text-slate-900">{machine.label}</h3>
            <span className="text-sm text-slate-500 capitalize">{machine.type.toLowerCase()}</span>
          </div>
        </div>
        <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${config.bg} ${config.color}`}>
          {config.label}
        </span>
      </div>
      
      <div className="p-4 flex-1 flex flex-col justify-end bg-slate-50/50">
        {machine.status === 'AVAILABLE' && (
          <button
            onClick={() => onReserve(machine.id)}
            disabled={isProcessing}
            className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-xl transition-colors disabled:opacity-50"
          >
            Reserve
          </button>
        )}
        
        {machine.status === 'RESERVED' && (
          <button
            onClick={() => onPay(machine.id, machine.currentOrderId || '')}
            disabled={isProcessing}
            className="w-full py-2.5 px-4 bg-yellow-500 hover:bg-yellow-600 text-white font-medium rounded-xl transition-colors disabled:opacity-50"
          >
            Pay Now
          </button>
        )}
        
        {machine.status === 'IN_USE' && (
          <div className="flex items-center justify-center py-2 text-sm text-blue-600 font-medium">
            <span className="relative flex h-3 w-3 mr-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-blue-500"></span>
            </span>
            Operating
          </div>
        )}
        
        {(machine.status === 'MAINTENANCE' || machine.status === 'COMPLETED') && (
          <div className="flex items-center justify-center py-2 text-sm text-slate-500 font-medium">
            Unavailable
          </div>
        )}
      </div>
    </div>
  );
}
