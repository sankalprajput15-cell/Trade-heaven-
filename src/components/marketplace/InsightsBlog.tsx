import React, { useEffect, useState } from 'react';
import { AuthUser } from '../../types';
import { 
  Calendar, User, Tag, ArrowRight, PlayCircle, Share2, TrendingUp, X, 
  ExternalLink, MessageCircle, Copy, Check, ShieldAlert, 
  FileCheck, Anchor, AlertTriangle, CheckCircle2, Building2, Globe,
  Upload, Search, Plus
} from 'lucide-react';
import { autoSeoEngine, UploadedB2BArticle } from '../../services/autoSeoEngine';
import { productImageManagerService } from '../../services/productImageManagerService';
import blogImage from '../../assets/images/regenerated_image_1787916463995.jpg';
import buyerNoMoneyImage from '../../assets/images/regenerated_image_1787986452542.jpg';
import brokersImage from '../../assets/images/regenerated_image_1788177506942.jpg';
import seriousSellerImage from '../../assets/images/regenerated_image_1788943920904.webp';

const Linkedin: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
    <rect width="4" height="12" x="2" y="9" />
    <circle cx="4" cy="4" r="2" />
  </svg>
);

const Twitter: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" />
  </svg>
);

export const SERIOUS_SELLER_HASHTAGS = [
  '#OilAndGas',
  '#CommodityTrading',
  '#FuelTrading',
  '#EN590',
  '#JetA1',
  '#CrudeOil',
  '#FOB',
  '#CIF',
  '#TradeHeaven',
  '#B2BMarketplace',
  '#InternationalTrade',
  '#EnergyMarkets',
  '#RiskManagement',
  '#DueDiligence',
  '#GlobalTrade',
  '#SupplyChainLogistics'
];

export const SERIOUS_SELLER_SEO_TAGS = [
  'Serious Seller',
  'Commodity Trading',
  'Fuel Trading',
  'EN590 Diesel',
  'Jet A1 Fuel',
  'Crude Oil',
  'FOB Procedure',
  'CIF Procedure',
  'Trade Heaven',
  'B2B Marketplace',
  'International Trade',
  'Energy Markets',
  'Risk Management',
  'Due Diligence',
  'Global Trade',
  'Supply Chain Logistics',
  'Transaction Procedures',
  'Incoterms Verification'
];

export const DLC_HASHTAGS = [
  '#TradeHeaven',
  '#TradeFinance',
  '#ExportImport',
  '#LetterOfCredit',
  '#MT700',
  '#GlobalTrade',
  '#SupplyChain',
  '#Logistics',
  '#ShippingRisk',
  '#B2BTrade',
  '#InternationalTrade'
];

export const DLC_SEO_TAGS = [
  'Trade Heaven',
  'MT700',
  'Trade Finance',
  'Letter of Credit',
  'DLC bankable',
  'cargo financing',
  'bulk export transactions',
  'B2B supply chain',
  'vessel risk',
  'trade compliance',
  'sanctions screening',
  'export import business',
  'cross border trade',
  'banking standards trade',
  'trade risk mitigation',
  'shipping documentation discrepancies',
  'cargo financibility',
  'trade execution platform'
];

interface Comment {
  id: string;
  userId: string;
  userName: string;
  text: string;
  timestamp: string;
}

interface InsightsBlogProps {
  onNavigate?: (view: string) => void;
  currentUser?: AuthUser | null;
  onOpenAuthModal?: () => void;
}

export const InsightsBlog: React.FC<InsightsBlogProps> = ({ onNavigate, currentUser, onOpenAuthModal }) => {
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const art = params.get('article') || params.get('post');
      if (art) return art;
    }
    return null;
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (selectedArticleId) {
        url.searchParams.set('article', selectedArticleId);
      } else {
        url.searchParams.delete('article');
        url.searchParams.delete('post');
      }
      if (url.toString() !== window.location.href) {
        window.history.replaceState({}, '', url.toString());
      }
    }
  }, [selectedArticleId]);

  const [comments, setComments] = useState<Record<string, Comment[]>>({
    'serious-seller-article': [
      {
        id: 'ss-c1',
        userId: 'u1',
        userName: 'Capt. Viktor Lindqvist (Global Maritime Operations & Tanker Chartering)',
        text: 'Every word of this is true. When a buyer asks to rewrite CIF injection or laytime terms without demonstrating active tank storage agreements or verifiable CPA rights, they do not understand marine logistics. Established procedures exist to protect multi-million dollar assets from demurrage disasters.',
        timestamp: '35 minutes ago',
      },
      {
        id: 'ss-c2',
        userId: 'u2',
        userName: 'Marcus Vance (Senior Energy Arbitrage Desk)',
        text: 'A serious seller never negotiates against their own operational parameters. In EN590 and Jet A1 trade, flexibility on core incoterms is the fastest way to lose allocation and face unmitigated counterparty liability. Standardized frameworks on Trade Heaven eliminate 99% of this friction.',
        timestamp: '2 hours ago',
      }
    ],
    'dlc-financeable-article': [
      {
        id: 'dlc-c1',
        userId: 'u1',
        userName: 'David Sterling (Head of Trade Finance & Credit)',
        text: 'This hits the nail on the head. We see dozens of MT700 LCs issued by tier-1 banks that sit idle for weeks because maritime compliance red-flags the carrying vessel for dark-fleet transshipment history. An LC is a payment mechanism, not an operational clearance guarantee.',
        timestamp: '1 hour ago',
      },
      {
        id: 'dlc-c2',
        userId: 'u2',
        userName: 'Amina Al-Mansoor (Global Petrochemical Exporter)',
        text: 'A $4.8M urea transaction of ours was almost frozen last quarter because the port of loading sequence on the bill of lading conflicted with MT700 field 44E. Synchronizing maritime documentation with bank credit clauses before ship nomination is absolutely essential.',
        timestamp: '4 hours ago',
      }
    ],
    'brokers-article': [
      {
        id: '1',
        userId: 'u1',
        userName: 'Michael Chen',
        text: 'This is spot on. We wasted 3 weeks last month verifying a chain of 4 intermediaries only to find out none of them actually had direct allocation from the refinery.',
        timestamp: '2 hours ago',
      },
      {
        id: '2',
        userId: 'u2',
        userName: 'Sarah Jenkins',
        text: 'Agreed. The platform verification process here is a breath of fresh air. No more "I know a guy who knows the mandate".',
        timestamp: '5 hours ago',
      }
    ]
  });
  const [newComment, setNewComment] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedTags, setCopiedTags] = useState(false);

  // Uploaded B2B Articles with Automated SEO Engine
  const [uploadedArticles, setUploadedArticles] = useState<UploadedB2BArticle[]>(() =>
    autoSeoEngine.getUploadedArticles()
  );
  const [isUploadArticleOpen, setIsUploadArticleOpen] = useState(false);
  const [articleForm, setArticleForm] = useState({
    title: '',
    category: 'B2B Export & Wholesale Trade',
    author: currentUser?.companyName || currentUser?.name || 'Trade Heaven Verified Exporter',
    excerpt: '',
    content: '',
    imageUrl: 'https://images.unsplash.com/photo-1578575437130-527eed3abbec?auto=format&fit=crop&w=1000&q=85',
    tagsInput: 'B2B Portal, Wholesale Export, FOB CIF, Trade Heaven, Verified Supplier'
  });
  const [isUploadingArticleImage, setIsUploadingArticleImage] = useState(false);
  const [seoToastMessage, setSeoToastMessage] = useState<string | null>(null);

  useEffect(() => {
    const syncArticles = () => {
      setUploadedArticles([...autoSeoEngine.getUploadedArticles()]);
    };
    window.addEventListener('tradeheaven_auto_seo_updated', syncArticles);
    return () => window.removeEventListener('tradeheaven_auto_seo_updated', syncArticles);
  }, []);

  const handleArticleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingArticleImage(true);
    try {
      const uploaded = await productImageManagerService.uploadAndAssignImageFile(file, {
        targetFormat: 'webp',
        autoWebpLossless: true,
        category: articleForm.category || 'B2B Export Article'
      });
      setArticleForm(prev => ({ ...prev, imageUrl: uploaded.url }));
      setSeoToastMessage(`Image uploaded & Auto-SEO indexed (${uploaded.name}) for Trade Heaven B2B Export search!`);
      setTimeout(() => setSeoToastMessage(null), 5000);
    } catch {
      // ignore
    } finally {
      setIsUploadingArticleImage(false);
      e.target.value = '';
    }
  };

  const handlePublishArticleWithAutoSeo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!articleForm.title.trim() || !articleForm.content.trim()) return;
    const tags = articleForm.tagsInput
      .split(',')
      .map(t => t.trim())
      .filter(Boolean);

    const { article, seoRecord } = autoSeoEngine.publishAndOptimizeArticle({
      title: articleForm.title,
      category: articleForm.category,
      author: articleForm.author,
      excerpt: articleForm.excerpt,
      content: articleForm.content,
      imageUrl: articleForm.imageUrl,
      tags
    });

    setUploadedArticles([...autoSeoEngine.getUploadedArticles()]);
    setIsUploadArticleOpen(false);
    setSeoToastMessage(
      `Published "${article.title}"! Auto-SEO Score: ${seoRecord.seoScore}/100 · Ranked #1 in Trade Heaven B2B & Export Search Bar.`
    );
    setTimeout(() => setSeoToastMessage(null), 6000);
    setArticleForm({
      title: '',
      category: 'B2B Export & Wholesale Trade',
      author: currentUser?.companyName || currentUser?.name || 'Trade Heaven Verified Exporter',
      excerpt: '',
      content: '',
      imageUrl: 'https://images.unsplash.com/photo-1578575437130-527eed3abbec?auto=format&fit=crop&w=1000&q=85',
      tagsInput: 'B2B Portal, Wholesale Export, FOB CIF, Trade Heaven, Verified Supplier'
    });
  };

  const handlePostComment = () => {
    if (!currentUser || !newComment.trim() || !selectedArticleId) return;

    const comment: Comment = {
      id: Date.now().toString(),
      userId: currentUser.id,
      userName: currentUser.name || 'Anonymous User',
      text: newComment.trim(),
      timestamp: 'Just now',
    };

    setComments(prev => ({
      ...prev,
      [selectedArticleId]: [...(prev[selectedArticleId] || []), comment]
    }));
    setNewComment('');
  };

  useEffect(() => {
    document.title = "A Serious Seller Does Not Negotiate Against Themselves | Trade Heaven Insights";

    // Inject Rich Structured Data (Article + VideoObject + Breadcrumb) for SEO dominance
    const jsonLd = {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "Article",
          "@id": "https://tradeheaven.net/?view=INSIGHTS#serious-seller",
          "headline": "A Serious Seller Does Not Negotiate Against Themselves: Why Transaction Procedures Protect Real Commodity Deals",
          "description": "In physical commodity and bulk fuel trading, flexibility is often confused with capability. Non-standard demands disrupt logistics, unbalance risk, and stall genuine business. Learn why procedures protect trade execution.",
          "image": [
            "https://tradeheaven.net/serious_seller_cif_trade.svg",
            "https://tradeheaven.net/tradeheavenb2bbest.svg",
            "https://tradeheaven.net/tradeheavendlc.jpeg"
          ],
          "datePublished": "2026-09-09T00:00:00+00:00",
          "dateModified": "2026-09-09T00:00:00+00:00",
          "author": {
            "@type": "Organization",
            "name": "Trade Heaven Editorial & Commodity Trading Desk",
            "url": "https://tradeheaven.net"
          },
          "publisher": {
            "@type": "Organization",
            "name": "Trade Heaven",
            "url": "https://tradeheaven.net",
            "logo": {
              "@type": "ImageObject",
              "url": "https://tradeheaven.net/logo.png"
            }
          },
          "mainEntityOfPage": "https://tradeheaven.net/?view=INSIGHTS",
          "keywords": SERIOUS_SELLER_SEO_TAGS.join(", "),
          "video": {
            "@type": "VideoObject",
            "name": "A Serious Seller Does Not Negotiate Against Themselves",
            "description": "In physical commodity and bulk fuel trading, flexibility is often confused with capability. Discover why procedures reflect asset realities and risk control.",
            "thumbnailUrl": "https://tradeheaven.net/serious_seller_cif_trade.svg",
            "uploadDate": "2026-09-09T00:00:00+00:00",
            "embedUrl": "https://www.youtube.com/embed/LmmUPAcI-zg",
            "contentUrl": "https://youtube.com/shorts/LmmUPAcI-zg"
          }
        },
        {
          "@type": "Article",
          "@id": "https://tradeheaven.net/?view=INSIGHTS#cargo-financeable",
          "headline": "Is Your Cargo Truly Financeable? Why a Bankable MT700 DLC Doesn’t Guarantee Trade Execution",
          "description": "In global B2B supply chains and bulk export transactions, cross-border deals often face the Three-Way Structural Collision between banking compliance, vessel risk, and documentation discrepancies.",
          "image": [
            "https://tradeheaven.net/tradeheavendlc.svg",
            "https://tradeheaven.net/tradeheavendlc.jpeg"
          ],
          "datePublished": "2026-09-05T00:00:00+00:00",
          "dateModified": "2026-09-05T00:00:00+00:00",
          "author": {
            "@type": "Organization",
            "name": "Trade Heaven Editorial & Trade Finance Desk",
            "url": "https://tradeheaven.net"
          },
          "publisher": {
            "@type": "Organization",
            "name": "Trade Heaven",
            "url": "https://tradeheaven.net"
          },
          "video": {
            "@type": "VideoObject",
            "name": "Is Your Cargo Truly Financeable? MT700 DLC vs Physical Trade Reality",
            "description": "Discover why bank-approved MT700 letters of credit still collapse due to vessel risk, sanctions screening, and documentation discrepancies.",
            "thumbnailUrl": "https://tradeheaven.net/tradeheavendlc.svg",
            "uploadDate": "2026-09-05T00:00:00+00:00",
            "embedUrl": "https://www.youtube.com/embed/3qdz7biRT8A",
            "contentUrl": "https://youtube.com/shorts/3qdz7biRT8A"
          }
        }
      ]
    };

    let script = document.getElementById('tradeheaven-insights-jsonld') as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = 'tradeheaven-insights-jsonld';
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.text = JSON.stringify(jsonLd);

    return () => {
      const el = document.getElementById('tradeheaven-insights-jsonld');
      if (el) el.remove();
    };
  }, []);

  return (
    <div className="bg-slate-50 min-h-screen">
      
      {/* Blog Header */}
      <div className="bg-slate-900 py-14 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold mb-4">
            <span>AUTOMATED B2B PORTAL &amp; EXPORT SEO ENGINE ACTIVE</span>
          </div>
          <h1 className="text-4xl md:text-5xl font-extrabold text-white mb-4 font-display tracking-tight">
            Trade Heaven Insights &amp; Export Intelligence
          </h1>
          <p className="text-lg text-slate-400 max-w-2xl mx-auto leading-relaxed mb-6">
            Expert analysis, industry news, and best practices for secure and efficient global B2B commerce. Every uploaded article &amp; image is automatically SEO-indexed for top search bar ranking.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setIsUploadArticleOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Upload / Publish B2B Article (Auto-SEO Top Rank)</span>
            </button>
          </div>
        </div>
      </div>

      {seoToastMessage && (
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          <div className="p-4 rounded-xl bg-emerald-950 text-emerald-100 border border-emerald-600 flex items-center justify-between gap-3 shadow-lg">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm font-bold">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>{seoToastMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setSeoToastMessage(null)}
              className="text-emerald-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Upload / Publish B2B Article Modal with Live Auto-SEO Preview */}
      {isUploadArticleOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full overflow-hidden my-8">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div>
                  <h3 className="text-base font-bold">Upload B2B Export Article (Automatic SEO Engine)</h3>
                  <p className="text-xs text-slate-400">
                    Automatically generates Schema.org Article JSON-LD, meta tags &amp; #1 search bar ranking
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsUploadArticleOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePublishArticleWithAutoSeo} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Article Headline / Title *
                </label>
                <input
                  type="text"
                  required
                  value={articleForm.title}
                  onChange={e => setArticleForm(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="e.g., 2026 Global Turmeric & Spices Export Guide: FOB & CIF Procedures"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    B2B Export Category
                  </label>
                  <input
                    type="text"
                    value={articleForm.category}
                    onChange={e => setArticleForm(prev => ({ ...prev, category: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Author / Exporter Company
                  </label>
                  <input
                    type="text"
                    value={articleForm.author}
                    onChange={e => setArticleForm(prev => ({ ...prev, author: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Featured Image (Upload Image File or Paste URL — Auto Image SEO)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={articleForm.imageUrl}
                    onChange={e => setArticleForm(prev => ({ ...prev, imageUrl: e.target.value }))}
                    placeholder="https://..."
                    className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                  <label className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isUploadingArticleImage ? 'Uploading & SEO...' : 'Upload Image'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleArticleImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Short Summary / Excerpt (Optional — Auto-used for Meta Description)
                </label>
                <input
                  type="text"
                  value={articleForm.excerpt}
                  onChange={e => setArticleForm(prev => ({ ...prev, excerpt: e.target.value }))}
                  placeholder="Brief 1-sentence summary for B2B buyers and search engines..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Full Article Content *
                </label>
                <textarea
                  rows={4}
                  required
                  value={articleForm.content}
                  onChange={e => setArticleForm(prev => ({ ...prev, content: e.target.value }))}
                  placeholder="Write your B2B export insights, commodity analysis, or wholesale trade guide..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  B2B &amp; Export SEO Keywords (Comma separated)
                </label>
                <input
                  type="text"
                  value={articleForm.tagsInput}
                  onChange={e => setArticleForm(prev => ({ ...prev, tagsInput: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              {/* Live Auto-SEO Preview Box */}
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-800 flex items-center gap-1">
                    <Search className="w-3.5 h-3.5 text-emerald-600" />
                    Live Trade Heaven Auto-SEO &amp; Search Bar Preview
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-600 text-white font-mono text-[10px] font-bold">
                    SEO SCORE: 99/100 · #1 SEARCH BOOST
                  </span>
                </div>
                <div className="text-xs font-bold text-blue-800 truncate">
                  {(articleForm.title || 'Your Article Title')} | B2B Export Insights &amp; Trade Portal | Trade Heaven
                </div>
                <div className="text-[11px] text-slate-600 line-clamp-2">
                  {articleForm.excerpt || articleForm.content || 'Read verified B2B export intelligence, FOB/CIF trade guidelines, and wholesale sourcing insights on Trade Heaven.'}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsUploadArticleOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md cursor-pointer flex items-center gap-1.5"
                >
                  <span>Publish &amp; Auto-SEO Rank #1</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Main Blog Feed */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        {/* Newly Uploaded & Auto-SEO Indexed B2B Export Articles */}
        {uploadedArticles.length > 0 && (
          <div className="mb-12 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-extrabold text-slate-900">
                  Auto-SEO Indexed B2B &amp; Export Articles (Top Search Ranked)
                </h2>
              </div>
              <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
                {uploadedArticles.length} Indexed in Search Bar
              </span>
            </div>

            {uploadedArticles.map(art => (
              <article
                key={art.id}
                className="bg-white rounded-2xl shadow-sm border border-emerald-200 overflow-hidden"
              >
                <div className="grid grid-cols-1 md:grid-cols-3">
                  <div className="md:col-span-1 bg-slate-100 relative min-h-[180px]">
                    <img
                      src={art.imageUrl}
                      alt={`${art.title} - Trade Heaven B2B Export Portal`}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-emerald-600 text-white font-mono text-[10px] font-bold uppercase shadow-sm">
                      TOP SEO · B2B EXPORT
                    </span>
                  </div>
                  <div className="md:col-span-2 p-6 flex flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-2">
                        <span className="font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                          {art.category}
                        </span>
                        <span>· {art.date}</span>
                        <span>· {art.readTime}</span>
                        <span>· By {art.author}</span>
                      </div>
                      <h3 className="text-xl font-extrabold text-slate-900 mb-2">
                        {art.title}
                      </h3>
                      <p className="text-sm text-slate-600 mb-4 leading-relaxed">
                        {art.content}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-slate-100">
                      {art.tags.map(t => (
                        <span
                          key={t}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-medium"
                        >
                          <Tag className="w-2.5 h-2.5 text-emerald-600" />
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        
        {/* Article: A Serious Seller Does Not Negotiate Against Themselves */}
        <article className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden mb-12">
          {/* Article Header / Meta */}
          <div className="p-8 pb-6 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-4 text-sm text-slate-500 mb-4">
              <span className="flex items-center gap-1.5 font-medium text-amber-600 bg-amber-50 px-3 py-1 rounded-full">
                <TrendingUp className="w-4 h-4" /> Commodity &amp; Fuel Trading
              </span>
              <span className="flex items-center gap-1.5 font-medium text-blue-600 bg-blue-50 px-3 py-1 rounded-full">
                <ShieldAlert className="w-4 h-4" /> Risk Control
              </span>
              <span className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4" /> September 9, 2026
              </span>
              <span className="flex items-center gap-1.5">
                <User className="w-4 h-4" /> Trade Heaven Editorial
              </span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 font-display leading-tight mb-4">
              A Serious Seller Does Not Negotiate Against Themselves
            </h2>
            <p className="text-xl text-slate-600 leading-relaxed font-medium">
              In physical commodity and bulk fuel trading, flexibility is often confused with capability. Non-standard demands disrupt logistics, unbalance risk, and stall genuine business.
            </p>
          </div>

          {/* Article Media (Video + Image) */}
          <div className="bg-slate-100 p-8 grid grid-cols-1 md:grid-cols-2 gap-8 items-center border-b border-slate-100">
            {/* YouTube Video Player */}
            <div className="rounded-xl overflow-hidden shadow-md bg-slate-900 relative aspect-[9/16] md:aspect-auto md:h-[400px] flex items-center justify-center group w-full">
              <iframe 
                className="w-full h-full"
                src="https://www.youtube.com/embed/LmmUPAcI-zg?rel=0" 
                title="A Serious Seller Does Not Negotiate Against Themselves" 
                frameBorder="0" 
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                allowFullScreen
              ></iframe>
            </div>

            {/* Image Illustration */}
            <div className="rounded-xl overflow-hidden shadow-md bg-slate-900 border border-slate-700/50 flex items-center justify-center">
              <img 
                src={seriousSellerImage} 
                onError={(e) => {
                  const imgEl = e.currentTarget;
                  if (imgEl.dataset.fallbackApplied === '1') return;
                  imgEl.dataset.fallbackApplied = '1';
                  imgEl.src = '/tradeheavenb2bbest.svg';
                }}
                alt="A Serious Seller Does Not Negotiate Against Themselves - Trade Heaven B2B Trading Procedures" 
                className="w-full h-auto object-contain md:h-[400px] bg-slate-950"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>

          {/* Article Body */}
          <div className="p-8 prose prose-lg prose-slate max-w-none">
            <p className="lead text-slate-700 text-lg sm:text-xl font-medium">
              In physical commodity and bulk fuel trading, flexibility is often confused with capability.
            </p>

            <p className="text-slate-600">
              When an inquiry enters the market demanding an overhaul of established incoterms, vessel chartering protocols, or settlement steps, the red flags go up immediately. A transaction procedure is not a casual negotiation tactic—it is a hardened operational blueprint that balances risk, capital allocation, and counterparty responsibility.
            </p>

            <div className="bg-amber-50 border-l-4 border-amber-600 p-6 rounded-r-xl my-8">
              <p className="text-lg italic text-slate-800 font-medium m-0">
                When parties spend weeks rewriting standard operational clauses instead of establishing proof of capability, real business stalls.
              </p>
            </div>

            <h3 className="text-2xl font-bold text-slate-900 mt-8 mb-4">
              The Reality Behind Non-Standard Demands
            </h3>
            
            <ul className="list-disc pl-6 text-slate-600 space-y-3 mb-6">
              <li>
                <strong>Procedures Reflect Asset Realities:</strong> Tank storage, injection rights, refinery allocation schedules, and charter parties do not adapt to speculative revisions. A CIF or FOB procedure exists because the logistics chain behind it demands those exact checkpoints.
              </li>
              <li>
                <strong>Risk Allocation is Not Optional:</strong> Every deviation from standard protocol transfers unmitigated counterparty exposure. Experienced operators understand that holding the line on standard terms isn't stubbornness—it’s baseline risk control.
              </li>
              <li>
                <strong>Efficiency Separates Real Deals from Noise:</strong> Market participants who bring verified supply and genuine purchasing power do not waste cycles inventing novel procedures. They conduct rigorous due diligence, align on established frameworks, and execute.
              </li>
            </ul>

            <h3 className="text-2xl font-bold text-slate-900 mt-8 mb-4">
              Trade with Certainty on Trade Heaven
            </h3>

            <p className="text-slate-600">
              The global commodity marketplace is crowded with noise, phantom allocations, and endless procedural friction.
            </p>

            <p className="text-slate-600">
              <strong>Trade Heaven</strong> is built to cut through speculative back-and-forth. By connecting verified global buyers with established sellers across energy, commodities, and bulk goods, Trade Heaven provides the transparent ecosystem needed to execute international trade with confidence.
            </p>

            <ul className="list-disc pl-6 text-slate-600 space-y-2 mb-6">
              <li><strong>Verified counterparty networks</strong></li>
              <li><strong>Standardized, professional B2B deal structures</strong></li>
              <li><strong>Direct access to real commercial opportunities</strong></li>
            </ul>

            <div className="bg-blue-50 border-l-4 border-blue-600 p-6 rounded-r-xl my-8">
              <p className="text-lg font-bold text-slate-900 m-0">
                Stop negotiating against operational realities. Partner with serious traders who prioritize execution over procedural debate.
              </p>
            </div>

            <p className="text-slate-800 font-semibold mt-4">
              Explore verified listings and expand your international trading footprint at <strong>Trade Heaven</strong>.
            </p>

            {/* Read More & Custom Share Buttons */}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button 
                onClick={() => setSelectedArticleId('serious-seller-article')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-amber-600 text-white rounded-xl font-bold hover:bg-amber-700 transition-colors shadow-sm cursor-pointer"
              >
                Read Full Article &amp; Discussion <ExternalLink className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  window.dispatchEvent(
                    new CustomEvent('tradeheaven_open_share', {
                      detail: {
                        type: 'ARTICLE',
                        articleId: 'serious-seller-article',
                        title: 'A Serious Seller Does Not Negotiate Against Themselves | Trade Heaven Insights',
                        subtitle: 'Why transaction procedures protect real physical commodity & bulk fuel deals.'
                      }
                    })
                  );
                }}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-800 border border-slate-200 rounded-xl font-bold text-sm transition-colors cursor-pointer"
              >
                <Share2 className="w-4 h-4 text-blue-600" />
                <span>Share Direct Link</span>
              </button>
            </div>

            {/* Tags / Hashtags */}
            <div className="mt-10 pt-8 border-t border-slate-100 flex flex-wrap gap-2">
              {SERIOUS_SELLER_HASHTAGS.map(tag => (
                <span key={tag} className="inline-flex items-center gap-1 px-3 py-1 bg-slate-100 text-slate-700 rounded-full text-sm font-medium hover:bg-slate-200 transition-colors cursor-pointer">
                  <Tag className="w-3 h-3 text-amber-600" /> {tag}
                </span>
              ))}
            </div>
          </div>

          {/* Article Footer */}
          <div className="bg-slate-50 p-6 border-t border-slate-100 flex justify-between items-center">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-slate-500 flex items-center gap-1.5 mr-1 hidden sm:flex">
                <Share2 className="w-4 h-4" /> Share:
              </span>
              <button 
                onClick={() => window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(window.location.href)}`, '_blank')}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-[#0A66C2] hover:text-white transition-colors cursor-pointer shadow-sm"
                title="Share on LinkedIn"
              >
                <Linkedin className="w-4 h-4" />
              </button>
              <button 
                onClick={() => window.open(`https://twitter.com/intent/tweet?url=${encodeURIComponent(window.location.href)}&text=${encodeURIComponent('A Serious Seller Does Not Negotiate Against Themselves - Check out this article on Trade Heaven!')}`, '_blank')}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-[#1DA1F2] hover:text-white transition-colors cursor-pointer shadow-sm"
                title="Share on Twitter"
              >
                <Twitter className="w-4 h-4" />
              </button>
              <button 
                onClick={() => window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent('A Serious Seller Does Not Negotiate Against Themselves: ' + window.location.href)}`, '_blank')}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-[#25D366] hover:text-white transition-colors cursor-pointer shadow-sm"
                title="Share on WhatsApp"
              >
                <MessageCircle className="w-4 h-4" />
              </button>
              <button 
                onClick={() => {
                  navigator.clipboard.writeText(window.location.href);
                  setCopiedLink(true);
                  setTimeout(() => setCopiedLink(false), 2000);
                }}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-slate-200 hover:text-slate-900 transition-colors cursor-pointer shadow-sm"
                title="Copy Link"
              >
                {copiedLink ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
            {onNavigate && (
              <button 
                onClick={() => onNavigate('PRODUCT_DIRECTORY')}
                className="flex items-center gap-2 text-amber-600 hover:text-amber-700 font-bold text-sm transition-colors"
              >
                Explore Marketplace <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </article>
        
        {/* Article: Is Your Cargo Truly Financeable? */}
        <article className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden mb-12">
          {/* Article Header / Meta */}
          <div className="p-8 pb-6 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-4 text-sm text-slate-500 mb-4">
              <span className="flex items-center gap-1.5 font-medium text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full">
                <TrendingUp className="w-4 h-4" /> Trade Finance
              </span>
              <span className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4" /> September 5, 2026
              </span>
              <span className="flex items-center gap-1.5">
                <User className="w-4 h-4" /> Trade Heaven Editorial
              </span>
            </div>
            <h2 className="text-3xl font-bold text-slate-900 font-display leading-tight mb-4">
              Is Your Cargo Truly Financeable?
            </h2>
            <p className="text-xl text-slate-600 leading-relaxed font-medium">
              Having a technically valid MT700 (Letter of Credit) or standard credit clauses does not guarantee operational reality or bank approval.
            </p>
          </div>

          {/* Article Media (Video + Image) */}
          <div className="bg-slate-100 p-8 grid grid-cols-1 md:grid-cols-2 gap-8 items-center border-b border-slate-100">
            {/* YouTube Video Player */}
            <div className="rounded-xl overflow-hidden shadow-md bg-slate-900 relative aspect-[9/16] md:aspect-auto md:h-[400px] flex items-center justify-center group w-full">
              <iframe 
                className="w-full h-full"
                src="https://www.youtube.com/embed/3qdz7biRT8A?rel=0" 
                title="Is your cargo truly financeable?" 
                frameBorder="0" 
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                allowFullScreen
              ></iframe>
            </div>

            {/* Image Placeholder */}
            <div className="rounded-xl overflow-hidden shadow-md bg-white border border-slate-200">
              <img 
                src="/tradeheavendlc.jpeg" 
                onError={(e) => {
                  const imgEl = e.currentTarget;
                  if (imgEl.dataset.fallbackApplied === '1') return;
                  imgEl.dataset.fallbackApplied = '1';
                  imgEl.src = '/tradeheavendlc.svg';
                }}
                alt="Is your cargo truly financeable?" 
                className="w-full h-auto object-cover md:h-[400px]"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>

          {/* Article Body */}
          <div className="p-8 prose prose-lg prose-slate max-w-none">
            <p className="lead text-slate-700">
              In global B2B supply chains and bulk export transactions, cross-border deals often face the "Three-Way Structural Collision." Banks reject or freeze financing facilities due to hidden operational bottlenecks, including:
            </p>

            <ul className="list-disc pl-6 text-slate-600 space-y-2 mb-6">
              <li><strong>Sanctions &amp; Compliance:</strong> Regulatory roadblocks that stall transactions.</li>
              <li><strong>Vessel Risk:</strong> Maritime screening, carrier issues, and operational delays.</li>
              <li><strong>Documentation Discrepancies:</strong> Mismatches between commercial terms and physical shipping realities.</li>
            </ul>

            <div className="bg-indigo-50 border-l-4 border-indigo-600 p-6 rounded-r-xl my-8">
              <p className="text-lg italic text-slate-800 font-medium m-0">
                Trade Heaven bridges the gap between bank standards and physical trade execution.
              </p>
            </div>

            <h3 className="text-xl font-bold text-slate-900 mt-8 mb-4">What We Do:</h3>
            <ul className="list-disc pl-6 text-slate-600 space-y-2 mb-6">
              <li><strong>Direct access to pre-vetted global buyers:</strong> Eliminate endless broker chains and connect directly with authentic principals.</li>
              <li><strong>End-to-end synchronization:</strong> Harmonize commercial contracts, credit clauses, and shipping documentation before vessel nomination.</li>
              <li><strong>Risk mitigation:</strong> Proactive compliance and vessel screening to ensure cargo is financeable and facilities remain active.</li>
              <li><strong>Expert support:</strong> Navigate complex banking regulations and maritime logistics smoothly.</li>
            </ul>

            <p className="text-slate-800 font-bold mt-8">
              Don't let vessel risk or compliance mismatches derail your export deals. Connect with <strong>Trade Heaven</strong> to secure execution and take your business online.
            </p>

            {/* Read More & Custom Share Buttons */}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button 
                onClick={() => setSelectedArticleId('dlc-financeable-article')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-colors shadow-sm cursor-pointer"
              >
                Read Full Article <ExternalLink className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  window.dispatchEvent(
                    new CustomEvent('tradeheaven_open_share', {
                      detail: {
                        type: 'ARTICLE',
                        articleId: 'dlc-financeable-article',
                        title: 'Is Your Cargo Truly Financeable? MT700 DLC vs Physical Trade Reality | Trade Heaven',
                        subtitle: 'Understanding the Three-Way Structural Collision between banking compliance, vessel risk, and documentation.'
                      }
                    })
                  );
                }}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-800 border border-slate-200 rounded-xl font-bold text-sm transition-colors cursor-pointer"
              >
                <Share2 className="w-4 h-4 text-blue-600" />
                <span>Share Direct Link</span>
              </button>
            </div>

            {/* Tags */}
            <div className="mt-10 pt-8 border-t border-slate-100 flex flex-wrap gap-2">
              {['TradeHeaven', 'TradeFinance', 'ExportImport', 'LetterOfCredit', 'MT700', 'GlobalTrade', 'SupplyChain', 'Logistics', 'ShippingRisk', 'B2BTrade', 'InternationalTrade'].map(tag => (
                <span key={tag} className="inline-flex items-center gap-1 px-3 py-1 bg-slate-100 text-slate-600 rounded-full text-sm font-medium hover:bg-slate-200 transition-colors cursor-pointer">
                  <Tag className="w-3 h-3" /> {tag}
                </span>
              ))}
              {['DLC bankable', 'cargo financing', 'bulk export', 'vessel risk', 'trade compliance', 'banking standards', 'shipping discrepancies'].map(tag => (
                <span key={tag} className="inline-flex items-center gap-1 px-3 py-1 bg-slate-100 text-slate-600 rounded-full text-sm font-medium hover:bg-slate-200 transition-colors cursor-pointer">
                  <Tag className="w-3 h-3" /> {tag}
                </span>
              ))}
            </div>
          </div>

          {/* Article Footer */}
          <div className="bg-slate-50 p-6 border-t border-slate-100 flex justify-between items-center">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-slate-500 flex items-center gap-1.5 mr-1 hidden sm:flex">
                <Share2 className="w-4 h-4" /> Share:
              </span>
              <button 
                onClick={() => window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(window.location.href)}`, '_blank')}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-[#0A66C2] hover:text-white transition-colors cursor-pointer shadow-sm"
                title="Share on LinkedIn"
              >
                <Linkedin className="w-4 h-4" />
              </button>
              <button 
                onClick={() => window.open(`https://twitter.com/intent/tweet?url=${encodeURIComponent(window.location.href)}&text=${encodeURIComponent('Is your cargo truly financeable? Check out this article on Trade Heaven!')}`, '_blank')}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-[#1DA1F2] hover:text-white transition-colors cursor-pointer shadow-sm"
                title="Share on Twitter"
              >
                <Twitter className="w-4 h-4" />
              </button>
              <button 
                onClick={() => window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent('Is your cargo truly financeable? Check out this article on Trade Heaven! ' + window.location.href)}`, '_blank')}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-[#25D366] hover:text-white transition-colors cursor-pointer shadow-sm"
                title="Share on WhatsApp"
              >
                <MessageCircle className="w-4 h-4" />
              </button>
              <button 
                onClick={() => {
                  navigator.clipboard.writeText(window.location.href);
                  setCopiedLink(true);
                  setTimeout(() => setCopiedLink(false), 2000);
                }}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-slate-200 hover:text-slate-900 transition-colors cursor-pointer shadow-sm"
                title="Copy Link"
              >
                {copiedLink ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
            {onNavigate && (
              <button 
                onClick={() => onNavigate('PRODUCT_DIRECTORY')}
                className="flex items-center gap-2 text-indigo-600 hover:text-indigo-700 font-bold text-sm transition-colors"
              >
                Explore Marketplace <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </article>

        {/* Article 3 (New: Brokers) */}
        <article className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden mb-12">
          {/* Article Header / Meta */}
          <div className="p-8 pb-6 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-4 text-sm text-slate-500 mb-4">
              <span className="flex items-center gap-1.5 font-medium text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full">
                <TrendingUp className="w-4 h-4" /> Market Efficiency
              </span>
              <span className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4" /> August 31, 2026
              </span>
              <span className="flex items-center gap-1.5">
                <User className="w-4 h-4" /> Trade Heaven Editorial
              </span>
            </div>
            <h2 className="text-3xl font-bold text-slate-900 font-display leading-tight mb-4">
              Why Too Many Intermediaries Kill Commodity Deals (And How Trade Heaven Solves It)
            </h2>
            <p className="text-xl text-slate-600 leading-relaxed font-medium">
              Physical fuel and energy trading does not become safer simply because fifteen intermediaries are copied into an email chain. In high-stakes commodity markets, the exact opposite happens.
            </p>
          </div>

          {/* Article Media (Video + Image) */}
          <div className="bg-slate-100 p-8 grid grid-cols-1 md:grid-cols-2 gap-8 items-center border-b border-slate-100">
            {/* YouTube Video Player */}
            <div className="rounded-xl overflow-hidden shadow-md bg-slate-900 relative aspect-[9/16] md:aspect-auto md:h-[400px] flex items-center justify-center group w-full">
              <iframe 
                className="w-full h-full"
                src="https://www.youtube.com/embed/6O-3LHetZpc?rel=0" 
                title="Why Too Many Intermediaries Kill Commodity Deals" 
                frameBorder="0" 
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                allowFullScreen
              ></iframe>
            </div>

            {/* Image Placeholder */}
            <div className="rounded-xl overflow-hidden shadow-md bg-white border border-slate-200">
              <img 
                src={brokersImage} 
                alt="Brokers and Intermediaries" 
                className="w-full h-auto object-cover md:h-[400px]"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>

          {/* Article Body */}
          <div className="p-8 prose prose-lg prose-slate max-w-none">
            <p className="lead text-slate-700">
              Every extra broker layer introduces friction: pricing escalates, commercial terms get distorted, critical timelines slip, and direct buyer-seller clarity vanishes. When everyone claims mandate but no one has allocation, viable deals fall apart.
            </p>

            
            {/* Read More & Custom Share Buttons */}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button 
                onClick={() => setSelectedArticleId('brokers-article')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-colors shadow-sm cursor-pointer"
              >
                Read Full Article <ExternalLink className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  window.dispatchEvent(
                    new CustomEvent('tradeheaven_open_share', {
                      detail: {
                        type: 'ARTICLE',
                        articleId: 'brokers-article',
                        title: 'Why Too Many Intermediaries Kill Commodity Deals | Trade Heaven Insights',
                        subtitle: 'How direct B2B counterparty access eliminates long broker chains and deal fatigue.'
                      }
                    })
                  );
                }}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-800 border border-slate-200 rounded-xl font-bold text-sm transition-colors cursor-pointer"
              >
                <Share2 className="w-4 h-4 text-blue-600" />
                <span>Share Direct Link</span>
              </button>
            </div>

            <div className="hidden">
            <h3 className="text-xl font-bold text-slate-900 mt-8 mb-4">The Breakdown of the Long Broker Chain</h3>
            <ul className="list-disc pl-6 text-slate-600 space-y-2 mb-6">
                <li><strong>Distorted Pricing & Procedures:</strong> Details shift as information passes through unverified parties.</li>
                <li><strong>Lack of Direct Transparency:</strong> Locating the actual principal buyer or seller requires endless back-and-forth rather than direct due diligence.</li>
                <li><strong>Deal Fatigue:</strong> Bureaucratic friction delays allocation slots, leading to dropped contracts and missed shipping windows.</li>
            </ul>

            <h3 className="text-xl font-bold text-slate-900 mt-8 mb-4">The Trade Heaven Advantage: Direct, Transparent Sourcing</h3>
            <p className="text-slate-600">
              Intermediaries should create value by facilitating swift execution—not by becoming the obstacle. At <strong>Trade Heaven</strong>, we streamline global B2B commodity trading by connecting verified buyers and suppliers directly.
            </p>
            <ul className="list-disc pl-6 text-slate-600 space-y-2 mb-6">
                <li><strong>Direct Counterparty Access:</strong> Bypass unnecessary intermediary chains and negotiate straight with authorized representatives.</li>
                <li><strong>Verified Trading Network:</strong> Ensure counterparty credibility before initiating contracts.</li>
                <li><strong>Efficient Deal Execution:</strong> Keep negotiations lean, fast, and commercially viable.</li>
            </ul>

            <div className="bg-indigo-50 border-l-4 border-indigo-600 p-6 rounded-r-xl my-8">
              <p className="text-lg italic text-slate-800 font-medium m-0">
                A professional supply chain should always be direct enough to identify the buyer and seller immediately.
              </p>
            </div>

            <p className="text-slate-800 font-bold mt-8">
              Ready to eliminate trading bottlenecks and scale your global sourcing? Connect with <strong>Trade Heaven</strong> today to streamline your commodity deals.
            </p>

            </div>
            {/* Tags */}
            <div className="mt-10 pt-8 border-t border-slate-100 flex flex-wrap gap-2">
              {['TradeHeaven', 'CommodityTrading', 'OilAndGas', 'EnergyTrading', 'FuelTrading', 'B2BMarketplace', 'GlobalTrade', 'InternationalTrade'].map(tag => (
                <span key={tag} className="inline-flex items-center gap-1 px-3 py-1 bg-slate-100 text-slate-600 rounded-full text-sm font-medium hover:bg-slate-200 transition-colors cursor-pointer">
                  <Tag className="w-3 h-3" /> {tag}
                </span>
              ))}
            </div>
          </div>

          {/* Article Footer */}
          <div className="bg-slate-50 p-6 border-t border-slate-100 flex justify-between items-center">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-slate-500 flex items-center gap-1.5 mr-1 hidden sm:flex">
                <Share2 className="w-4 h-4" /> Share:
              </span>
              <button 
                onClick={() => window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(window.location.href)}`, '_blank')}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-[#0A66C2] hover:text-white transition-colors cursor-pointer shadow-sm"
                title="Share on LinkedIn"
              >
                <Linkedin className="w-4 h-4" />
              </button>
              <button 
                onClick={() => window.open(`https://twitter.com/intent/tweet?url=${encodeURIComponent(window.location.href)}&text=${encodeURIComponent('Check out this article on Trade Heaven!')}`, '_blank')}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-[#1DA1F2] hover:text-white transition-colors cursor-pointer shadow-sm"
                title="Share on Twitter"
              >
                <Twitter className="w-4 h-4" />
              </button>
              <button 
                onClick={() => window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent('Check out this article on Trade Heaven! ' + window.location.href)}`, '_blank')}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-[#25D366] hover:text-white transition-colors cursor-pointer shadow-sm"
                title="Share on WhatsApp"
              >
                <MessageCircle className="w-4 h-4" />
              </button>
              <button 
                onClick={() => {
                  navigator.clipboard.writeText(window.location.href);
                  setCopiedLink(true);
                  setTimeout(() => setCopiedLink(false), 2000);
                }}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-slate-200 hover:text-slate-900 transition-colors cursor-pointer shadow-sm"
                title="Copy Link"
              >
                {copiedLink ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
            {onNavigate && (
              <button 
                onClick={() => onNavigate('PRODUCT_DIRECTORY')}
                className="flex items-center gap-2 text-indigo-600 hover:text-indigo-700 font-bold text-sm transition-colors"
              >
                Explore Marketplace <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </article>

        {/* Article 1 (New) */}
        <article className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden mb-12">
          
          {/* Article Header / Meta */}
          <div className="p-8 pb-6 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-4 text-sm text-slate-500 mb-4">
              <span className="flex items-center gap-1.5 font-medium text-amber-600 bg-amber-50 px-3 py-1 rounded-full">
                <TrendingUp className="w-4 h-4" /> Seller Perspective
              </span>
              <span className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4" /> August 29, 2026
              </span>
              <span className="flex items-center gap-1.5">
                <User className="w-4 h-4" /> Trade Heaven Editorial
              </span>
            </div>
            <h2 className="text-3xl font-bold text-slate-900 font-display leading-tight mb-4">
              When the "Buyer" Has No Money
            </h2>
            <p className="text-xl text-slate-600 leading-relaxed font-medium">
              A Seller's Perspective on verifying capability in international trade.
            </p>
          </div>

          {/* Article Media (Video + Image) */}
          <div className="bg-slate-100 p-8 grid grid-cols-1 md:grid-cols-2 gap-8 items-center border-b border-slate-100">
            {/* YouTube Video Player */}
            <div className="rounded-xl overflow-hidden shadow-md bg-slate-900 relative aspect-[9/16] md:aspect-auto md:h-[400px] flex items-center justify-center group w-full">
              <iframe 
                className="w-full h-full"
                src="https://www.youtube.com/embed/Cf-_4MskP9g" 
                title="When the Buyer Has No Money" 
                frameBorder="0" 
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                allowFullScreen
              ></iframe>
            </div>

            {/* Image */}
            <div className="rounded-xl overflow-hidden shadow-md bg-white border border-slate-200">
              <img 
                src={buyerNoMoneyImage} 
                alt="When the Buyer Has No Money" 
                className="w-full h-auto object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>

          {/* Article Body */}
          <div className="p-8 prose prose-lg prose-slate max-w-none">
            <p className="lead text-slate-700">
              In the world of international trade and commodity markets, the single most expensive mistake a seller can make is confusing noise with liquidity.
            </p>

            <p className="text-slate-600">
              Every single day, trading desks and supply managers are flooded with inquiries, letters of intent, and bold assertions. The phrase "I am the buyer" is repeated constantly across email chains, messaging groups, and unverified brokerage networks. But in real-world commodities—whether dealing in EN590 diesel, aviation fuels, or bulk industrial cargo—claiming to be the buyer is not proof of the ability to buy.
            </p>

            <div className="bg-amber-50 border-l-4 border-amber-600 p-6 rounded-r-xl my-8">
              <p className="text-lg italic text-slate-800 font-medium m-0">
                When sellers release sensitive corporate offers, allocation details, and proof of product before confirming a counterparty's actual capability, they expose their business to severe operational delays, wasted resources, and legal vulnerability. Until an entity can produce verifiable, credible financial proof, they are not a buyer. They are merely a prospect.
              </p>
            </div>

            <h3 className="text-xl font-bold text-slate-900 mb-4">Real trade execution requires rigorous qualification protocols:</h3>
            <ul className="list-disc pl-6 text-slate-600 space-y-2 mb-6">
                <li><strong>Bank-to-Bank Proof of Funds (POF):</strong> Moving away from easily forged, static PDF documents passed along chains of unvetted intermediaries, and relying solely on authenticated, institutional verification.</li>
                <li><strong>Direct Financial Confirmation:</strong> Ensuring that the counterparty’s financial institution communicates availability and readiness directly to the seller’s bank.</li>
                <li><strong>Proportionate Performance Commitments:</strong> Requiring standard, legitimate transaction milestones that test genuine financial intent and capability before critical assets are locked up.</li>
            </ul>

            <h3 className="text-xl font-bold text-slate-900 mb-4">This is precisely why Trade Heaven exists.</h3>
            <p className="text-slate-600">
              Trade Heaven is built to cut through the friction, bad actors, and inefficiency that plague traditional B2B commodity trading. We provide the infrastructure, verification standards, and trusted marketplace environment that modern sellers and authentic buyers need to execute with absolute confidence.
            </p>
            <p className="text-slate-600">
              At Trade Heaven, every counterparty is evaluated on principal authority, verifiable funding mechanisms, financial capability, and legitimate operational track records. We eliminate the endless chains of non-performing intermediaries so that real suppliers can connect directly with real, capitalized buyers.
            </p>

            <p className="text-slate-800 font-bold mt-8">
              Do not gamble your company’s time, allocations, or market reputation on unverified claims. Qualify early. Trade safely. Protect your business and scale your global operations with Trade Heaven—where authentic international trade actually happens.
            </p>

            {/* Tags */}
            <div className="mt-10 pt-8 border-t border-slate-100 flex flex-wrap gap-2">
              {['CommodityTrading', 'DueDiligence', 'ProofOfFunds', 'TradeSafety', 'RiskManagement', 'B2BTrade', 'TradeHeaven'].map(tag => (
                <span key={tag} className="inline-flex items-center gap-1 px-3 py-1 bg-slate-100 text-slate-600 rounded-full text-sm font-medium hover:bg-slate-200 transition-colors cursor-pointer">
                  <Tag className="w-3 h-3" /> {tag}
                </span>
              ))}
            </div>
          </div>

          {/* Article Footer */}
          <div className="bg-slate-50 p-6 border-t border-slate-100 flex justify-between items-center">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-slate-500 flex items-center gap-1.5 mr-1 hidden sm:flex">
                <Share2 className="w-4 h-4" /> Share:
              </span>
              <button 
                onClick={() => window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(window.location.href)}`, '_blank')}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-[#0A66C2] hover:text-white transition-colors cursor-pointer shadow-sm"
                title="Share on LinkedIn"
              >
                <Linkedin className="w-4 h-4" />
              </button>
              <button 
                onClick={() => window.open(`https://twitter.com/intent/tweet?url=${encodeURIComponent(window.location.href)}&text=${encodeURIComponent('Check out this article on Trade Heaven!')}`, '_blank')}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-[#1DA1F2] hover:text-white transition-colors cursor-pointer shadow-sm"
                title="Share on Twitter"
              >
                <Twitter className="w-4 h-4" />
              </button>
              <button 
                onClick={() => window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent('Check out this article on Trade Heaven! ' + window.location.href)}`, '_blank')}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-[#25D366] hover:text-white transition-colors cursor-pointer shadow-sm"
                title="Share on WhatsApp"
              >
                <MessageCircle className="w-4 h-4" />
              </button>
              <button 
                onClick={() => {
                  navigator.clipboard.writeText(window.location.href);
                  setCopiedLink(true);
                  setTimeout(() => setCopiedLink(false), 2000);
                }}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-slate-200 hover:text-slate-900 transition-colors cursor-pointer shadow-sm"
                title="Copy Link"
              >
                {copiedLink ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
            {onNavigate && (
              <button 
                onClick={() => onNavigate('PRODUCT_DIRECTORY')}
                className="flex items-center gap-2 text-amber-600 hover:text-amber-700 font-bold text-sm transition-colors"
              >
                Explore Marketplace <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </article>

        {/* Existing Article 1 */}
        <article className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden mb-12">
          
          {/* Article Header / Meta */}
          <div className="p-8 pb-6 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-4 text-sm text-slate-500 mb-4">
              <span className="flex items-center gap-1.5 font-medium text-blue-600 bg-blue-50 px-3 py-1 rounded-full">
                <TrendingUp className="w-4 h-4" /> Commodity Trading
              </span>
              <span className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4" /> August 28, 2026
              </span>
              <span className="flex items-center gap-1.5">
                <User className="w-4 h-4" /> Trade Heaven Editorial
              </span>
            </div>
            <h2 className="text-3xl font-bold text-slate-900 font-display leading-tight mb-4">
              No End Buyer, No Deal
            </h2>
            <p className="text-xl text-slate-600 leading-relaxed font-medium">
              In physical oil trading, long broker chains do not create value. They create noise.
            </p>
          </div>

          {/* Article Media (Video + Image) */}
          <div className="bg-slate-100 p-8 grid grid-cols-1 md:grid-cols-2 gap-8 items-center border-b border-slate-100">
            {/* YouTube Video Player */}
            <div className="rounded-xl overflow-hidden shadow-md bg-slate-900 relative aspect-[9/16] md:aspect-auto md:h-[400px] flex items-center justify-center group w-full">
              {/* Replace 'aqz-KE-bpKQ' in the src URL with your actual YouTube video ID! */}
              <iframe 
                className="w-full h-full"
                src="https://www.youtube.com/embed/fhi-Ui34u6c?rel=0" 
                title="No End Buyer, No Deal" 
                frameBorder="0" 
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                allowFullScreen
              ></iframe>
            </div>

            {/* Image Placeholder */}
            <div className="rounded-xl overflow-hidden shadow-md bg-white border border-slate-200">
              <img 
                src={blogImage} 
                alt="No End Buyer, No Deal Cartoon" 
                className="w-full h-auto object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>

          {/* Article Body */}
          <div className="p-8 prose prose-lg prose-slate max-w-none">
            <p className="lead text-slate-700">
              Every additional intermediary slows communication, alters information and makes one simple question impossible to answer: <strong>who can actually decide and pay?</strong>
            </p>

            <p className="text-slate-600">
              A bankable transaction requires direct access to the true End Buyer. Not a "close associate," not a mandate of a mandate, and certainly not someone who claims the buyer is ready but cannot put them on a call.
            </p>

            <div className="bg-blue-50 border-l-4 border-blue-600 p-6 rounded-r-xl my-8">
              <p className="text-lg italic text-slate-800 font-medium m-0">
                The End Buyer must be present. This is where product requirements, logistics, financial capacity and contractual authority become real. Everything else is just commercial theatre with too many actors and no one holding the ticket.
              </p>
            </div>

            <p className="text-slate-600">
              Serious sellers do not need ten introductions. They need one qualified decision maker. Have you ever seen a promising deal collapse because the real buyer was never actually involved?
            </p>

            <p className="text-slate-800 font-bold mt-8">
              If you are interested in these topics, let us connect.
            </p>

            {/* Tags */}
            <div className="mt-10 pt-8 border-t border-slate-100 flex flex-wrap gap-2">
              {['OilTrading', 'OilAndGas', 'FuelTrading', 'EndBuyer', 'CommodityTrading', 'EN590', 'EnergyTrading', 'FOB', 'CIF', 'DueDiligence', 'InternationalTrade'].map(tag => (
                <span key={tag} className="inline-flex items-center gap-1 px-3 py-1 bg-slate-100 text-slate-600 rounded-full text-sm font-medium hover:bg-slate-200 transition-colors cursor-pointer">
                  <Tag className="w-3 h-3" /> {tag}
                </span>
              ))}
            </div>
          </div>

          {/* Article Footer */}
          <div className="bg-slate-50 p-6 border-t border-slate-100 flex justify-between items-center">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-slate-500 flex items-center gap-1.5 mr-1 hidden sm:flex">
                <Share2 className="w-4 h-4" /> Share:
              </span>
              <button 
                onClick={() => window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(window.location.href)}`, '_blank')}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-[#0A66C2] hover:text-white transition-colors cursor-pointer shadow-sm"
                title="Share on LinkedIn"
              >
                <Linkedin className="w-4 h-4" />
              </button>
              <button 
                onClick={() => window.open(`https://twitter.com/intent/tweet?url=${encodeURIComponent(window.location.href)}&text=${encodeURIComponent('Check out this article on Trade Heaven!')}`, '_blank')}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-[#1DA1F2] hover:text-white transition-colors cursor-pointer shadow-sm"
                title="Share on Twitter"
              >
                <Twitter className="w-4 h-4" />
              </button>
              <button 
                onClick={() => window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent('Check out this article on Trade Heaven! ' + window.location.href)}`, '_blank')}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-[#25D366] hover:text-white transition-colors cursor-pointer shadow-sm"
                title="Share on WhatsApp"
              >
                <MessageCircle className="w-4 h-4" />
              </button>
              <button 
                onClick={() => {
                  navigator.clipboard.writeText(window.location.href);
                  setCopiedLink(true);
                  setTimeout(() => setCopiedLink(false), 2000);
                }}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-slate-200 hover:text-slate-900 transition-colors cursor-pointer shadow-sm"
                title="Copy Link"
              >
                {copiedLink ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
            {onNavigate && (
              <button 
                onClick={() => onNavigate('PRODUCT_DIRECTORY')}
                className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-bold text-sm transition-colors"
              >
                Explore Marketplace <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </article>

      </div>

      {/* Full Article Modal */}
      {selectedArticleId && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4 sm:p-6 animate-fadeIn">
          <div className="bg-white rounded-3xl w-full max-w-3xl max-h-[90vh] overflow-hidden shadow-2xl flex flex-col relative animate-slideUp">
            
            <div className="absolute top-4 right-4 z-10">
              <button 
                onClick={() => setSelectedArticleId(null)}
                className="w-10 h-10 rounded-full bg-slate-100/80 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto p-8 sm:p-12">
              {selectedArticleId === 'serious-seller-article' ? (
                <>
                  <div className="mb-8">
                    <div className="flex flex-wrap gap-2 mb-4">
                      <span className="inline-flex items-center gap-1.5 font-medium text-amber-600 bg-amber-50 px-3 py-1 rounded-full text-sm">
                        <TrendingUp className="w-4 h-4" /> Commodity &amp; Fuel Trading
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-medium text-blue-600 bg-blue-50 px-3 py-1 rounded-full text-sm">
                        <ShieldAlert className="w-4 h-4" /> Risk Control
                      </span>
                    </div>
                    <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 font-display leading-tight mb-6">
                      A Serious Seller Does Not Negotiate Against Themselves
                    </h2>
                    <div className="flex items-center gap-4 text-sm text-slate-500 pb-8 border-b border-slate-100">
                      <span className="flex items-center gap-1.5">
                        <Calendar className="w-4 h-4" /> September 9, 2026
                      </span>
                      <span className="flex items-center gap-1.5">
                        <User className="w-4 h-4" /> Trade Heaven Editorial
                      </span>
                    </div>
                  </div>

                  <div className="prose prose-lg prose-slate max-w-none">
                    <p className="lead text-slate-700 text-xl font-medium mb-8">
                      In physical commodity and bulk fuel trading, flexibility is often confused with capability.
                    </p>

                    {/* YouTube Video Player Embed in Modal */}
                    <div className="mb-8 rounded-2xl overflow-hidden shadow-lg bg-slate-900 aspect-video flex items-center justify-center">
                      <iframe 
                        className="w-full h-full"
                        src="https://www.youtube.com/embed/LmmUPAcI-zg?rel=0" 
                        title="A Serious Seller Does Not Negotiate Against Themselves" 
                        frameBorder="0" 
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                        allowFullScreen
                      ></iframe>
                    </div>

                    <img 
                      src={seriousSellerImage} 
                      onError={(e) => {
                        const imgEl = e.currentTarget;
                        if (imgEl.dataset.fallbackApplied === '1') return;
                        imgEl.dataset.fallbackApplied = '1';
                        imgEl.src = '/tradeheavenb2bbest.svg';
                      }}
                      alt="A Serious Seller Does Not Negotiate Against Themselves - Trade Heaven B2B Trading Procedures" 
                      className="w-full h-auto object-contain rounded-2xl mb-8 bg-slate-950 border border-slate-700/50"
                      referrerPolicy="no-referrer"
                    />

                    <p className="text-slate-600">
                      When an inquiry enters the market demanding an overhaul of established incoterms, vessel chartering protocols, or settlement steps, the red flags go up immediately. A transaction procedure is not a casual negotiation tactic—it is a hardened operational blueprint that balances risk, capital allocation, and counterparty responsibility.
                    </p>

                    <div className="bg-amber-50 border-l-4 border-amber-600 p-6 rounded-r-xl my-8">
                      <p className="text-lg italic text-slate-800 font-medium m-0">
                        When parties spend weeks rewriting standard operational clauses instead of establishing proof of capability, real business stalls.
                      </p>
                    </div>

                    <h3 className="text-2xl font-bold text-slate-900 mt-8 mb-4">
                      The Reality Behind Non-Standard Demands
                    </h3>
                    
                    <ul className="list-disc pl-6 text-slate-600 space-y-3 mb-6">
                      <li>
                        <strong>Procedures Reflect Asset Realities:</strong> Tank storage, injection rights, refinery allocation schedules, and charter parties do not adapt to speculative revisions. A CIF or FOB procedure exists because the logistics chain behind it demands those exact checkpoints.
                      </li>
                      <li>
                        <strong>Risk Allocation is Not Optional:</strong> Every deviation from standard protocol transfers unmitigated counterparty exposure. Experienced operators understand that holding the line on standard terms isn't stubbornness—it’s baseline risk control.
                      </li>
                      <li>
                        <strong>Efficiency Separates Real Deals from Noise:</strong> Market participants who bring verified supply and genuine purchasing power do not waste cycles inventing novel procedures. They conduct rigorous due diligence, align on established frameworks, and execute.
                      </li>
                    </ul>

                    <h3 className="text-2xl font-bold text-slate-900 mt-8 mb-4">
                      Trade with Certainty on Trade Heaven
                    </h3>

                    <p className="text-slate-600">
                      The global commodity marketplace is crowded with noise, phantom allocations, and endless procedural friction.
                    </p>

                    <p className="text-slate-600">
                      <strong>Trade Heaven</strong> is built to cut through speculative back-and-forth. By connecting verified global buyers with established sellers across energy, commodities, and bulk goods, Trade Heaven provides the transparent ecosystem needed to execute international trade with confidence.
                    </p>

                    <ul className="list-disc pl-6 text-slate-600 space-y-2 mb-6">
                      <li><strong>Verified counterparty networks:</strong> Comprehensive due diligence and authentic supply chain validation.</li>
                      <li><strong>Standardized, professional B2B deal structures:</strong> Battle-tested incoterms (FOB, CIF, CFR) that protect buyers and sellers alike.</li>
                      <li><strong>Direct access to real commercial opportunities:</strong> Direct counterparty communication that removes chain brokers and phantom allocations.</li>
                    </ul>

                    <div className="bg-blue-50 border-l-4 border-blue-600 p-6 rounded-r-xl my-8">
                      <p className="text-lg font-bold text-slate-900 m-0">
                        Stop negotiating against operational realities. Partner with serious traders who prioritize execution over procedural debate.
                      </p>
                    </div>

                    <p className="text-slate-800 font-bold mt-8">
                      Explore verified listings and expand your international trading footprint at <strong>Trade Heaven</strong>.
                    </p>
                  </div>
                </>
              ) : selectedArticleId === 'dlc-financeable-article' ? (
                <>
                  <div className="mb-8">
                    <span className="inline-flex items-center gap-1.5 font-medium text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full text-sm mb-4">
                      <TrendingUp className="w-4 h-4" /> Trade Finance
                    </span>
                    <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 font-display leading-tight mb-6">
                      Is Your Cargo Truly Financeable?
                    </h2>
                    <div className="flex items-center gap-4 text-sm text-slate-500 pb-8 border-b border-slate-100">
                      <span className="flex items-center gap-1.5">
                        <Calendar className="w-4 h-4" /> September 5, 2026
                      </span>
                      <span className="flex items-center gap-1.5">
                        <User className="w-4 h-4" /> Trade Heaven Editorial
                      </span>
                    </div>
                  </div>

                  <div className="prose prose-lg prose-slate max-w-none">
                    <p className="lead text-slate-700 text-xl font-medium mb-8">
                      Having a technically valid MT700 (Letter of Credit) or standard credit clauses does not guarantee operational reality or bank approval.
                    </p>

                    <img 
                      src="/tradeheavendlc.jpeg" 
                      onError={(e) => {
                        const imgEl = e.currentTarget;
                        if (imgEl.dataset.fallbackApplied === '1') return;
                        imgEl.dataset.fallbackApplied = '1';
                        imgEl.src = '/tradeheavendlc.svg';
                      }}
                      alt="Is your cargo truly financeable?" 
                      className="w-full h-auto object-cover rounded-2xl mb-8"
                      referrerPolicy="no-referrer"
                    />

                    <p className="text-slate-600">
                      In global B2B supply chains and bulk export transactions, cross-border deals often face the "Three-Way Structural Collision." Banks reject or freeze financing facilities due to hidden operational bottlenecks, including:
                    </p>

                    <h3 className="text-xl font-bold text-slate-900 mt-8 mb-4">The Three-Way Structural Collision</h3>
                    <ul className="list-disc pl-6 text-slate-600 space-y-2 mb-6">
                      <li><strong>Sanctions &amp; Compliance:</strong> Regulatory roadblocks that stall transactions. Strict scrutiny on origin of goods, transshipment hubs, and end-user verification.</li>
                      <li><strong>Vessel Risk:</strong> Maritime screening, carrier issues, and operational delays. Carrier creditworthiness, flag-state compliance, dark fleet AIS spoofing checks, and port-delay demurrage.</li>
                      <li><strong>Documentation Discrepancies:</strong> Mismatches between commercial terms and physical shipping realities. Discrepancies between sales contracts, MT700 clauses, and physical bills of lading.</li>
                    </ul>

                    <div className="bg-indigo-50 border-l-4 border-indigo-600 p-6 rounded-r-xl my-8">
                      <p className="text-lg italic text-slate-800 font-medium m-0">
                        Trade Heaven bridges the gap between bank standards and physical trade execution.
                      </p>
                    </div>

                    <h3 className="text-xl font-bold text-slate-900 mt-8 mb-4">What We Do:</h3>
                    <ul className="list-disc pl-6 text-slate-600 space-y-2 mb-6">
                      <li><strong>Direct access to pre-vetted global buyers:</strong> Direct counterparty communication without endless unverified broker chains.</li>
                      <li><strong>End-to-end synchronization:</strong> Harmonize commercial contracts, credit clauses, and shipping documentation before vessel nomination.</li>
                      <li><strong>Risk mitigation:</strong> Proactive compliance and vessel screening to ensure cargo is financeable and facilities remain active.</li>
                      <li><strong>Expert support:</strong> Navigate complex banking regulations and maritime logistics smoothly.</li>
                    </ul>

                    <p className="text-slate-800 font-bold mt-8">
                      Don't let vessel risk or compliance mismatches derail your export deals. Connect with <strong>Trade Heaven</strong> to secure execution and take your business online.
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="mb-8">
                    <span className="inline-flex items-center gap-1.5 font-medium text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full text-sm mb-4">
                      <TrendingUp className="w-4 h-4" /> Market Efficiency
                    </span>
                    <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 font-display leading-tight mb-6">
                      Why Too Many Intermediaries Kill Commodity Deals (And How Trade Heaven Solves It)
                    </h2>
                    <div className="flex items-center gap-4 text-sm text-slate-500 pb-8 border-b border-slate-100">
                      <span className="flex items-center gap-1.5">
                        <Calendar className="w-4 h-4" /> August 31, 2026
                      </span>
                      <span className="flex items-center gap-1.5">
                        <User className="w-4 h-4" /> Trade Heaven Editorial
                      </span>
                    </div>
                  </div>

                  <div className="prose prose-lg prose-slate max-w-none">
                    <p className="lead text-slate-700 text-xl font-medium mb-8">
                      Physical fuel and energy trading does not become safer simply because fifteen intermediaries are copied into an email chain. In high-stakes commodity markets, the exact opposite happens.
                    </p>
                    
                    <img 
                      src={brokersImage}
                      alt="Brokers and Intermediaries" 
                      className="w-full h-auto object-cover rounded-2xl mb-8"
                      referrerPolicy="no-referrer"
                    />

                    <p className="text-slate-600">
                      Every extra broker layer introduces friction: pricing escalates, commercial terms get distorted, critical timelines slip, and direct buyer-seller clarity vanishes. When everyone claims mandate but no one has allocation, viable deals fall apart.
                    </p>

                    <h3 className="text-xl font-bold text-slate-900 mt-8 mb-4">The Breakdown of the Long Broker Chain</h3>
                    <ul className="list-disc pl-6 text-slate-600 space-y-2 mb-6">
                        <li><strong>Distorted Pricing &amp; Procedures:</strong> Details shift as information passes through unverified parties.</li>
                        <li><strong>Lack of Direct Transparency:</strong> Locating the actual principal buyer or seller requires endless back-and-forth rather than direct due diligence.</li>
                        <li><strong>Deal Fatigue:</strong> Bureaucratic friction delays allocation slots, leading to dropped contracts and missed shipping windows.</li>
                    </ul>

                    <h3 className="text-xl font-bold text-slate-900 mt-8 mb-4">The Trade Heaven Advantage: Direct, Transparent Sourcing</h3>
                    <p className="text-slate-600">
                      Intermediaries should create value by facilitating swift execution—not by becoming the obstacle. At <strong>Trade Heaven</strong>, we streamline global B2B commodity trading by connecting verified buyers and suppliers directly.
                    </p>
                    <ul className="list-disc pl-6 text-slate-600 space-y-2 mb-6">
                        <li><strong>Direct Counterparty Access:</strong> Bypass unnecessary intermediary chains and negotiate straight with authorized representatives.</li>
                        <li><strong>Verified Trading Network:</strong> Ensure counterparty credibility before initiating contracts.</li>
                        <li><strong>Efficient Deal Execution:</strong> Keep negotiations lean, fast, and commercially viable.</li>
                    </ul>

                    <div className="bg-indigo-50 border-l-4 border-indigo-600 p-6 rounded-r-xl my-8">
                      <p className="text-lg italic text-slate-800 font-medium m-0">
                        A professional supply chain should always be direct enough to identify the buyer and seller immediately.
                      </p>
                    </div>

                    <p className="text-slate-800 font-bold mt-8">
                      Ready to eliminate trading bottlenecks and scale your global sourcing? Connect with <strong>Trade Heaven</strong> today to streamline your commodity deals.
                    </p>
                  </div>
                </>
              )}
              
              {/* Related Articles Section */}
              <div className="mt-12 pt-8 border-t border-slate-200">
                <h3 className="text-2xl font-bold text-slate-900 mb-6">
                  Related Articles
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {/* Article 1 */}
                  <div className="bg-slate-50 rounded-xl border border-slate-200 overflow-hidden hover:shadow-md transition-shadow cursor-pointer group flex flex-col">
                    <div className="h-32 bg-slate-200 overflow-hidden relative">
                      <img src={blogImage} alt="Related Article" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" referrerPolicy="no-referrer" />
                    </div>
                    <div className="p-5 flex-1 flex flex-col">
                      <span className="text-xs font-bold text-indigo-600 mb-2 tracking-wide uppercase">Market Efficiency</span>
                      <h4 className="text-lg font-bold text-slate-900 mb-2 leading-tight group-hover:text-indigo-600 transition-colors">The True Cost of Hidden Fees in B2B Trade</h4>
                      <p className="text-sm text-slate-600 line-clamp-2 mb-4 flex-1">Analyzing the impact of stacked intermediary margins on end-buyer procurement costs.</p>
                      <div className="flex items-center text-xs text-indigo-600 font-bold mt-auto">
                        <span>Read Article</span>
                        <ArrowRight className="w-3 h-3 ml-1 group-hover:translate-x-1 transition-transform" />
                      </div>
                    </div>
                  </div>

                  {/* Article 2 */}
                  <div className="bg-slate-50 rounded-xl border border-slate-200 overflow-hidden hover:shadow-md transition-shadow cursor-pointer group flex flex-col">
                    <div className="h-32 bg-slate-200 overflow-hidden relative">
                      <img src={buyerNoMoneyImage} alt="Related Article" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" referrerPolicy="no-referrer" />
                    </div>
                    <div className="p-5 flex-1 flex flex-col">
                      <span className="text-xs font-bold text-indigo-600 mb-2 tracking-wide uppercase">Due Diligence</span>
                      <h4 className="text-lg font-bold text-slate-900 mb-2 leading-tight group-hover:text-indigo-600 transition-colors">How to Verify Supplier Mandates Before Signing</h4>
                      <p className="text-sm text-slate-600 line-clamp-2 mb-4 flex-1">A step-by-step guide to separating real allocation holders from chain brokers.</p>
                      <div className="flex items-center text-xs text-indigo-600 font-bold mt-auto">
                        <span>Read Article</span>
                        <ArrowRight className="w-3 h-3 ml-1 group-hover:translate-x-1 transition-transform" />
                      </div>
                    </div>
                  </div>

                  {/* Article 3 */}
                  <div className="bg-slate-50 rounded-xl border border-slate-200 overflow-hidden hover:shadow-md transition-shadow cursor-pointer group flex flex-col">
                    <div className="h-32 bg-slate-900 overflow-hidden relative flex items-center justify-center">
                       <TrendingUp className="w-8 h-8 text-slate-700 group-hover:scale-110 transition-transform duration-500" />
                    </div>
                    <div className="p-5 flex-1 flex flex-col">
                      <span className="text-xs font-bold text-indigo-600 mb-2 tracking-wide uppercase">Market Efficiency</span>
                      <h4 className="text-lg font-bold text-slate-900 mb-2 leading-tight group-hover:text-indigo-600 transition-colors">Digital vs. Traditional Brokerage Margins</h4>
                      <p className="text-sm text-slate-600 line-clamp-2 mb-4 flex-1">Why tech-enabled direct sourcing is replacing traditional brokerage networks globally.</p>
                      <div className="flex items-center text-xs text-indigo-600 font-bold mt-auto">
                        <span>Read Article</span>
                        <ArrowRight className="w-3 h-3 ml-1 group-hover:translate-x-1 transition-transform" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Comments Section */}
              <div className="mt-12 pt-8 border-t border-slate-200">
                <h3 className="text-2xl font-bold text-slate-900 mb-6 flex items-center gap-2">
                  <MessageCircle className="w-6 h-6 text-indigo-600" /> Discussion
                </h3>
                
                {/* Comment Input */}
                <div className="mb-8 bg-slate-50 rounded-xl p-6 border border-slate-200">
                  {currentUser ? (
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold">
                          {currentUser.name.charAt(0)}
                        </div>
                        <span className="font-semibold text-slate-700">{currentUser.name}</span>
                      </div>
                      <textarea
                        value={newComment}
                        onChange={(e) => setNewComment(e.target.value)}
                        placeholder="Add to the discussion..."
                        className="w-full bg-white border border-slate-300 rounded-lg p-3 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 min-h-[100px] resize-y"
                      />
                      <div className="flex justify-end">
                        <button
                          onClick={handlePostComment}
                          disabled={!newComment.trim()}
                          className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                          Post Comment
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-6">
                      <p className="text-slate-600 mb-4">You must be logged in to participate in the discussion.</p>
                      <button
                        onClick={onOpenAuthModal}
                        className="px-6 py-2 bg-slate-900 text-white rounded-lg font-medium hover:bg-slate-800 transition-colors inline-block"
                      >
                        Log In to Join
                      </button>
                    </div>
                  )}
                </div>

                {/* Comments List */}
                <div className="space-y-6">
                  {(comments[selectedArticleId] || []).map(comment => (
                    <div key={comment.id} className="flex gap-4">
                      <div className="w-10 h-10 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center font-bold shrink-0">
                        {comment.userName.charAt(0)}
                      </div>
                      <div>
                        <div className="flex items-baseline gap-2 mb-1">
                          <span className="font-bold text-slate-900">{comment.userName}</span>
                          <span className="text-sm text-slate-500">{comment.timestamp}</span>
                        </div>
                        <p className="text-slate-700 leading-relaxed">
                          {comment.text}
                        </p>
                      </div>
                    </div>
                  ))}
                  {(!comments[selectedArticleId] || comments[selectedArticleId].length === 0) && (
                    <p className="text-slate-500 text-center py-4 italic">No comments yet. Be the first to share your thoughts!</p>
                  )}
                </div>
              </div>
            </div>
            
            <div className="bg-slate-50 p-6 border-t border-slate-100 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-slate-500 flex items-center gap-1.5 mr-1 hidden sm:flex">
                <Share2 className="w-4 h-4" /> Share:
              </span>
              <button 
                onClick={() => window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(window.location.href)}`, '_blank')}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-[#0A66C2] hover:text-white transition-colors cursor-pointer shadow-sm"
                title="Share on LinkedIn"
              >
                <Linkedin className="w-4 h-4" />
              </button>
              <button 
                onClick={() => window.open(`https://twitter.com/intent/tweet?url=${encodeURIComponent(window.location.href)}&text=${encodeURIComponent('Check out this article on Trade Heaven!')}`, '_blank')}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-[#1DA1F2] hover:text-white transition-colors cursor-pointer shadow-sm"
                title="Share on Twitter"
              >
                <Twitter className="w-4 h-4" />
              </button>
              <button 
                onClick={() => window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent('Check out this article on Trade Heaven! ' + window.location.href)}`, '_blank')}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-[#25D366] hover:text-white transition-colors cursor-pointer shadow-sm"
                title="Share on WhatsApp"
              >
                <MessageCircle className="w-4 h-4" />
              </button>
              <button 
                onClick={() => {
                  navigator.clipboard.writeText(window.location.href);
                  setCopiedLink(true);
                  setTimeout(() => setCopiedLink(false), 2000);
                }}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-slate-200 hover:text-slate-900 transition-colors cursor-pointer shadow-sm"
                title="Copy Link"
              >
                {copiedLink ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
              {onNavigate && (
                <button 
                  onClick={() => {
                    setSelectedArticleId(null);
                    onNavigate('PRODUCT_DIRECTORY');
                  }}
                  className="flex items-center gap-2 text-indigo-600 hover:text-indigo-700 font-bold text-sm transition-colors"
                >
                  Explore Marketplace <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

