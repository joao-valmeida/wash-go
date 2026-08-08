import React from 'react';

interface PayModalProps {
  isOpen: boolean;
  isProcessing: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function PayModal({ isOpen, isProcessing, onConfirm, onCancel }: PayModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white p-6 rounded-2xl shadow-xl max-w-md w-full">
        <h3 className="text-xl font-bold text-slate-900 mb-2">Reservation Payment</h3>
        <p className="text-slate-600 mb-6">
          The cycle cost is <span className="font-semibold text-green-700">$ 15.00</span>. Confirm payment to unlock the machine.
        </p>
        
        <div className="flex gap-3 justify-end">
          <button
            onClick={onCancel}
            disabled={isProcessing}
            className="px-4 py-2 rounded-xl font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={isProcessing}
            className="px-4 py-2 rounded-xl font-medium text-white bg-yellow-500 hover:bg-yellow-600 transition-colors disabled:opacity-50 min-w-[140px]"
          >
            {isProcessing ? 'Processing...' : 'Simulate Payment'}
          </button>
        </div>
      </div>
    </div>
  );
}
