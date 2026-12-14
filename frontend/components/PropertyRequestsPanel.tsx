import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';
import {
  ABUJA_DISTRICTS,
  PROPERTY_TYPE_LABELS,
  type PropertyType,
  type TenantRequest,
  type TenantRequestStatus,
} from '../types';

interface Props {
  mode: 'admin' | 'agent';
  onChanged?: () => void;
}

const STATUS_STYLE: Record<TenantRequestStatus, { bg: string; color: string; label: string }> = {
  pending: { bg: '#fef3c7', color: '#92400e', label: 'Pending Review' },
  approved: { bg: '#dcfce7', color: '#166534', label: 'Published' },
  rejected: { bg: '#fee2e2', color: '#991b1b', label: 'Rejected' },
};

export default function PropertyRequestsPanel({ mode, onChanged }: Props) {
  const { user } = useAuth();
  const [requests, setRequests] = useState<TenantRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | TenantRequestStatus>('all');
  const [districtFilter, setDistrictFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState<PropertyType | ''>('');
  const [search, setSearch] = useState('');
  const [actingId, setActingId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<TenantRequest | null>(null);
  const [rejectNote, setRejectNote] = useState('');

  const agentUnverified = mode === 'agent' && !user?.isKycVerified;

  const loadRequests = useCallback(async () => {
    if (agentUnverified) {
      setRequests([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const endpoint = mode === 'admin' ? '/api/admin/requests' : '/api/requests';
      const res = await api.get<{ requests: TenantRequest[] }>(endpoint);
      setRequests(res.requests || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load property requests');
    } finally {
      setLoading(false);
    }
  }, [mode, agentUnverified]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  async function handleReview(id: string, action: 'approve' | 'reject', adminNote?: string) {
    setActingId(id);
    setError('');
    try {
      await api.put(`/api/admin/requests/${id}/review`, { action, adminNote });
      setRejectTarget(null);
      setRejectNote('');
      await loadRequests();
      onChanged?.();
    } catch (err: any) {
      setError(err.message || 'Review action failed');
    } finally {
      setActingId(null);
    }
  }

  const counts = useMemo(() => ({
    all: requests.length,
    pending: requests.filter(r => r.status === 'pending').length,
    approved: requests.filter(r => r.status === 'approved').length,
    rejected: requests.filter(r => r.status === 'rejected').length,
  }), [requests]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter(r => {
      if (mode === 'admin' && statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (districtFilter && r.preferredLocation !== districtFilter) return false;
      if (typeFilter && r.propertyType !== typeFilter) return false;
      if (q) {
        const hay = `${r.preferredLocation} ${r.notes || ''} ${r.tenantName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [requests, mode, statusFilter, districtFilter, typeFilter, search]);

  if (agentUnverified) {
    return (
      <div className="glass-card" style={{ padding: '40px 24px', borderRadius: 18, textAlign: 'center' }}>
        <div style={{ fontSize: 36, marginBottom: 10 }}>🔒</div>
        <h3 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 800, color: 'var(--text-primary)' }}>
          KYC Verification Required
        </h3>
        <p style={{ margin: 0, fontSize: 14, color: 'var(--text-secondary)', maxWidth: 460, marginInline: 'auto' }}>
          Only KYC-verified agents can view approved tenant property requests. Once an administrator approves your KYC, published requests will appear here.
        </p>
      </div>
    );
  }

  return (
    <div>
      {/* Filters */}
      <div className="glass-card" style={{ padding: 16, borderRadius: 16, marginBottom: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {mode === 'admin' && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {(['all', 'pending', 'approved', 'rejected'] as const).map(s => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                style={{
                  padding: '6px 14px',
                  borderRadius: 99,
                  border: '1.5px solid var(--border-color)',
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: 700,
                  background: statusFilter === s ? 'var(--color-primary)' : 'var(--glass-bg-subtle)',
                  color: statusFilter === s ? '#fff' : 'var(--text-secondary)',
                }}
              >
                {s === 'all' ? 'All' : STATUS_STYLE[s].label} ({counts[s]})
              </button>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search district, notes, or tenant…"
            style={{ flex: '2 1 200px' }}
          />
          <select value={districtFilter} onChange={e => setDistrictFilter(e.target.value)} style={{ flex: '1 1 150px' }}>
            <option value="">All Districts</option>
            {ABUJA_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
          <select value={typeFilter} onChange={e => setTypeFilter(e.target.value as PropertyType | '')} style={{ flex: '1 1 150px' }}>
            <option value="">All Types</option>
            {(Object.keys(PROPERTY_TYPE_LABELS) as PropertyType[]).map(t => (
              <option key={t} value={t}>{PROPERTY_TYPE_LABELS[t]}</option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div style={{ background: 'rgba(232,76,61,.1)', border: '1px solid rgba(232,76,61,.3)', borderRadius: 12, padding: '10px 14px', marginBottom: 14, color: '#E84C3D', fontSize: 13 }}>
          {error}
        </div>
      )}

      {loading ? (
        <p style={{ color: 'var(--text-muted)', padding: '24px 0' }}>Loading property requests…</p>
      ) : filtered.length === 0 ? (
        <div className="glass-card" style={{ padding: '44px 20px', borderRadius: 18, textAlign: 'center', color: 'var(--text-muted)' }}>
          <div style={{ fontSize: 34, marginBottom: 8 }}>📌</div>
          <p style={{ margin: 0, fontWeight: 700, color: 'var(--text-secondary)' }}>
            {mode === 'admin' ? 'No property requests match these filters' : 'No published property requests yet'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {filtered.map(req => {
            const badge = STATUS_STYLE[req.status] || STATUS_STYLE.pending;
            return (
              <div key={req.id} className="glass-card" style={{ padding: '18px 20px', borderRadius: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
                <div style={{ flex: '1 1 320px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                    <span style={{ fontWeight: 800, fontSize: 16, color: 'var(--text-primary)' }}>
                      {PROPERTY_TYPE_LABELS[req.propertyType] || req.propertyType} in {req.preferredLocation}
                    </span>
                    <span style={{ borderRadius: 99, fontSize: 11, padding: '2px 10px', fontWeight: 700, background: badge.bg, color: badge.color }}>
                      {badge.label}
                    </span>
                  </div>

                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-primary)', marginBottom: 6 }}>
                    Max Budget: ₦{Number(req.budget).toLocaleString()}/yr
                  </div>

                  {req.notes && (
                    <p style={{ margin: '0 0 8px', fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                      {req.notes}
                    </p>
                  )}

                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Requested by {req.tenantName || 'Tenant'}
                    {mode === 'admin' && req.tenantEmail ? ` (${req.tenantEmail})` : ''}
                    {' · '}
                    {new Date(req.createdAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </div>

                  {req.adminNote && (
                    <div style={{ marginTop: 8, fontSize: 12, color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                      Admin note: {req.adminNote}
                    </div>
                  )}
                </div>

                {mode === 'admin' && (
                  <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                    {req.status !== 'approved' && (
                      <button
                        disabled={actingId === req.id}
                        onClick={() => handleReview(req.id, 'approve')}
                        style={{ padding: '8px 14px', background: '#dcfce7', color: '#166534', border: 'none', borderRadius: 9, cursor: 'pointer', fontWeight: 700, fontSize: 13 }}
                      >
                        {actingId === req.id ? 'Saving…' : 'Approve & Publish'}
                      </button>
                    )}
                    {req.status !== 'rejected' && (
                      <button
                        disabled={actingId === req.id}
                        onClick={() => { setRejectTarget(req); setRejectNote(''); }}
                        style={{ padding: '8px 14px', background: 'rgba(232,76,61,.1)', border: '1.5px solid rgba(232,76,61,.25)', borderRadius: 9, cursor: 'pointer', fontWeight: 600, fontSize: 13, color: '#E84C3D' }}
                      >
                        Reject
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {rejectTarget && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'var(--bg-overlay)', zIndex: 250, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
          onClick={e => { if (e.target === e.currentTarget) setRejectTarget(null); }}
        >
          <div className="glass-card" style={{ width: '100%', maxWidth: 420, padding: '26px 24px', borderRadius: 20 }}>
            <h3 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 800, color: 'var(--text-primary)' }}>
              Reject Property Request
            </h3>
            <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--text-secondary)' }}>
              {PROPERTY_TYPE_LABELS[rejectTarget.propertyType]} in {rejectTarget.preferredLocation}
            </p>
            <textarea
              value={rejectNote}
              onChange={e => setRejectNote(e.target.value)}
              rows={3}
              placeholder="Optional reason / note…"
              style={{ width: '100%', marginBottom: 18 }}
            />
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                style={{ flex: 1, padding: '11px', background: 'var(--glass-bg-subtle)', border: '1.5px solid var(--border-color)', borderRadius: 12, cursor: 'pointer', fontWeight: 700, color: 'var(--text-primary)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actingId === rejectTarget.id}
                onClick={() => handleReview(rejectTarget.id, 'reject', rejectNote)}
                style={{ flex: 1, padding: '11px', background: '#E84C3D', color: '#fff', border: 'none', borderRadius: 12, cursor: 'pointer', fontWeight: 700 }}
              >
                {actingId === rejectTarget.id ? 'Rejecting…' : 'Confirm Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
