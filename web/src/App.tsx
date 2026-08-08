import React, { useEffect, useState } from 'react';
import { Header } from './components/Header';
import { MachineGrid } from './components/MachineGrid';
import { ReserveModal } from './components/ReserveModal';
import { PayModal } from './components/PayModal';
import { type Machine } from './types';

function App() {
  const [machines, setMachines] = useState<Machine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Modal states
  const [selectedMachine, setSelectedMachine] = useState<Machine | null>(null);
  const [isReserveModalOpen, setIsReserveModalOpen] = useState(false);
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    fetchMachines();

    const eventSource = new EventSource('/api/events');
    
    eventSource.addEventListener('machine_status_changed', (e) => {
      try {
        const data = JSON.parse(e.data);
        console.log('SSE Event:', data);
        fetchMachines();
      } catch (err) {
        console.error('Error parsing SSE data', err);
      }
    });

    return () => {
      eventSource.close();
    };
  }, []);

  const fetchMachines = async () => {
    try {
      const res = await fetch('/api/machines');
      if (!res.ok) throw new Error('Failed to load machines');
      const data = await res.json();
      setMachines(data);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const openReserveModal = (machineId: string) => {
    const machine = machines.find(m => m.id === machineId);
    if (machine) {
      setSelectedMachine(machine);
      setIsReserveModalOpen(true);
    }
  };

  const openPayModal = (machineId: string) => {
    const machine = machines.find(m => m.id === machineId);
    if (machine) {
      setSelectedMachine(machine);
      setIsPayModalOpen(true);
    }
  };

  const closeModals = () => {
    setIsReserveModalOpen(false);
    setIsPayModalOpen(false);
    setSelectedMachine(null);
  };

  const handleConfirmReserve = async () => {
    if (!selectedMachine) return;
    
    try {
      setIsProcessing(true);
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          machineId: selectedMachine.id,
          userId: crypto.randomUUID(),
          cycleName: 'standard-wash',
          cycleDuration: 15 * 60,
          price: 15.00
        })
      });
      
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Error reserving');
      }
      
      await fetchMachines();
      closeModals();
    } catch (err) {
      alert(`Reservation failed: ${(err as Error).message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmPay = async () => {
    if (!selectedMachine) return;
    
    // If backend did not send currentOrderId, we need to alert or fetch
    if (!selectedMachine.currentOrderId) {
      alert('Failure: orderId not found for this machine.');
      return;
    }
    
    try {
      setIsProcessing(true);
      const res = await fetch(`/api/orders/${selectedMachine.currentOrderId}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          method: 'card',
          simulateOutcome: 'paid' // The backend expects 'simulateOutcome' with uppercase O
        })
      });
      
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Error paying');
      }

      // Automatically call /commands start after payment confirmation
      const startRes = await fetch(`/api/machines/${selectedMachine.id}/commands`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'start', orderId: selectedMachine.currentOrderId })
      });
      
      if (!startRes.ok) {
        console.warn('Could not start the machine automatically.');
      }
      
      await fetchMachines();
      closeModals();
    } catch (err) {
      alert(`Payment failed: ${(err as Error).message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <Header />
      
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-slate-900">Select a machine</h2>
          <p className="text-slate-500 mt-1">
            Choose an available machine, reserve and make a payment to start.
          </p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-6">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex justify-center items-center py-20">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : (
          <MachineGrid 
            machines={machines} 
            onReserve={openReserveModal}
            onPay={openPayModal}
            processingId={isProcessing ? selectedMachine?.id || null : null}
          />
        )}
      </main>

      {/* Modals */}
      <ReserveModal 
        isOpen={isReserveModalOpen}
        machineName={selectedMachine?.label || ''}
        isProcessing={isProcessing}
        onConfirm={handleConfirmReserve}
        onCancel={closeModals}
      />

      <PayModal 
        isOpen={isPayModalOpen}
        isProcessing={isProcessing}
        onConfirm={handleConfirmPay}
        onCancel={closeModals}
      />
    </div>
  );
}

export default App;
