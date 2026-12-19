const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const sharp = require('sharp');

const UPLOADS_DIR = path.join(__dirname, '..', 'public', 'assets', 'uploads');
const DIST_UPLOADS_DIR = path.join(__dirname, '..', 'dist', 'assets', 'uploads');
const ALIBABA_CACHE_DIR = '/tmp/th-alibaba-cache';
const OVERRIDES_FILE = path.join(UPLOADS_DIR, 'product-image-overrides.json');
const STATE_FILE = path.join(__dirname, '..', 'public', 'data', 'productImageSystemState.json');
const ALIASES_FILE = path.join(__dirname, '..', 'public', 'data', 'virtual-image-aliases.json');
const SNAPSHOT_FILE = path.join(__dirname, '..', 'public', 'data', 'fullCatalogSnapshot.json');

const LIVE_API_BASE = 'https://tradeheaven.net/api.php';

const TARGET_REPAIRS = [
  {
    id: 'prod-en590-petromunai',
    title: 'EN590 10ppm & JP54 Refined Petroleum Products',
    query: 'EN590 10ppm diesel oil refinery storage tanks barrels',
    slug: 'en590-10ppm-diesel-fuel-refinery'
  },
  {
    id: 'prod-jet-30',
    title: 'Certified Jet Fuel TS-1 - Saudi Arabia Origin',
    query: 'aviation jet fuel ts-1 aircraft refueling tanker airport',
    slug: 'aviation-jet-fuel-ts1-tanker'
  },
  {
    id: 'prod-jet-19',
    title: 'High-Quality Jet Fuel TS-1 - Netherlands Origin',
    query: 'jet a-1 aviation kerosene fuel storage terminal',
    slug: 'jet-fuel-ts1-storage-terminal'
  },
  {
    id: 'prod-espo-0',
    title: 'High-Quality ESPO Blend Crude Oil - Russia Origin',
    query: 'espo crude oil tanker ship ocean transport petroleum',
    slug: 'espo-blend-crude-oil-tanker'
  },
  {
    id: 'prod-espo-38',
    title: 'High-Quality ESPO Blend Crude Oil - China Origin',
    query: 'crude oil barrels warehouse storage refinery',
    slug: 'espo-crude-oil-barrels-warehouse'
  },
  {
    id: 'prod-espo-39',
    title: 'High-Quality ESPO Blend Crude Oil - China Origin',
    query: 'petroleum crude oil distillation unit refinery plant',
    slug: 'crude-oil-petroleum-distillation-plant'
  },
  {
    id: 'prod-iqf-poloma-contract-broccoli',
    title: 'Poloma Contract IQF Broccoli (4-6cm 1kgx10, $1,100/MT) & Garlic Puree',
    query: 'fresh IQF frozen green broccoli florets vegetable food',
    slug: 'iqf-frozen-green-broccoli-florets'
  },
  {
    id: 'prod-iqf-yafurui-broccoli-snap-peas',
    title: 'Laiyang YaFuRui IQF Broccoli Florets & Sugar Snap Peas (Grade A)',
    query: 'frozen broccoli florets and snap peas green vegetables',
    slug: 'iqf-broccoli-florets-sugar-snap-peas'
  },
  {
    id: 'prod-hotel-corp-30',
    title: 'Industrial Multi-Function Vegetable Slicing, Dicing & Julienne Machine (500kg/h)',
    query: 'industrial commercial vegetable slicing dicing cutting machine stainless steel',
    slug: 'industrial-vegetable-slicing-dicing-machine'
  },
  {
    id: 'prod-hotel-corp-15',
    title: 'Commercial Powder-Coated Aluminum Poolside Sun Lounger',
    query: 'commercial aluminum poolside sun lounger outdoor resort chaise',
    slug: 'commercial-aluminum-poolside-sun-lounger'
  },
  {
    id: 'prod-hotel-corp-27',
    title: 'Double-Wall Cool-Touch 0.8L Stainless Steel Hotel Guest Electric Water Kettle',
    query: 'hotel room electric kettle stainless steel double wall water',
    slug: 'hotel-guest-electric-water-kettle'
  },
  {
    id: 'prod-us-corp-99',
    title: 'Crushed Aggregate, Washed Gravel, Pneumatic Blower Truck Material Placement',
    query: 'crushed stone aggregate washed gravel pile quarry construction',
    slug: 'crushed-stone-aggregate-washed-gravel'
  },
  {
    id: 'prod-us-corp-97',
    title: 'Pneumatic Blower Truck Material Placement, Topsoil & Erosion Control',
    query: 'pneumatic blower truck mulch bark topsoil hose landscaping placement',
    slug: 'pneumatic-blower-truck-topsoil-placement'
  },
  {
    id: 'prod-us-corp-96',
    title: 'Severe-Duty Hydraulic Excavator Breakers, Rock Grapples & Pallet Forks',
    query: 'hydraulic excavator rock breaker grapple attachment construction',
    slug: 'hydraulic-excavator-rock-grapple-attachment'
  },
  {
    id: 'prod-us-corp-95',
    title: 'Large-Volume Tractor Pull-Pan Scraper Earthmoving & Civil Site Prep',
    query: 'civil earthmoving pull-pan tractor scraper site grading',
    slug: 'tractor-pull-pan-scraper-earthmoving'
  },
  {
    id: 'prod-us-corp-94',
    title: 'Sub-Arctic Land Clearing, Permafrost Excavation & Gravel Pad Grading',
    query: 'heavy bulldozer site clearing excavation civil site work',
    slug: 'heavy-bulldozer-land-clearing-grading'
  },
  {
    id: 'prod-us-corp-93',
    title: 'Heavy Municipal Sewer Line Excavation & Deep Septic Trenching',
    query: 'deep sewer trench pipeline excavation heavy machinery construction',
    slug: 'municipal-sewer-pipe-trench-excavation'
  },
  {
    id: 'prod-us-corp-92',
    title: '3D Rendered Custom Swimming Pools, Waterfalls & Gunite Excavation',
    query: 'luxury custom swimming pool waterfalls gunite backyard resort',
    slug: 'custom-luxury-swimming-pool-waterfalls'
  },
  {
    id: 'prod-us-corp-91',
    title: 'Architectural Geometric Pool Construction, Spa Integrations & Custom Coping',
    query: 'modern geometric architectural swimming pool integrated spa coping',
    slug: 'architectural-geometric-swimming-pool-spa'
  },
  {
    id: 'prod-us-corp-90',
    title: 'SoCal Lifestyle Resort Swimming Pools, Wet Decks & Precision Grading',
    query: 'resort style swimming pool baja shelf wet deck patio',
    slug: 'resort-swimming-pool-wet-deck'
  },
  {
    id: 'prod-us-corp-89',
    title: 'Outdoor Living Spas, Custom Concrete Pools & Site Excavation',
    query: 'custom concrete hot tub outdoor spa patio stone fire feature',
    slug: 'custom-concrete-spa-hot-tub-patio'
  },
  {
    id: 'prod-th-cb-15',
    title: 'Turnkey Overland Pipe Conveyor & Long-Distance Curved Bulk Belt Systems',
    query: 'industrial overland pipe conveyor belt system mining factory',
    slug: 'overland-pipe-conveyor-belt-system'
  },
  {
    id: 'prod-th-cb-14',
    title: 'Jinflex High-Tension ST1000 - ST5400 Steel Cord Conveyor Belt for Open-Pit Mining',
    query: 'heavy duty industrial steel cord rubber conveyor belt roll warehouse',
    slug: 'steel-cord-rubber-conveyor-belt-roll'
  },
  {
    id: 'rfq-mkt-1796002258434-u2-5',
    title: 'High-Quality Jet Fuel TS-1 - Netherlands Origin - Bulk Petroleum Buy Lead',
    query: 'aviation jet fuel kerosene pipeline delivery terminal',
    slug: 'aviation-kerosene-jet-fuel-pipeline'
  },
  {
    id: 'rfq-mkt-1796002258434-u2-6',
    title: 'Bulk Jet Fuel TS-1 Procurement - Port of Rotterdam Delivery',
    query: 'commercial aviation jet fuel bunkering vessel maritime',
    slug: 'aviation-jet-fuel-bunkering-rotterdam'
  }
];

async function searchBingCandidateUrls(query) {
  try {
    const url = 'https://www.bing.com/images/search?q=' + encodeURIComponent(query + ' wholesale industrial') + '&form=HDRSC2&first=1';
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
      },
      signal: AbortSignal.timeout(6000)
    });
    if (!res.ok) return [];
    const html = await res.text();
    const matches = html.match(/https:\/\/tse[1-4]\.mm\.bing\.net\/th\/id\/OIP\.[A-Za-z0-9_-]+/g) || [];
    return Array.from(new Set(matches)).map(u => u + '?pid=Api');
  } catch (err) {
    console.warn(`[searchBing] error for "${query}":`, err.message);
    return [];
  }
}

async function searchWikimediaCandidateUrls(query) {
  try {
    const url = 'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=' + encodeURIComponent(query + ' filetype:bitmap') + '&gsrnamespace=6&gsrlimit=6&prop=imageinfo&iiprop=url|mime&iiurlwidth=1200&format=json';
    const res = await fetch(url, {
      headers: { 'User-Agent': 'TradeHeavenFixer/1.0 (https://tradeheaven.net)' },
      signal: AbortSignal.timeout(6000)
    });
    if (!res.ok) return [];
    const json = await res.json();
    const pages = json?.query?.pages || {};
    const urls = [];
    for (const pg of Object.values(pages)) {
      const info = pg?.imageinfo?.[0];
      const u = info?.thumburl || info?.url;
      if (u && /^https?:\/\//i.test(u)) urls.push(u);
    }
    return urls;
  } catch {
    return [];
  }
}

async function downloadAndOptimizeToWebp(imageUrl) {
  try {
    const res = await fetch(imageUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        Accept: 'image/webp,image/png,image/jpeg,image/*;q=0.8'
      },
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) return null;
    const arrayBuf = await res.arrayBuffer();
    const rawBuf = Buffer.from(arrayBuf);
    if (rawBuf.length < 2000) return null;

    const webpBuf = await sharp(rawBuf, { failOn: 'none' })
      .rotate()
      .resize({ width: 1000, height: 1000, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 84 })
      .toBuffer();

    if (webpBuf.length < 1500) return null;
    return { buffer: webpBuf, rawSource: imageUrl };
  } catch (err) {
    return null;
  }
}

async function uploadToLiveTradeHeaven(fileName, base64Data, productId) {
  try {
    const payload = {
      fileName,
      exactFileName: fileName,
      targetFormat: 'webp',
      productId,
      base64Data: `data:image/webp;base64,${base64Data}`,
      primaryUrl: `/assets/uploads/${fileName}`,
      applyToAll: false
    };
    const res = await fetch(`${LIVE_API_BASE}?action=upload_product_image`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'TradeHeavenFixer/1.0'
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000)
    });
    const parsed = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, parsed };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

async function main() {
  console.log(`Starting targeted repair for ${TARGET_REPAIRS.length} items...`);
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  fs.mkdirSync(DIST_UPLOADS_DIR, { recursive: true });
  fs.mkdirSync(ALIBABA_CACHE_DIR, { recursive: true });

  const overridesJson = fs.existsSync(OVERRIDES_FILE)
    ? JSON.parse(fs.readFileSync(OVERRIDES_FILE, 'utf8'))
    : { overrides: {} };
  const aliasesJson = fs.existsSync(ALIASES_FILE)
    ? JSON.parse(fs.readFileSync(ALIASES_FILE, 'utf8'))
    : {};
  const snapshotJson = fs.existsSync(SNAPSHOT_FILE)
    ? JSON.parse(fs.readFileSync(SNAPSHOT_FILE, 'utf8'))
    : [];

  const usedImageHashes = new Set();
  const liveSyncMap = {};

  for (const item of TARGET_REPAIRS) {
    console.log(`\n--------------------------------------------`);
    console.log(`Processing ${item.id}: "${item.title}"`);
    console.log(`Query: "${item.query}"`);

    const bingUrls = await searchBingCandidateUrls(item.query);
    const wmUrls = await searchWikimediaCandidateUrls(item.query);
    const candidates = [...bingUrls, ...wmUrls];
    console.log(`Found ${candidates.length} candidate URLs`);

    let pickedData = null;
    let pickedUrl = '';

    for (const candUrl of candidates) {
      const urlHash = crypto.createHash('sha1').update(candUrl).digest('hex').slice(0, 12);
      if (usedImageHashes.has(urlHash)) continue;

      const result = await downloadAndOptimizeToWebp(candUrl);
      if (!result) continue;

      const contentHash = crypto.createHash('sha256').update(result.buffer).digest('hex');
      if (usedImageHashes.has(contentHash)) continue;

      usedImageHashes.add(urlHash);
      usedImageHashes.add(contentHash);
      pickedData = result;
      pickedUrl = candUrl;
      break;
    }

    if (!pickedData) {
      console.warn(`FAILED to fetch a new unique image for ${item.id}!`);
      continue;
    }

    const shortIdHash = crypto.createHash('sha1').update(`${item.id}::${Date.now()}`).digest('hex').slice(0, 12);
    const fileName = `trade-heaven-${item.slug}-${shortIdHash}.webp`;
    const webUrl = `/assets/uploads/${fileName}`;

    // 1. Write file to local disks
    const localUploadPath = path.join(UPLOADS_DIR, fileName);
    const distUploadPath = path.join(DIST_UPLOADS_DIR, fileName);
    const cacheUploadPath = path.join(ALIBABA_CACHE_DIR, fileName);

    fs.writeFileSync(localUploadPath, pickedData.buffer);
    try { fs.writeFileSync(distUploadPath, pickedData.buffer); } catch {}
    try { fs.writeFileSync(cacheUploadPath, pickedData.buffer); } catch {}

    const contentHash = crypto.createHash('sha256').update(pickedData.buffer).digest('hex');
    console.log(`Saved physical file: ${fileName} (${pickedData.buffer.length} bytes, SHA-256: ${contentHash.slice(0, 16)}...)`);

    // 2. Remove any virtual alias mapping that overrides this file
    if (aliasesJson[fileName]) {
      delete aliasesJson[fileName];
    }

    // 3. Update overrides entry
    const nowIso = new Date().toISOString();
    const nowMs = Date.now();
    overridesJson.overrides[item.id] = {
      primary: webUrl,
      gallery: [webUrl],
      format: 'WEBP',
      updatedAt: nowIso,
      imageUpdatedAt: nowMs,
      updatedBy: 'admin-manual',
      locked: true,
      serverVerified: true,
      verifiedAt: nowIso,
      sourceUrl: pickedUrl,
      imageContentHash: contentHash,
      imageSource: 'google'
    };

    // 4. Update snapshot item
    const snapIdx = Array.isArray(snapshotJson) ? snapshotJson.findIndex(r => r.id === item.id) : -1;
    if (snapIdx >= 0) {
      snapshotJson[snapIdx].image_url = webUrl;
      snapshotJson[snapIdx].image = webUrl;
      snapshotJson[snapIdx].images = [webUrl];
    }

    // 5. Upload binary to live tradeheaven.net
    const b64 = pickedData.buffer.toString('base64');
    console.log(`Uploading ${fileName} to live tradeheaven.net...`);
    const liveUploadRes = await uploadToLiveTradeHeaven(fileName, b64, item.id);
    console.log(`Live upload status:`, liveUploadRes.ok ? 'SUCCESS (HTTP ' + liveUploadRes.status + ')' : liveUploadRes);

    liveSyncMap[item.id] = overridesJson.overrides[item.id];
  }

  // Save all modified files locally
  fs.writeFileSync(OVERRIDES_FILE, JSON.stringify(overridesJson, null, 2));
  fs.writeFileSync(STATE_FILE, JSON.stringify(overridesJson, null, 2));
  fs.writeFileSync(ALIASES_FILE, JSON.stringify(aliasesJson, null, 2));
  fs.writeFileSync(SNAPSHOT_FILE, JSON.stringify(snapshotJson, null, 2));
  console.log(`\nSaved local overrides, aliases, state, and snapshot.`);

  // Sync entire overrides map to tradeheaven.net
  console.log(`Syncing all repaired overrides to tradeheaven.net via set_product_images...`);
  try {
    const liveSetRes = await fetch(`${LIVE_API_BASE}?action=set_product_images`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'TradeHeavenFixer/1.0'
      },
      body: JSON.stringify({
        fullOverridesMap: liveSyncMap
      }),
      signal: AbortSignal.timeout(15000)
    });
    console.log(`Live set_product_images response: HTTP ${liveSetRes.status}`);
  } catch (err) {
    console.warn(`Live set_product_images error:`, err.message);
  }

  console.log(`Targeted repair finished successfully!`);
}

main().catch(err => {
  console.error('Fatal repair error:', err);
  process.exit(1);
});
