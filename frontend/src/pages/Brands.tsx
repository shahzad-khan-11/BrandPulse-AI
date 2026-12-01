import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { Plus, Trash2, Building, Edit2 } from 'lucide-react';

interface Brand {
  _id: string;
  name: string;
  keywords: string[];
  city?: string;
  state?: string;
  region?: string;
  country?: string;
  language?: string;
}

interface City {
  city: string;
  state: string;
  region: string;
  tier: number;
}

const LANGUAGES = ['Hindi', 'English', 'Tamil', 'Telugu', 'Kannada', 'Bengali', 'Marathi', 'Gujarati', 'Punjabi', 'Malayalam'];

const Brands: React.FC = () => {
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(true);

  // New Brand form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [keywordsInput, setKeywordsInput] = useState('');
  const [selectedCityName, setSelectedCityName] = useState('Delhi');
  const [selectedLanguage, setSelectedLanguage] = useState('Hindi');
  const [cities, setCities] = useState<City[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // Edit Brand form state
  const [showEditForm, setShowEditForm] = useState(false);
  const [editingBrand, setEditingBrand] = useState<Brand | null>(null);
  const [editName, setEditName] = useState('');
  const [editKeywordsInput, setEditKeywordsInput] = useState('');
  const [editCity, setEditCity] = useState('Delhi');
  const [editLanguage, setEditLanguage] = useState('Hindi');

  const fetchBrands = async () => {
    setLoading(true);
    try {
      const res = await api.get('/brands');
      if (res.data.success) {
        setBrands(res.data.data);
      }
    } catch (err) {
      console.error('Failed to load brands:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchCities = async () => {
    try {
      const res = await api.get('/mentions/cities');
      if (res.data.success) {
        setCities(res.data.data);
      }
    } catch (err) {
      console.error('Failed to load cities:', err);
    }
  };

  useEffect(() => {
    fetchBrands();
    fetchCities();
  }, []);

  useEffect(() => {
    if (showAddForm || showEditForm) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [showAddForm, showEditForm]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !keywordsInput) return;
    setSubmitting(true);

    const keywords = keywordsInput
      .split(',')
      .map((k) => k.trim())
      .filter((k) => k.length > 0);

    const matchedCity = cities.find(c => c.city === selectedCityName) || {
      city: 'Delhi',
      state: 'Delhi',
      region: 'North India',
    };

    try {
      const res = await api.post('/brands', {
        name,
        keywords,
        city: matchedCity.city,
        state: matchedCity.state,
        region: matchedCity.region,
        language: selectedLanguage,
      });
      if (res.data.success) {
        window.dispatchEvent(new CustomEvent('refetch-notifications'));
        setName('');
        setKeywordsInput('');
        setSelectedCityName('Delhi');
        setSelectedLanguage('Hindi');
        setShowAddForm(false);
        fetchBrands();
      }
    } catch (err) {
      console.error('Failed to create brand:', err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartEdit = (brand: Brand) => {
    setEditingBrand(brand);
    setEditName(brand.name);
    setEditKeywordsInput(brand.keywords.join(', '));
    setEditCity(brand.city || 'Delhi');
    setEditLanguage(brand.language || 'Hindi');
    setShowEditForm(true);
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBrand || !editName || !editKeywordsInput) return;
    setSubmitting(true);

    const keywords = editKeywordsInput
      .split(',')
      .map((k) => k.trim())
      .filter((k) => k.length > 0);

    const matchedCity = cities.find(c => c.city === editCity) || {
      city: 'Delhi',
      state: 'Delhi',
      region: 'North India',
    };

    try {
      const res = await api.put(`/brands/${editingBrand._id}`, {
        name: editName,
        keywords,
        city: matchedCity.city,
        state: matchedCity.state,
        region: matchedCity.region,
        language: editLanguage,
      });
      if (res.data.success) {
        window.dispatchEvent(new CustomEvent('refetch-notifications'));
        setShowEditForm(false);
        setEditingBrand(null);
        fetchBrands();
      }
    } catch (err) {
      console.error('Failed to update brand:', err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this brand and all associated mentions?')) return;
    try {
      const res = await api.delete(`/brands/${id}`);
      if (res.data.success) {
        window.dispatchEvent(new CustomEvent('refetch-notifications'));
        fetchBrands();
      }
    } catch (err) {
      console.error('Failed to delete brand:', err);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in text-[#171A2B]">
      
      {/* Title Header */}
      <div className="glass-panel p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h3 className="text-xl font-extrabold text-[#171A2B] tracking-tight">Brand Workspaces</h3>
          <p className="text-xs text-[#687087] mt-1">Configure monitored brand profiles, keywords, languages, and target cities</p>
        </div>
        <button
          onClick={() => setShowAddForm(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#6D4AFF] hover:bg-[#5835EB] text-white font-bold text-xs shadow-sm transition-all active:scale-[0.98] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Add Brand
        </button>
      </div>

      {loading ? (
        <div className="h-48 flex items-center justify-center">
          <div className="animate-spin h-8 w-8 border-4 border-[#6D4AFF] border-t-transparent rounded-full" />
        </div>
      ) : brands.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center glass-panel p-8">
          <div className="h-14 w-14 rounded-2xl bg-[#F1EDFF] border border-[#6D4AFF]/15 flex items-center justify-center mb-4">
            <Building className="h-7 w-7 text-[#6D4AFF]" />
          </div>
          <h4 className="font-bold text-sm text-[#171A2B]">No Workspace Active</h4>
          <p className="text-xs text-[#687087] mt-1 max-w-sm">
            Please register your company target brand keywords to start automated sentiment index aggregates calculations.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {brands.map((brand, idx) => (
            <div 
              key={brand._id}
              style={{ animationDelay: `${idx * 75}ms` }}
              className="glass-panel p-6 flex flex-col justify-between hover-lift transition-all duration-300 animate-scale-up group relative overflow-hidden hover:border-[#6D4AFF]/35"
            >
              <div>
                <h4 className="font-bold text-base text-[#171A2B]">{brand.name}</h4>
                {brand.city && (
                  <div className="text-[10px] text-[#6D4AFF] font-extrabold uppercase mt-1">
                    📍 {brand.city}, {brand.state} ({brand.region})
                  </div>
                )}
                <div className="mt-2 text-[10px] text-[#687087] font-bold uppercase tracking-wider">
                  Vernacular Language: <span className="text-[#4785F5] font-black">{brand.language || 'Hindi'}</span>
                </div>
                <div className="mt-4 space-y-2">
                  <span className="text-[10px] font-bold text-[#687087] uppercase tracking-widest block">Tracked Keywords</span>
                  <div className="flex flex-wrap gap-1.5">
                    {brand.keywords.map((kw, i) => (
                      <span 
                        key={i}
                        className="px-2.5 py-1 rounded-lg bg-[#F1EDFF] border border-[#6D4AFF]/15 text-[#6D4AFF] text-xxs font-bold"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-[#E8EAF2] flex justify-end gap-2">
                <button
                  onClick={() => handleStartEdit(brand)}
                  className="p-2 rounded-xl text-[#6D4AFF] hover:bg-[#F1EDFF] transition-colors cursor-pointer"
                  title="Edit Workspace"
                >
                  <Edit2 className="h-4.5 w-4.5" />
                </button>
                <button
                  onClick={() => handleDelete(brand._id)}
                  className="p-2 rounded-xl text-[#EF476F] hover:bg-[#FFF0F3] transition-colors cursor-pointer"
                  title="Delete Workspace"
                >
                  <Trash2 className="h-4.5 w-4.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Modal form */}
      {showAddForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-[#171A2B]/35 backdrop-blur-sm" onClick={() => setShowAddForm(false)} />
          <div className="relative w-full max-w-md bg-white border border-[#E8EAF2] rounded-2xl p-8 shadow-xl z-50 text-[#171A2B] animate-slide-up max-h-[90vh] overflow-y-auto overflow-x-hidden">
            
            <div className="text-center mb-6">
              <div className="h-10 w-10 rounded-2xl bg-[#F1EDFF] flex items-center justify-center mx-auto text-xl font-black border border-[#6D4AFF]/15">
                <Building className="h-5 w-5 text-[#6D4AFF]" />
              </div>
              <h3 className="text-xl font-black mt-3 text-[#171A2B]">Create Brand Workspace</h3>
              <p className="text-xxs uppercase tracking-wider text-[#687087] font-bold mt-1">Configure Target Brand keywords</p>
            </div>

            <form onSubmit={handleCreate} className="space-y-4 text-xs font-semibold">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#687087] mb-2">Brand Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#E8EAF2] focus:border-[#6D4AFF] focus:ring-2 focus:ring-[#6D4AFF]/15 text-[#171A2B] outline-none placeholder-[#687087] transition-colors"
                  placeholder="e.g. Acme Corp"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#687087] mb-2">Target Indian City</label>
                <select
                  value={selectedCityName}
                  onChange={(e) => setSelectedCityName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#E8EAF2] focus:border-[#6D4AFF] text-[#171A2B] outline-none cursor-pointer font-bold transition-colors"
                >
                  {cities.length === 0 ? (
                    <option value="Delhi">Delhi (Delhi - North India)</option>
                  ) : (
                    cities.map((c) => (
                      <option key={c.city} value={c.city}>
                        {c.city} ({c.state} - {c.region})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#687087] mb-2">Target Tracking Language</label>
                <select
                  value={selectedLanguage}
                  onChange={(e) => setSelectedLanguage(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#E8EAF2] focus:border-[#6D4AFF] text-[#171A2B] outline-none cursor-pointer font-bold transition-colors"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#687087] mb-2">Keywords (Comma separated)</label>
                <input
                  type="text"
                  value={keywordsInput}
                  onChange={(e) => setKeywordsInput(e.target.value)}
                  required
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#E8EAF2] focus:border-[#6D4AFF] focus:ring-2 focus:ring-[#6D4AFF]/15 text-[#171A2B] outline-none placeholder-[#687087] transition-colors"
                  placeholder="e.g. acme, acme corp, #acme"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#E8EAF2]">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#E8EAF2] bg-white text-[#171A2B] hover:bg-[#F8F9FC] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-xl bg-[#6D4AFF] hover:bg-[#5835EB] text-white font-bold tracking-wider uppercase transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Creating...' : 'Create Workspace'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal form */}
      {showEditForm && editingBrand && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-[#171A2B]/35 backdrop-blur-sm" onClick={() => { setShowEditForm(false); setEditingBrand(null); }} />
          <div className="relative w-full max-w-md bg-white border border-[#E8EAF2] rounded-2xl p-8 shadow-xl z-50 text-[#171A2B] animate-slide-up max-h-[90vh] overflow-y-auto overflow-x-hidden">
            
            <div className="text-center mb-6">
              <div className="h-10 w-10 rounded-2xl bg-[#F1EDFF] flex items-center justify-center mx-auto text-xl font-black border border-[#6D4AFF]/15">
                <Edit2 className="h-5 w-5 text-[#6D4AFF]" />
              </div>
              <h3 className="text-xl font-black mt-3 text-[#171A2B]">Edit Brand Workspace</h3>
              <p className="text-xxs uppercase tracking-wider text-[#687087] font-bold mt-1">Modify Target Brand configurations</p>
            </div>

            <form onSubmit={handleUpdate} className="space-y-4 text-xs font-semibold">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#687087] mb-2">Brand Name</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#E8EAF2] focus:border-[#6D4AFF] focus:ring-2 focus:ring-[#6D4AFF]/15 text-[#171A2B] outline-none placeholder-[#687087] transition-colors"
                  placeholder="e.g. Acme Corp"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#687087] mb-2">Target Indian City</label>
                <select
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#E8EAF2] focus:border-[#6D4AFF] text-[#171A2B] outline-none cursor-pointer font-bold transition-colors"
                >
                  {cities.length === 0 ? (
                    <option value="Delhi">Delhi (Delhi - North India)</option>
                  ) : (
                    cities.map((c) => (
                      <option key={c.city} value={c.city}>
                        {c.city} ({c.state} - {c.region})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#687087] mb-2">Target Tracking Language</label>
                <select
                  value={editLanguage}
                  onChange={(e) => setEditLanguage(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#E8EAF2] focus:border-[#6D4AFF] text-[#171A2B] outline-none cursor-pointer font-bold transition-colors"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#687087] mb-2">Keywords (Comma separated)</label>
                <input
                  type="text"
                  value={editKeywordsInput}
                  onChange={(e) => setEditKeywordsInput(e.target.value)}
                  required
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#E8EAF2] focus:border-[#6D4AFF] focus:ring-2 focus:ring-[#6D4AFF]/15 text-[#171A2B] outline-none placeholder-[#687087] transition-colors"
                  placeholder="e.g. acme, acme corp, #acme"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#E8EAF2]">
                <button
                  type="button"
                  onClick={() => { setShowEditForm(false); setEditingBrand(null); }}
                  className="px-4 py-2.5 rounded-xl border border-[#E8EAF2] bg-white text-[#171A2B] hover:bg-[#F8F9FC] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-xl bg-[#6D4AFF] hover:bg-[#5835EB] text-white font-bold tracking-wider uppercase transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default Brands;
