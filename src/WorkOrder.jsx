export default function WorkOrder() {
  return (
    <>
      <header className="header">
        <button className="back-btn" aria-label="Go back">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path d="M15 18L9 12L15 6" stroke="#2563EB" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <h1 className="header-title">Work Order</h1>
        <div className="header-right" />
      </header>

      <main className="content">
        <div className="wo-title-section">
          <h2 className="wo-number">Work Order #2873</h2>
          <p className="wo-meta">Created by Jake Carni &middot; Mar 3, 2024</p>
        </div>

        <div className="info-row">
          <span className="info-label">Status</span>
          <span className="status-badge">ASSIGNED</span>
        </div>

        <div className="info-row">
          <span className="info-label">Assigned To</span>
          <span className="info-value">Darrell Steward</span>
        </div>

        <div className="vehicle-card">
          <img
            className="vehicle-img"
            src="https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?w=120&h=120&fit=crop&auto=format"
            alt="Vehicle 1742"
            onError={(e) => {
              e.target.style.background = 'linear-gradient(135deg,#cbd5e1,#94a3b8)';
              e.target.style.fontSize = '20px';
              e.target.alt = '';
            }}
          />
          <div className="vehicle-info">
            <span className="vehicle-id">1742</span>
            <span className="vehicle-desc">2021 Freightliner Cascadia</span>
          </div>
          <svg className="chevron-right" width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M9 6L15 12L9 18" stroke="#9CA3AF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>

        <div className="section">
          <div className="section-header">
            <span className="section-title">Description</span>
            <svg className="section-chevron" width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path d="M18 15L12 9L6 15" stroke="#9CA3AF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div className="section-body">
            <div className="description-box">PM Schedule A</div>
          </div>
        </div>

        <div className="section">
          <div className="section-header">
            <span className="section-title">Service Tasks (0)</span>
            <svg className="section-chevron" width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path d="M6 9L12 15L18 9" stroke="#9CA3AF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </div>

        <div className="section">
          <div className="section-header">
            <span className="section-title">Items (0)</span>
            <svg className="section-chevron" width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path d="M6 9L12 15L18 9" stroke="#9CA3AF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </div>

        <div className="section">
          <div className="section-header">
            <span className="section-title">Closing note</span>
            <svg className="section-chevron" width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path d="M18 15L12 9L6 15" stroke="#9CA3AF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div className="section-body">
            <input className="closing-note-input" placeholder="Add a closing note" readOnly />
          </div>
        </div>
      </main>
    </>
  );
}
