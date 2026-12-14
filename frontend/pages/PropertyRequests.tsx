import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import PropertyRequestsPanel from '../components/PropertyRequestsPanel';
import ThemeToggle from '../components/ThemeToggle';
import UserMenu from '../components/UserMenu';

export default function PropertyRequests() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const backPath = isAdmin ? '/admin' : '/agent';

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-page)' }}>
      <header className="glass-header" style={{ position: 'sticky', top: 0, zIndex: 50, padding: '0 20px' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', height: 88, display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ marginRight: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
            <button onClick={() => navigate(backPath)} aria-label="Back to portal" style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', display: 'flex' }}>
              <img src="/verifind-logo.png" alt="Verifind" style={{ height: 80, width: 'auto' }} />
            </button>
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
              {isAdmin ? 'Admin · Requests' : 'Agent · Requests'}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              onClick={() => navigate(backPath)}
              style={{ padding: '8px 16px', background: 'var(--glass-bg-subtle)', border: '1.5px solid var(--border-color)', borderRadius: 10, fontWeight: 600, fontSize: 13, cursor: 'pointer', color: 'var(--text-primary)' }}
            >
              ← Back to {isAdmin ? 'Admin' : 'Agent'} Portal
            </button>
            <ThemeToggle size={38} />
            <UserMenu />
          </div>
        </div>
      </header>

      <div style={{ maxWidth: 1100, margin: '0 auto', padding: 20 }}>
        <div style={{ marginBottom: 20 }}>
          <h1 style={{ margin: '0 0 6px', fontSize: 24, fontWeight: 800, color: 'var(--text-primary)' }}>
            📌 Property Requests
          </h1>
          <p style={{ margin: 0, fontSize: 14, color: 'var(--text-secondary)' }}>
            {isAdmin
              ? 'Review tenant property requests and approve them before they are published to verified agents.'
              : 'Browse admin-approved tenant property requests across Abuja.'}
          </p>
        </div>

        <PropertyRequestsPanel mode={isAdmin ? 'admin' : 'agent'} />
      </div>
    </div>
  );
}
