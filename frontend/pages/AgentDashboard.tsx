import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';
import AgentBankSetup from '../components/AgentBankSetup';
import AgentProfile from '../components/AgentProfile';
import PropertyDetail from '../components/PropertyDetail';
import PropertyRequestsPanel from '../components/PropertyRequestsPanel';
import NinVerificationModal from '../components/NinVerificationModal';
import ThemeToggle from '../components/ThemeToggle';
import UserMenu from '../components/UserMenu';
import { ABUJA_DISTRICTS, PROPERTY_TYPE_LABELS, IMAGE_CATEGORIES, type Property, type Booking, type PropertyType, type ImageCategory, type CategorizedImage } from '../types';
import { validateImageFile } from '../utils/imageValidation';

type Tab = 'listings' | 'bookings' | 'requests' | 'bank' | 'profile';

interface FormState {
  title: string;
  description: string;
  overview: string;
  aboutProperty: string;
  listedBy: string;
  district: string;
  address: string;
  lat: string;
  lng: string;
  type: PropertyType;
  baseRent: string;
  serviceCharge: string;
  cautionFee: string;
  agencyFee: string;
  legalFee: string;
  videoUrl: string;
  images: string;
  bedrooms: string;
  bathrooms: string;
  sqm: string;
  furnished: boolean;
  parking: boolean;
  listingMode: 'Rent' | 'Shortlet' | 'Sale';
  agentNin: string;
}

const EMPTY_FORM: FormState = {
  title: '', description: '', overview: '', aboutProperty: '', listedBy: '', district: '', address: '',
  lat: '', lng: '',
  type: 'Self_contain',
  baseRent: '', serviceCharge: '', cautionFee: '', agencyFee: '', legalFee: '',
  videoUrl: '', images: '',
  bedrooms: '', bathrooms: '', sqm: '',
  furnished: false, parking: false, listingMode: 'Rent',
  agentNin: '',
};

export default function AgentDashboard() {
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  const [tab, setTab] = useState<Tab>('listings');
  const [properties, setProperties] = useState<Property[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showNinModal, setShowNinModal] = useState(false);
  const [editProp, setEditProp] = useState<Property | null>(null);
  const [viewProp, setViewProp] = useState<Property | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Property | null>(null);
  const [rescheduleFor, setRescheduleFor] = useState<Booking | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [toast, setToast] = useState('');
  const [form, setForm] = useState<FormState>({ ...EMPTY_FORM });
  const [categorizedImageList, setCategorizedImageList] = useState<CategorizedImage[]>([]);
  const [newImgUrl, setNewImgUrl] = useState('');
  const [newImgCat, setNewImgCat] = useState<ImageCategory>('Living Room');
  const [imgValError, setImgValError] = useState('');

  const [formError, setFormError] = useState('');
  const [formLoading, setFormLoading] = useState(false);
  const [percents, setPercents] = useState({ serviceCharge: '', cautionFee: '', agencyFee: '', legalFee: '' });

  function fmtMoney(val: string) {
    const n = val.replace(/,/g, '');
    if (!n || isNaN(Number(n))) return val;
    return Number(n).toLocaleString();
  }
  function calcPct(base: string, pct: string) {
    const b = Number(base.replace(/,/g, '')); const p = Number(pct);
    return b && p ? String(Math.round(b * p / 100)) : '';
  }
  function backCalcPct(base: number, fee: number) {
    return base ? String(Math.round(fee / base * 1000) / 10) : '';
  }
  function onBaseRentChange(val: string) {
    const digits = val.replace(/,/g, '').replace(/\D/g, '');
    setForm(f => ({
      ...f, baseRent: digits,
      serviceCharge: calcPct(digits, percents.serviceCharge),
      cautionFee: calcPct(digits, percents.cautionFee),
      agencyFee: calcPct(digits, percents.agencyFee),
      legalFee: calcPct(digits, percents.legalFee),
    }));
  }
  function onPctChange(key: keyof typeof percents, pct: string) {
    setPercents(p => ({ ...p, [key]: pct }));
    setForm(f => ({ ...f, [key]: calcPct(f.baseRent, pct) }));
  }

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, bRes] = await Promise.all([
        api.get<{ properties: Property[] }>(`/api/properties?agentId=${user!.id}`),
        api.get<{ bookings: Booking[] }>('/api/bookings'),
      ]);
      setProperties(pRes.properties);
      setBookings(bRes.bookings);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  }, [user]);

  useEffect(() => { loadData(); }, [loadData]);

  function startListingForm() {
    setForm({ ...EMPTY_FORM, agentNin: user?.nin || '' });
    setCategorizedImageList([]);
    setPercents({ serviceCharge: '', cautionFee: '', agencyFee: '', legalFee: '' });
    setEditProp(null); setShowForm(true); setFormError('');
  }

  function openCreate() {
    if (!user?.nin) {
      setShowNinModal(true);
      return;
    }
    startListingForm();
  }

  function openEdit(p: Property) {
    setPercents({
      serviceCharge: backCalcPct(p.baseRent, p.serviceCharge),
      cautionFee: backCalcPct(p.baseRent, p.cautionFee),
      agencyFee: backCalcPct(p.baseRent, p.agencyFee || 0),
      legalFee: backCalcPct(p.baseRent, p.legalFee || 0),
    });
    setForm({
      title: p.title,
      description: p.description || '',
      overview: p.overview || '',
      aboutProperty: p.aboutProperty || '',
      listedBy: p.listedBy || '',
      district: p.district,
      address: p.address || '',
      lat: String(p.lat || ''),
      lng: String(p.lng || ''),
      type: p.type,
      baseRent: String(p.baseRent),
      serviceCharge: String(p.serviceCharge),
      cautionFee: String(p.cautionFee),
      agencyFee: String(p.agencyFee || ''),
      legalFee: String(p.legalFee || ''),
      videoUrl: p.videoUrl,
      images: p.images.join(','),
      bedrooms: String(p.bedrooms || ''),
      bathrooms: String(p.bathrooms || ''),
      sqm: String(p.sqm || ''),
      furnished: p.furnished,
      parking: p.parking,
      listingMode: p.listingMode,
      agentNin: user?.nin || '',
    });
    setCategorizedImageList(p.categorizedImages || p.images.map(url => ({ url, category: 'Other' as ImageCategory })));
    setEditProp(p); setShowForm(true); setFormError('');
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImgValError('');
    const validation = await validateImageFile(file, { minWidth: 600, minHeight: 400, maxSizeBytes: 5 * 1024 * 1024 });
    if (!validation.valid) {
      setImgValError(validation.error || 'Image validation failed');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const item: CategorizedImage = { url: reader.result, category: newImgCat };
        setCategorizedImageList(prev => [...prev, item]);
      }
    };
    reader.readAsDataURL(file);
  }

  function addImageUrl() {
    if (!newImgUrl.trim()) return;
    setCategorizedImageList(prev => [...prev, { url: newImgUrl.trim(), category: newImgCat }]);
    setNewImgUrl('');
  }

  function removeCategorizedImage(idx: number) {
    setCategorizedImageList(prev => prev.filter((_, i) => i !== idx));
  }

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    if (!form.videoUrl) { setFormError('A video walkthrough is required'); return; }

    // Feature 10: Check NIN requirement
    if (!user?.nin && !form.agentNin) {
      setFormError('NIN is required to publish or create a listing. Please enter your 11-digit NIN.');
      return;
    }

    setFormLoading(true);
    try {
      // If NIN provided and not yet saved to user profile, update profile
      if (form.agentNin && form.agentNin !== user?.nin) {
        await api.put<{ user: any }>('/api/auth/me', { nin: form.agentNin });
        await refreshUser();
      }

      const allImages = Array.from(new Set([
        ...categorizedImageList.map(ci => ci.url),
        ...(form.images ? form.images.split(',').map(s => s.trim()).filter(Boolean) : []),
      ]));

      const body = {
        ...form,
        baseRent: form.baseRent.replace(/,/g, ''),
        images: allImages,
        categorizedImages: categorizedImageList,
      };

      if (editProp) {
        await api.put(`/api/properties/${editProp.id}`, body);
      } else {
        await api.post('/api/properties', body);
      }
      setShowForm(false);
      loadData();
    } catch (err: any) {
      setFormError(err.message || 'Failed to save listing');
    } finally {
      setFormLoading(false);
    }
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  }

  async function deleteProp(id: string) {
    try { await api.delete(`/api/properties/${id}`); setConfirmDelete(null); loadData(); }
    catch (err: any) { setConfirmDelete(null); showToast(err.message || 'Failed to delete listing'); }
  }

  async function handleBookingAction(id: string, status: string, proposedDate?: string) {
    try {
      await api.put(`/api/bookings/${id}`, { status, proposedDate });
      loadData();
    } catch (err: any) { showToast(err.message || 'Action failed'); }
  }

  async function submitReschedule() {
    if (!rescheduleFor || !rescheduleDate) return;
    await handleBookingAction(rescheduleFor.id, 'rescheduled', rescheduleDate);
    setRescheduleFor(null);
    setRescheduleDate('');
  }

  const todayStr = new Date().toISOString().slice(0, 10);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-page)' }}>
      {/* Header */}
      <header className="glass-header" style={{ position: 'sticky', top: 0, zIndex: 50, padding: '0 20px' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', height: 88, display: 'flex', alignItems: 'center', gap: 12 }}>
          <button onClick={() => navigate('/')} aria-label="Go to homepage" style={{ marginRight: 'auto', background: 'none', border: 'none', padding: 0, cursor: 'pointer', display: 'flex' }}>
            <img src="/verifind-logo.png" alt="Verifind" style={{ height: 80, width: 'auto' }} />
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button onClick={() => navigate('/requests')} style={{ padding: '8px 16px', background: 'var(--glass-bg-subtle)', border: '1.5px solid var(--border-color)', borderRadius: 10, fontWeight: 600, fontSize: 13, cursor: 'pointer', color: 'var(--text-primary)' }}>
              📌 Property Requests
            </button>
            <button onClick={() => navigate('/properties')} style={{ padding: '8px 16px', background: 'var(--glass-bg-subtle)', border: '1.5px solid var(--border-color)', borderRadius: 10, fontWeight: 600, fontSize: 13, cursor: 'pointer', color: 'var(--text-primary)' }}>
              🌐 View All Properties
            </button>
            <ThemeToggle size={38} />
            <UserMenu items={[{ label: 'My Profile', icon: '👤', onClick: () => setTab('profile') }]} />
          </div>
        </div>
      </header>

      <div style={{ maxWidth: 1100, margin: '0 auto', padding: 20 }}>
        {/* Tabs */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 24, borderBottom: '1.5px solid var(--border-color)', paddingBottom: 0, flexWrap: 'wrap' }}>
          {([['listings', 'My Listings'], ['bookings', 'Booking Requests'], ['requests', 'Property Requests'], ['bank', 'Bank Setup'], ['profile', 'Profile']] as [Tab, string][]).map(([t, label]) => (
            <button key={t} onClick={() => setTab(t)} style={{
              padding: '10px 18px', border: 'none', background: 'none', cursor: 'pointer',
              fontWeight: 700, fontSize: 14, color: tab === t ? 'var(--color-primary)' : 'var(--text-muted)',
              borderBottom: tab === t ? '2.5px solid var(--color-primary)' : '2.5px solid transparent',
              marginBottom: -1.5,
            }}>
              {label}
              {t === 'bookings' && bookings.filter(b => b.status === 'pending').length > 0 && (
                <span style={{ marginLeft: 6, background: 'var(--color-accent)', color: '#fff', borderRadius: 99, fontSize: 11, padding: '1px 6px', fontWeight: 800 }}>
                  {bookings.filter(b => b.status === 'pending').length}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Listings tab */}
        {tab === 'listings' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
              <button onClick={openCreate} style={{ padding: '10px 20px', background: 'var(--color-primary)', color: '#fff', border: 'none', borderRadius: 12, fontWeight: 700, cursor: 'pointer', fontSize: 14 }}>
                + New Listing
              </button>
            </div>
            {loading ? <p style={{ color: 'var(--text-muted)' }}>Loading…</p> : (
              properties.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--text-muted)' }}>
                  <div style={{ fontSize: 40, marginBottom: 12 }}>🏠</div>
                  <p style={{ fontWeight: 700, color: 'var(--text-secondary)' }}>No listings yet</p>
                  <p style={{ fontSize: 14 }}>Create your first listing above</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {properties.map(p => (
                    <div key={p.id} className="glass-card" style={{ padding: 18, display: 'flex', gap: 16, alignItems: 'flex-start', borderRadius: 18 }}>
                      {p.images[0] && <img src={p.images[0]} alt="" style={{ width: 80, height: 64, objectFit: 'cover', borderRadius: 10, flexShrink: 0 }} />}
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 4 }}>{p.title}</div>
                        <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 6 }}>
                          {PROPERTY_TYPE_LABELS[p.type]} · {p.district} · ₦{p.baseRent.toLocaleString()}/yr
                        </div>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          <StatusBadge status={p.status} />
                          {p.isVerified && <span style={{ background: '#dcfce7', color: '#166534', borderRadius: 99, fontSize: 11, padding: '2px 9px', fontWeight: 700 }}>Verified</span>}
                          {p.isFeatured && <span style={{ background: '#fef3c7', color: '#92400e', borderRadius: 99, fontSize: 11, padding: '2px 9px', fontWeight: 700 }}>Featured</span>}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                        <button onClick={() => setViewProp(p)} style={{ padding: '7px 14px', background: 'var(--glass-bg-subtle)', border: '1.5px solid var(--border-color)', borderRadius: 9, cursor: 'pointer', fontSize: 13, fontWeight: 600, color: 'var(--color-primary)' }}>View</button>
                        <button onClick={() => openEdit(p)} style={{ padding: '7px 14px', background: 'var(--glass-bg-subtle)', border: '1.5px solid var(--border-color)', borderRadius: 9, cursor: 'pointer', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>Edit</button>
                        <button onClick={() => setConfirmDelete(p)} style={{ padding: '7px 14px', background: 'rgba(232,76,61,.1)', border: '1.5px solid rgba(232,76,61,.25)', borderRadius: 9, cursor: 'pointer', fontSize: 13, fontWeight: 600, color: '#E84C3D' }}>Delete</button>
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}
          </>
        )}

        {/* Bookings tab */}
        {tab === 'bookings' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {bookings.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 40 }}>No booking requests yet</p>
            ) : bookings.map(b => (
              <div key={b.id} className="glass-card" style={{ padding: 18, borderRadius: 18 }}>
                <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 4 }}>{b.propertyTitle}</div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 10 }}>
                  From: {b.tenantName} · Requested: {new Date(b.requestedDate).toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short' })}
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <StatusBadge status={b.status} />
                  {b.status === 'pending' && (
                    <>
                      <button onClick={() => handleBookingAction(b.id, 'accepted')} style={{ padding: '6px 14px', background: '#dcfce7', color: '#166534', border: 'none', borderRadius: 9, cursor: 'pointer', fontWeight: 700, fontSize: 13 }}>Accept</button>
                      <button onClick={() => { setRescheduleFor(b); setRescheduleDate(''); }} style={{ padding: '6px 14px', background: 'var(--glass-bg-subtle)', border: '1.5px solid var(--border-color)', borderRadius: 9, cursor: 'pointer', fontWeight: 600, fontSize: 13, color: 'var(--text-primary)' }}>
                        Reschedule
                      </button>
                      <button onClick={() => handleBookingAction(b.id, 'cancelled')} style={{ padding: '6px 14px', background: 'rgba(232,76,61,.1)', border: '1.5px solid rgba(232,76,61,.25)', borderRadius: 9, cursor: 'pointer', fontSize: 13, fontWeight: 600, color: '#E84C3D' }}>Cancel</button>
                    </>
                  )}
                  {b.agentNote && <span style={{ fontSize: 12, color: 'var(--text-muted)', fontStyle: 'italic' }}>Note: {b.agentNote}</span>}
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'requests' && <PropertyRequestsPanel mode="agent" />}
        {tab === 'bank' && <AgentBankSetup />}
        {tab === 'profile' && <AgentProfile />}
      </div>

      {/* View listing modal */}
      {viewProp && (
        <PropertyDetail property={viewProp} onClose={() => setViewProp(null)} onPay={() => {}} />
      )}

      {/* Delete confirmation modal */}
      {confirmDelete && (
        <div style={{ position: 'fixed', inset: 0, background: 'var(--bg-overlay)', zIndex: 250, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
          onClick={e => { if (e.target === e.currentTarget) setConfirmDelete(null); }}>
          <div className="glass-card" style={{ width: '100%', maxWidth: 400, padding: '28px 26px', borderRadius: 20 }}>
            <h3 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 800, color: 'var(--text-primary)' }}>Delete this listing?</h3>
            <p style={{ margin: '0 0 22px', fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              "{confirmDelete.title}" will be permanently removed. This can't be undone.
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setConfirmDelete(null)} style={{ flex: 1, padding: '12px', background: 'var(--glass-bg-subtle)', border: '1.5px solid var(--border-color)', borderRadius: 12, cursor: 'pointer', fontWeight: 700, color: 'var(--text-primary)' }}>Cancel</button>
              <button onClick={() => deleteProp(confirmDelete.id)} style={{ flex: 1, padding: '12px', background: '#E84C3D', color: '#fff', border: 'none', borderRadius: 12, cursor: 'pointer', fontWeight: 700 }}>Delete</button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule modal */}
      {rescheduleFor && (
        <div style={{ position: 'fixed', inset: 0, background: 'var(--bg-overlay)', zIndex: 250, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
          onClick={e => { if (e.target === e.currentTarget) setRescheduleFor(null); }}>
          <div className="glass-card" style={{ width: '100%', maxWidth: 400, padding: '28px 26px', borderRadius: 20 }}>
            <h3 style={{ margin: '0 0 6px', fontSize: 18, fontWeight: 800, color: 'var(--text-primary)' }}>Propose a new date</h3>
            <p style={{ margin: '0 0 18px', fontSize: 14, color: 'var(--text-secondary)' }}>{rescheduleFor.propertyTitle}</p>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>New inspection date</label>
            <input type="date" min={todayStr} value={rescheduleDate} onChange={e => setRescheduleDate(e.target.value)} style={{ width: '100%', marginBottom: 22 }} />
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setRescheduleFor(null)} style={{ flex: 1, padding: '12px', background: 'var(--glass-bg-subtle)', border: '1.5px solid var(--border-color)', borderRadius: 12, cursor: 'pointer', fontWeight: 700, color: 'var(--text-primary)' }}>Cancel</button>
              <button onClick={submitReschedule} disabled={!rescheduleDate} style={{ flex: 1, padding: '12px', background: 'var(--color-primary)', color: '#fff', border: 'none', borderRadius: 12, cursor: rescheduleDate ? 'pointer' : 'not-allowed', fontWeight: 700, opacity: rescheduleDate ? 1 : 0.6 }}>Propose Date</button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div style={{ position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)', zIndex: 300, background: '#E84C3D', color: '#fff', padding: '12px 20px', borderRadius: 12, fontWeight: 600, fontSize: 14, boxShadow: '0 8px 28px rgba(0,0,0,0.25)', maxWidth: '90vw' }}>
          {toast}
        </div>
      )}

      {/* Listing form modal */}
      {showForm && (
        <div style={{ position: 'fixed', inset: 0, background: 'var(--bg-overlay)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
          onClick={e => { if (e.target === e.currentTarget) setShowForm(false); }}>
          <div className="glass-card" style={{ width: '100%', maxWidth: 640, maxHeight: '90vh', overflowY: 'auto', padding: '32px 28px' }}>
            <h2 style={{ fontSize: 20, fontWeight: 800, margin: '0 0 20px', color: 'var(--text-primary)' }}>
              {editProp ? 'Edit Listing' : 'New Listing'}
            </h2>
            {formError && <div style={{ background: 'rgba(232,76,61,.1)', border: '1px solid rgba(232,76,61,.3)', borderRadius: 12, padding: '10px 14px', marginBottom: 16, color: '#E84C3D', fontSize: 14 }}>{formError}</div>}
            
            {/* Feature 10: NIN Prompt inside form if missing */}
            {!user?.nin && (
              <div style={{ background: 'var(--glass-bg-subtle)', border: '1.5px solid var(--color-primary)', borderRadius: 12, padding: '14px 16px', marginBottom: 16 }}>
                <h4 style={{ margin: '0 0 4px', fontSize: 14, fontWeight: 700, color: 'var(--color-primary)' }}>🔒 Agent Identity Verification Required</h4>
                <p style={{ margin: '0 0 10px', fontSize: 12, color: 'var(--text-secondary)' }}>You must provide your 11-digit NIN before publishing listings on Verifind.</p>
                <input
                  value={form.agentNin}
                  onChange={e => setForm(f => ({ ...f, agentNin: e.target.value.replace(/\D/g, '') }))}
                  placeholder="Enter 11-digit NIN"
                  maxLength={11}
                  required
                />
              </div>
            )}

            <form onSubmit={handleFormSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <FormRow label="Title *"><input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} required /></FormRow>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <FormRow label="District *">
                  <select value={form.district} onChange={e => setForm(f => ({ ...f, district: e.target.value }))} required>
                    <option value="">Select district</option>
                    {ABUJA_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </FormRow>
                <FormRow label="Listing Source (Attribution)">
                  <input value={form.listedBy} onChange={e => setForm(f => ({ ...f, listedBy: e.target.value }))} placeholder={`e.g. Listed by ${user?.businessName || user?.username || 'Agent'}`} />
                </FormRow>
              </div>

              <FormRow label="Address"><input value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} placeholder="Street / estate name" /></FormRow>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <FormRow label="Latitude (optional)"><input type="number" step="any" value={form.lat} onChange={e => setForm(f => ({ ...f, lat: e.target.value }))} placeholder="e.g. 9.0765" /></FormRow>
                <FormRow label="Longitude (optional)"><input type="number" step="any" value={form.lng} onChange={e => setForm(f => ({ ...f, lng: e.target.value }))} placeholder="e.g. 7.3986" /></FormRow>
              </div>

              <FormRow label="Property Type *">
                <select value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value as PropertyType }))} required>
                  {(Object.keys(PROPERTY_TYPE_LABELS) as PropertyType[]).map(t => <option key={t} value={t}>{PROPERTY_TYPE_LABELS[t]}</option>)}
                </select>
              </FormRow>

              {/* Feature 5: Overview & About Property */}
              <FormRow label="Property Overview (Key Highlights)">
                <input value={form.overview} onChange={e => setForm(f => ({ ...f, overview: e.target.value }))} placeholder="e.g. Modern 2-bedroom apartment with 24/7 security & power in Maitama" />
              </FormRow>
              <FormRow label="About Property (Detailed Description)">
                <textarea value={form.aboutProperty || form.description} onChange={e => setForm(f => ({ ...f, aboutProperty: e.target.value, description: e.target.value }))} rows={3} placeholder="Provide full property details, amenities, nearby landmarks..." />
              </FormRow>

              <FormRow label="Base Rent (₦/yr) *">
                <input value={fmtMoney(form.baseRent)} onChange={e => onBaseRentChange(e.target.value)} placeholder="e.g. 500,000" required />
              </FormRow>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                {(['serviceCharge', 'cautionFee', 'agencyFee', 'legalFee'] as const).map(key => {
                  const labels = { serviceCharge: 'Service Charge', cautionFee: 'Caution Fee', agencyFee: 'Agency Fee', legalFee: 'Legal Fee' };
                  const base = Number(form.baseRent.replace(/,/g, ''));
                  const amt = base && percents[key] ? Math.round(base * Number(percents[key]) / 100) : 0;
                  return (
                    <FormRow key={key} label={labels[key]}>
                      <div style={{ position: 'relative' }}>
                        <input type="number" value={percents[key]} onChange={e => onPctChange(key, e.target.value)} placeholder="0" min="0" max="100" step="0.1" style={{ paddingRight: 28 }} />
                        <span style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: 13, pointerEvents: 'none' }}>%</span>
                      </div>
                      {amt > 0 && <div style={{ fontSize: 12, color: 'var(--color-primary)', marginTop: 3, fontWeight: 600 }}>= ₦{amt.toLocaleString()}</div>}
                    </FormRow>
                  );
                })}
              </div>

              <FormRow label="Video Walkthrough URL *">
                <input value={form.videoUrl} onChange={e => setForm(f => ({ ...f, videoUrl: e.target.value }))} placeholder="YouTube, Vimeo or direct URL" required />
              </FormRow>

              {/* Feature 4 & 7: Categorized Image Uploads & Validation */}
              <div style={{ background: 'var(--glass-bg-subtle)', borderRadius: 14, padding: 16 }}>
                <FormRow label="Categorized Property Views (Min 600x400px, Max 5MB)">
                  <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                    <select value={newImgCat} onChange={e => setNewImgCat(e.target.value as ImageCategory)} style={{ width: 140 }}>
                      {IMAGE_CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                    </select>
                    <label style={{ flex: 1, padding: '9px 14px', background: 'var(--color-primary)', color: '#fff', borderRadius: 10, cursor: 'pointer', textAlign: 'center', fontWeight: 600, fontSize: 13 }}>
                      📁 Select Image File
                      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFileUpload} style={{ display: 'none' }} />
                    </label>
                  </div>

                  <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                    <input value={newImgUrl} onChange={e => setNewImgUrl(e.target.value)} placeholder="Or paste image URL" style={{ flex: 1 }} />
                    <button type="button" onClick={addImageUrl} style={{ padding: '8px 14px', background: 'var(--glass-bg-subtle)', border: '1.5px solid var(--border-color)', borderRadius: 10, fontWeight: 700, cursor: 'pointer' }}>Add</button>
                  </div>

                  {imgValError && <div style={{ color: '#E84C3D', fontSize: 12, marginBottom: 8, fontWeight: 600 }}>⚠️ {imgValError}</div>}

                  {categorizedImageList.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                      {categorizedImageList.map((ci, idx) => (
                        <div key={idx} style={{ position: 'relative', width: 90, height: 70, borderRadius: 8, overflow: 'hidden', border: '1px solid var(--border-color)' }}>
                          <img src={ci.url} alt={ci.category} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          <span style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: 'rgba(0,0,0,0.7)', color: '#fff', fontSize: 9, textAlign: 'center', padding: '2px 0' }}>{ci.category}</span>
                          <button type="button" onClick={() => removeCategorizedImage(idx)} style={{ position: 'absolute', top: 2, right: 2, background: 'rgba(232,76,61,0.9)', color: '#fff', border: 'none', borderRadius: '50%', width: 18, height: 18, fontSize: 10, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
                        </div>
                      ))}
                    </div>
                  )}
                </FormRow>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                <FormRow label="Bedrooms"><input type="number" value={form.bedrooms} onChange={e => setForm(f => ({ ...f, bedrooms: e.target.value }))} /></FormRow>
                <FormRow label="Bathrooms"><input type="number" value={form.bathrooms} onChange={e => setForm(f => ({ ...f, bathrooms: e.target.value }))} /></FormRow>
                <FormRow label="Size (sqm)"><input type="number" value={form.sqm} onChange={e => setForm(f => ({ ...f, sqm: e.target.value }))} /></FormRow>
              </div>

              <div style={{ display: 'flex', gap: 20 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 14, fontWeight: 600, color: 'var(--text-secondary)' }}>
                  <input type="checkbox" checked={form.furnished} onChange={e => setForm(f => ({ ...f, furnished: e.target.checked }))} style={{ width: 'auto', accentColor: 'var(--color-primary)' }} />
                  Furnished
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 14, fontWeight: 600, color: 'var(--text-secondary)' }}>
                  <input type="checkbox" checked={form.parking} onChange={e => setForm(f => ({ ...f, parking: e.target.checked }))} style={{ width: 'auto', accentColor: 'var(--color-primary)' }} />
                  Parking
                </label>
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                <button type="button" onClick={() => setShowForm(false)} style={{ flex: 1, padding: '12px', background: 'var(--glass-bg-subtle)', border: '1.5px solid var(--border-color)', borderRadius: 12, cursor: 'pointer', fontWeight: 700, color: 'var(--text-primary)' }}>Cancel</button>
                <button type="submit" disabled={formLoading} style={{ flex: 1, padding: '12px', background: 'var(--color-primary)', color: '#fff', border: 'none', borderRadius: 12, cursor: 'pointer', fontWeight: 700, opacity: formLoading ? 0.7 : 1 }}>
                  {formLoading ? 'Saving…' : (editProp ? 'Save Changes' : 'Create Listing')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showNinModal && (
        <NinVerificationModal
          onClose={() => setShowNinModal(false)}
          onSuccess={() => {
            setShowNinModal(false);
            startListingForm();
          }}
        />
      )}
    </div>
  );
}

function FormRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 5 }}>{label}</label>
      {children}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, { bg: string; color: string }> = {
    available: { bg: '#dcfce7', color: '#166534' },
    under_offer: { bg: '#fef3c7', color: '#92400e' },
    rented: { bg: '#e0e7ff', color: '#3730a3' },
    pending: { bg: '#fef3c7', color: '#92400e' },
    accepted: { bg: '#dcfce7', color: '#166534' },
    rescheduled: { bg: '#e0e7ff', color: '#3730a3' },
    cancelled: { bg: '#fee2e2', color: '#991b1b' },
  };
  const s = styles[status] || { bg: 'var(--glass-bg-subtle)', color: 'var(--text-secondary)' };
  return (
    <span style={{ background: s.bg, color: s.color, borderRadius: 99, fontSize: 11, padding: '2px 9px', fontWeight: 700, textTransform: 'capitalize' }}>
      {status.replace('_', ' ')}
    </span>
  );
}
