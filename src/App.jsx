import { useState, useCallback } from 'react';
import WorkOrder from './WorkOrder';
import VoiceModal from './VoiceModal';

export default function App() {
  const [modalOpen, setModalOpen] = useState(false);

  const openModal = useCallback(() => setModalOpen(true), []);
  const closeModal = useCallback(() => setModalOpen(false), []);

  return (
    <div className="app">
      <WorkOrder />

      {/* FAB Button */}
      <button
        className={`fab${modalOpen ? ' hidden' : ''}`}
        onClick={openModal}
        aria-label="Open voice assistant"
      >
        <svg className="fab-icon" width="26" height="26" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="3" stroke="#4F46E5" strokeWidth="1.6" />
          <circle cx="12" cy="12" r="6.5" stroke="#4F46E5" strokeWidth="1.4" opacity="0.7" />
          <circle cx="12" cy="12" r="10" stroke="#4F46E5" strokeWidth="1.2" opacity="0.4" />
        </svg>
      </button>

      {/* Modal Overlay */}
      <div
        className={`modal-overlay${modalOpen ? ' active' : ''}`}
        onClick={closeModal}
      />

      {/* Voice Agent Modal */}
      <VoiceModal open={modalOpen} onClose={closeModal} />
    </div>
  );
}
