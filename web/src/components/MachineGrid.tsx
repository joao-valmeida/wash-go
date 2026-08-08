import React from 'react';
import { type Machine } from '../types';
import { MachineCard } from './MachineCard';

interface MachineGridProps {
  machines: Machine[];
  onReserve: (id: string) => void;
  onPay: (id: string, reservationId: string) => void;
  processingId: string | null;
}

export function MachineGrid({ machines, onReserve, onPay, processingId }: MachineGridProps) {
  if (machines.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-slate-500">No machines found.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
      {machines.map((machine) => (
        <MachineCard
          key={machine.id}
          machine={machine}
          onReserve={onReserve}
          onPay={onPay}
          isProcessing={processingId === machine.id}
        />
      ))}
    </div>
  );
}
