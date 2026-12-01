'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import Image from 'next/image';
import { CheckCircle, XCircle, AlertTriangle, ExternalLink, Plus } from 'lucide-react';

export default function AdminVendorsPage() {
  const [vendors, setVendors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ name: '', sourceType: 'xml', url: '' });
  const [adding, setAdding] = useState(false);
  const [addMsg, setAddMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    fetchVendors();
  }, []);

  async function fetchVendors() {
    setLoading(true);
    const { data, error } = await supabase
      .from('vendors')
      .select('*')
      .order('id', { ascending: false });
    
    if (data) setVendors(data);
    setLoading(false);
  }

  async function updateVendorStatus(id: number, newStatus: string) {
    if (!confirm(`Satıcı statüsünü '${newStatus}' olarak değiştirmek istediğinize emin misiniz?`)) return;
    
    // Sunucudan güncellenir: RLS sonrası tarayıcıdaki anon istemci vendors.status yazamıyor.
    const res = await fetch('/api/admin/vendors', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status: newStatus }),
    });
    const json = await res.json().catch(() => ({}));

    if (res.ok) {
      setVendors(vendors.map(v => v.id === id ? { ...v, status: newStatus } : v));
    } else {
      alert('Hata oluştu: ' + (json.error || res.status));
    }
  }

  async function addVendor(e: React.FormEvent) {
    e.preventDefault();
    setAdding(true);
    setAddMsg(null);
    try {
      const res = await fetch('/api/admin/vendors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        setAddMsg({ ok: false, text: json.error || 'Mağaza eklenemedi.' });
      } else {
        setAddMsg({ ok: true, text: `${json.vendor.name} eklendi: ${json.productCount} ürün bulundu, gece 04:00 senkronunda işlenecek.` });
        setForm({ name: '', sourceType: form.sourceType, url: '' });
        fetchVendors();
      }
    } catch {
      setAddMsg({ ok: false, text: 'Bağlantı hatası.' });
    }
    setAdding(false);
  }

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-black text-slate-900 tracking-tight">Satıcı Yönetimi</h1>
        <button onClick={fetchVendors} className="text-sm font-bold bg-white border border-slate-200 px-4 py-2 rounded-lg hover:bg-slate-50 transition-colors">
          Yenile
        </button>
      </div>

      <form onSubmit={addVendor} className="bg-white rounded-[2rem] shadow-sm border border-slate-100 p-6 mb-8">
        <h2 className="font-black text-slate-900 mb-4">Mağaza ekle</h2>
        <div className="flex flex-wrap gap-3 items-end">
          <label className="flex flex-col gap-1 text-xs font-bold text-slate-500">
            Mağaza adı
            <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
              className="border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 font-medium w-56" placeholder="Örn. Civil" />
          </label>
          <label className="flex flex-col gap-1 text-xs font-bold text-slate-500">
            Kaynak
            <select value={form.sourceType} onChange={e => setForm({ ...form, sourceType: e.target.value })}
              className="border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 font-medium">
              <option value="xml">XML linki</option>
              <option value="shopify">Shopify mağazası</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-bold text-slate-500 flex-1 min-w-[260px]">
            {form.sourceType === 'shopify' ? 'Mağaza adresi' : 'XML linki'}
            <input required value={form.url} onChange={e => setForm({ ...form, url: e.target.value })}
              className="border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 font-medium"
              placeholder={form.sourceType === 'shopify' ? 'https://www.magaza.com' : 'https://www.magaza.com/feed.xml'} />
          </label>
          <button type="submit" disabled={adding}
            className="inline-flex items-center gap-1 text-sm font-bold bg-slate-900 text-white px-4 py-2 rounded-lg hover:bg-slate-700 disabled:opacity-50 transition-colors">
            <Plus className="w-4 h-4" /> {adding ? 'Kontrol ediliyor...' : 'Ekle'}
          </button>
        </div>
        {addMsg && (
          <p className={`mt-3 text-sm font-medium ${addMsg.ok ? 'text-emerald-600' : 'text-rose-600'}`}>{addMsg.text}</p>
        )}
      </form>

      <div className="bg-white rounded-[2rem] shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr className="text-slate-400 uppercase tracking-widest text-[10px]">
                <th className="py-5 px-6 font-black">ID</th>
                <th className="py-5 px-6 font-black">Mağaza Adı</th>
                <th className="py-5 px-6 font-black">Durum</th>
                <th className="py-5 px-6 font-black">Kaynak</th>
                <th className="py-5 px-6 font-black text-right">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading ? (
                <tr><td colSpan={5} className="py-10 text-center text-slate-500 font-medium">Yükleniyor...</td></tr>
              ) : vendors.length === 0 ? (
                <tr><td colSpan={5} className="py-10 text-center text-slate-500 font-medium">Hiç satıcı bulunamadı.</td></tr>
              ) : (
                vendors.map(vendor => (
                  <tr key={vendor.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-4 px-6 font-bold text-slate-400">#{vendor.id}</td>
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-3">
                        {vendor.logo ? (
                          <div className="relative w-8 h-8 rounded-full border border-slate-200 overflow-hidden">
                            <Image src={vendor.logo} alt="Logo" fill className="object-cover" />
                          </div>
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200"></div>
                        )}
                        <span className="font-bold text-slate-900">{vendor.name}</span>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      {vendor.status === 'pending' && <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-amber-600 bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-100"><AlertTriangle className="w-3 h-3" /> Bekliyor</span>}
                      {vendor.status === 'approved' && <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-100"><CheckCircle className="w-3 h-3" /> Onaylı</span>}
                      {vendor.status === 'suspended' && <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-rose-600 bg-rose-50 px-3 py-1.5 rounded-lg border border-rose-100"><XCircle className="w-3 h-3" /> Askıda</span>}
                    </td>
                    <td className="py-4 px-6">
                      {vendor.source_type === 'shopify' && vendor.store_url ? (
                        <a href={vendor.store_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs font-bold text-primary hover:underline">
                          Shopify <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : vendor.xml_feed_url ? (
                        <a href={vendor.xml_feed_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs font-bold text-primary hover:underline">
                          XML Linki <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-xs font-bold text-slate-400">Yok</span>
                      )}
                    </td>
                    <td className="py-4 px-6 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {vendor.status !== 'approved' && (
                          <button onClick={() => updateVendorStatus(vendor.id, 'approved')} className="text-[10px] font-black uppercase tracking-widest text-emerald-600 bg-emerald-50 hover:bg-emerald-100 px-3 py-2 rounded-lg transition-colors">Onayla</button>
                        )}
                        {vendor.status !== 'suspended' && (
                          <button onClick={() => updateVendorStatus(vendor.id, 'suspended')} className="text-[10px] font-black uppercase tracking-widest text-rose-600 bg-rose-50 hover:bg-rose-100 px-3 py-2 rounded-lg transition-colors">Askıya Al</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
