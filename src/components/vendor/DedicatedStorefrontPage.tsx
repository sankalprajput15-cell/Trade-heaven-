import React, { useState, useEffect } from 'react';
import { Product, Currency, DetailedVendorProfile, AuthUser } from '../../types';
import { MOCK_PRODUCTS, CURRENCY_RATES } from '../../data/mockData';
import { DETAILED_VENDOR_PROFILES, getDetailedVendorProfile } from '../../data/detailedVendorProfiles';
import { resolveUserStorefrontId, buildVendorProfileForUser } from '../../utils/storefrontUtils';
import { SafeImage } from '../common/SafeImage';
import { 
  ShieldCheck, Award, Building2, MapPin, Calendar, TrendingUp, 
  Package, Phone, Mail, Factory, MessageCircle, ExternalLink, 
  CheckCircle2, Globe2, Star, Crown, Search, Filter, ArrowLeft, 
  Send, Sparkles, Check
} from 'lucide-react';
import { formatLocalAmount } from '../../utils/entityCurrency';
import { getProductEffectiveRating } from '../marketplace/FeaturedProductsCarousel';

interface Props {
  companyId?: string;
  company?: DetailedVendorProfile;
  products?: Product[];
  selectedCurrency: Currency;
  onSelectProduct: (product: Product) => void;
  onOpenCreateRfq?: () => void;
  currentUser?: AuthUser | null;
  onNavigate?: (view: string, options?: any) => void;
}

export const DedicatedStorefrontPage: React.FC<Props> = ({
  companyId = 'comp-melissa-mpcommodity',
  company: initialCompany,
  products = MOCK_PRODUCTS,
  selectedCurrency,
  onSelectProduct,
  onOpenCreateRfq,
  currentUser = null,
  onNavigate
}) => {
  const [vendor, setVendor] = useState<DetailedVendorProfile>(() => {
    return initialCompany || DETAILED_VENDOR_PROFILES[companyId] || buildVendorProfileForUser(currentUser, companyId);
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [activeTab, setActiveTab] = useState<'PRODUCTS' | 'ABOUT' | 'CERTIFICATES' | 'CONTACT'>('PRODUCTS');
  const [inquirySent, setInquirySent] = useState(false);
  const [inquiryText, setInquiryText] = useState('');

  useEffect(() => {
    if (companyId) {
      const p = DETAILED_VENDOR_PROFILES[companyId] || getDetailedVendorProfile(companyId, initialCompany);
      if (p) setVendor(p);
    }
  }, [companyId, initialCompany]);

  const supplierProducts = products.filter(p => {
    const supId = String(p.supplierId || (p as any).supplier_id || '').toLowerCase();
    const vId = String(vendor.id || '').toLowerCase();
    const vName = String(vendor.companyName || '').toLowerCase();
    const pSupName = String(p.supplierName || (p as any).supplier_name || '').toLowerCase();
    return supId === vId || (vName && pSupName.includes(vName.slice(0, 8)));
  });

  const displayProducts = supplierProducts.length > 0 ? supplierProducts : products.slice(0, 12);
  const categories = Array.from(new Set(displayProducts.map(p => p.category || 'General')));

  const filteredProducts = displayProducts.filter(p => {
    const matchesSearch = !searchQuery || 
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.category && p.category.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesCat = selectedCategory === 'ALL' || p.category === selectedCategory;
    return matchesSearch && matchesCat;
  });

  const handleSendInquiry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inquiryText.trim()) return;
    setInquirySent(true);
    setTimeout(() => {
      setInquirySent(false);
      setInquiryText('');
    }, 4000);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-20">
      {/* Top Navigation Bar */}
      <div className="bg-slate-900 border-b border-slate-800 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <button
            onClick={() => onNavigate ? onNavigate('HOMEPAGE') : window.history.back()}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Trade Heaven</span>
          </button>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800/60 text-[11px] font-bold inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Verified Storefront</span>
            </span>
          </div>
        </div>
      </div>

      {/* Hero Banner Header */}
      <div className="relative bg-gradient-to-r from-slate-900 via-emerald-950/40 to-slate-900 border-b border-slate-800 py-12 px-4">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center gap-8">
          <div className="w-28 h-28 rounded-2xl bg-slate-800 border-2 border-emerald-500/50 overflow-hidden shadow-2xl shrink-0 flex items-center justify-center">
            {vendor.logoUrl ? (
              <SafeImage src={vendor.logoUrl} alt={vendor.companyName} className="w-full h-full object-cover" />
            ) : (
              <Building2 className="w-12 h-12 text-emerald-400" />
            )}
          </div>
          <div className="flex-1 text-center md:text-left">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 mb-2">
              <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight">{vendor.companyName}</h1>
              {vendor.isVerifiedKYC && (
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-xs font-bold border border-emerald-500/30 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Verified Exporter</span>
                </span>
              )}
              {vendor.tier === 'VIP' && (
                <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-xs font-bold border border-amber-500/30 inline-flex items-center gap-1">
                  <Crown className="w-3.5 h-3.5" />
                  <span>VIP Supplier</span>
                </span>
              )}
            </div>
            <p className="text-slate-300 text-sm max-w-2xl mb-4">{vendor.tagline || vendor.description || 'Verified international wholesale exporter and direct manufacturer.'}</p>
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-emerald-400" /> {vendor.country || 'Global'}</span>
              <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-emerald-400" /> Est. {vendor.establishedYear || '2016'}</span>
              <span className="inline-flex items-center gap-1"><Package className="w-3.5 h-3.5 text-emerald-400" /> {displayProducts.length} Wholesale Products</span>
            </div>
          </div>
          <div className="flex flex-col gap-2.5 shrink-0">
            <button
              onClick={() => onOpenCreateRfq ? onOpenCreateRfq() : setActiveTab('CONTACT')}
              className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg shadow-emerald-600/30 transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Send Direct Inquiry / RFQ</span>
            </button>
            <button
              onClick={() => setActiveTab('CONTACT')}
              className="px-6 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs transition flex items-center justify-center gap-2 cursor-pointer border border-slate-700"
            >
              <Phone className="w-3.5 h-3.5 text-emerald-400" />
              <span>Contact Supplier</span>
            </button>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="bg-slate-900 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 flex gap-6 overflow-x-auto">
          {(['PRODUCTS', 'ABOUT', 'CERTIFICATES', 'CONTACT'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`py-4 px-3 text-xs font-bold uppercase tracking-wider border-b-2 transition cursor-pointer whitespace-nowrap ${
                activeTab === tab
                  ? 'border-emerald-500 text-emerald-400'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab === 'PRODUCTS' ? `Product Catalog (${displayProducts.length})` : tab}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-7xl mx-auto px-4 py-8">
        {activeTab === 'PRODUCTS' && (
          <div className="space-y-6">
            {/* Search & Filters */}
            <div className="flex flex-col md:flex-row items-center justify-between gap-4 bg-slate-900 p-4 rounded-2xl border border-slate-800">
              <div className="relative w-full md:w-96">
                <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search products in this storefront..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-sm text-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto pb-2 md:pb-0">
                <button
                  onClick={() => setSelectedCategory('ALL')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                    selectedCategory === 'ALL'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  All Categories
                </button>
                {categories.map(cat => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                      selectedCategory === cat
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Product Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {filteredProducts.map(prod => {
                const img = prod.image || (prod.images && prod.images[0]) || '';
                const rating = getProductEffectiveRating(prod);
                const hasVerifiedReviews = rating > 0 && typeof prod.reviewCount === 'number' && prod.reviewCount > 0;
                return (
                  <div
                    key={prod.id}
                    onClick={() => onSelectProduct(prod)}
                    className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden hover:border-emerald-500/50 transition group cursor-pointer flex flex-col"
                  >
                    <div className="relative h-48 bg-slate-950 overflow-hidden">
                      <SafeImage
                        src={img}
                        alt={prod.title}
                        productId={prod.id}
                        productTitle={prod.title}
                        category={prod.category}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                      />
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-black/70 backdrop-blur-md text-[11px] font-bold text-emerald-400 border border-emerald-500/30">
                        {prod.category || 'Wholesale'}
                      </span>
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between">
                      <div>
                        <h3 className="text-sm font-bold text-white line-clamp-2 mb-2 group-hover:text-emerald-400 transition">{prod.title}</h3>
                        {hasVerifiedReviews ? (
                          <div className="flex items-center gap-1.5 text-xs text-amber-400 mb-3">
                            <Star className="w-3.5 h-3.5 fill-current" />
                            <span className="font-bold">{rating.toFixed(1)}</span>
                            <span className="text-slate-500">({prod.reviewCount})</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-xs text-emerald-400 mb-3">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span className="font-semibold">
                              {prod.moq ? `MOQ: ${prod.moq} ${prod.moqUnit || 'units'}` : 'Verified Exporter'}
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="flex items-center justify-between pt-3 border-t border-slate-800">
                        <div>
                          <div className="text-[10px] text-slate-400 uppercase">FOB Price</div>
                          <div className="text-sm font-black text-emerald-400">
                            {formatLocalAmount(prod.fobPriceUsd || (prod as any).pricePerUnit || 100, selectedCurrency)}
                          </div>
                        </div>
                        <button className="px-3 py-1.5 rounded-lg bg-emerald-600/20 text-emerald-300 group-hover:bg-emerald-600 group-hover:text-white text-xs font-bold transition">
                          View & RFQ
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'ABOUT' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 md:p-8 space-y-6">
            <h2 className="text-xl font-bold text-white">About {vendor.companyName}</h2>
            <p className="text-slate-300 leading-relaxed text-sm">{vendor.description || 'A verified global exporter specializing in top-grade commercial commodities and wholesale industrial products.'}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-800">
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400">Company Details</h3>
                <div className="space-y-2 text-sm text-slate-300">
                  <div className="flex justify-between py-1.5 border-b border-slate-800">
                    <span className="text-slate-400">Country / Region</span>
                    <span className="font-bold">{vendor.country || 'Global'}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-800">
                    <span className="text-slate-400">Established Year</span>
                    <span className="font-bold">{vendor.establishedYear || '2016'}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-800">
                    <span className="text-slate-400">Business Type</span>
                    <span className="font-bold">Manufacturer / Exporter</span>
                  </div>
                </div>
              </div>
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400">Trade Compliance</h3>
                <div className="space-y-2 text-sm text-slate-300">
                  <div className="flex justify-between py-1.5 border-b border-slate-800">
                    <span className="text-slate-400">KYC Status</span>
                    <span className="font-bold text-emerald-400">Verified & Inspected</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-800">
                    <span className="text-slate-400">Export License</span>
                    <span className="font-bold">Active & Valid</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-800">
                    <span className="text-slate-400">Trade Assurance</span>
                    <span className="font-bold text-emerald-400">Protected ($100k+)</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'CERTIFICATES' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 md:p-8 space-y-6">
            <h2 className="text-xl font-bold text-white">Verified Compliance & Quality Certificates</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                { title: 'ISO 9001:2015 Quality Management', issuer: 'SGS International', date: 'Valid thru 2028' },
                { title: 'SGS Pre-Shipment Inspection Certificate', issuer: 'SGS Inspection', date: 'Active' },
                { title: 'Export Trade License & Commercial Registration', issuer: 'Ministry of Trade', date: 'Verified' }
              ].map((cert, idx) => (
                <div key={idx} className="bg-slate-950 border border-slate-800 rounded-xl p-5 space-y-3">
                  <div className="w-10 h-10 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
                    <Award className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-bold text-white">{cert.title}</h3>
                  <div className="text-xs text-slate-400">Issuer: {cert.issuer}</div>
                  <div className="inline-block px-2.5 py-1 rounded bg-emerald-950 text-emerald-300 text-[11px] font-bold border border-emerald-800/60">
                    {cert.date}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'CONTACT' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 md:p-8 max-w-2xl mx-auto space-y-6">
            <h2 className="text-xl font-bold text-white">Contact {vendor.companyName}</h2>
            <p className="text-slate-300 text-sm">Send a direct message or RFQ inquiry. The supplier typically responds within 2 hours.</p>
            {inquirySent ? (
              <div className="p-4 rounded-xl bg-emerald-950 border border-emerald-800 text-emerald-300 text-center font-bold text-sm">
                Inquiry successfully sent to {vendor.companyName}! The supplier has received your message.
              </div>
            ) : (
              <form onSubmit={handleSendInquiry} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5 uppercase">Your Message / RFQ Requirements</label>
                  <textarea
                    rows={5}
                    value={inquiryText}
                    onChange={e => setInquiryText(e.target.value)}
                    placeholder="Specify required quantity, destination port, target price, and terms..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-sm text-slate-200 focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm transition shadow-lg shadow-emerald-600/30 cursor-pointer flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  <span>Send Direct Inquiry Now</span>
                </button>
              </form>
            )}
            <div className="pt-4 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 gap-2">
              <span className="inline-flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-emerald-400" /> {vendor.contactEmail || 'verified-exporter@tradeheaven.net'}</span>
              <span className="inline-flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-emerald-400" /> {vendor.contactPhone || '+1 (800) 555-TRADE'}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
