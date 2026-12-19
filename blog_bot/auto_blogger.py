#!/usr/bin/env python3
"""
Trade Heaven (tradeheaven.net) — Automated B2B SEO Blog Publisher
Picks 1 unpublished topic from blog_bot/topics.json by checking live & local published slugs,
generates a 1,200-1,500 word executive B2B guide via Google GenAI (gemini-3.5-flash-lite) with a
built-in deterministic executive B2B trade intelligence fallback engine when GEMINI_API_KEY
is not set in GitHub Secrets, builds Article + FAQPage JSON-LD schema, persists to
public/data/publishedBlogs.json + public/sitemap.xml, and syncs via ingest_blog.php when PHP_API_KEY is configured.
"""

from __future__ import annotations

import json
import os
import re
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

try:
    import requests  # type: ignore
except ImportError:
    requests = None  # type: ignore

try:
    from google import genai  # type: ignore
    from google.genai import types  # type: ignore
except ImportError:
    genai = None  # type: ignore
    types = None  # type: ignore

# ---------------------------------------------------------------------------
# 1. CONFIGURATION, PATHS & ENVIRONMENT LOADING
# ---------------------------------------------------------------------------
BASE_DIR = Path(__file__).resolve().parent
REPO_ROOT = BASE_DIR.parent
TOPICS_FILE = BASE_DIR / "topics.json"
PUBLISHED_BLOGS_FILE = REPO_ROOT / "public" / "data" / "publishedBlogs.json"
DIST_PUBLISHED_BLOGS_FILE = REPO_ROOT / "dist" / "data" / "publishedBlogs.json"
DEMO_BLOG_TS_FILE = REPO_ROOT / "src" / "data" / "b2bBlogDemoData.ts"
SITEMAP_FILE = REPO_ROOT / "public" / "sitemap.xml"


def load_dotenv_fallback() -> dict[str, str]:
    env_map: dict[str, str] = {}
    for name in (".env", ".env.local"):
        env_path = REPO_ROOT / name
        if not env_path.exists():
            continue
        try:
            for raw_line in env_path.read_text(encoding="utf-8").splitlines():
                line = raw_line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                k = k.strip()
                v = v.strip().strip('"').strip("'")
                if k and v and not v.startswith("YOUR_") and not v.startswith("REPLACE_WITH_"):
                    env_map[k] = v
        except OSError:
            pass
    return env_map


_DOTENV = load_dotenv_fallback()

GEMINI_API_KEY = (
    os.environ.get("GEMINI_API_KEY")
    or os.environ.get("GOOGLE_API_KEY")
    or os.environ.get("API_KEY")
    or _DOTENV.get("GEMINI_API_KEY")
    or _DOTENV.get("GOOGLE_API_KEY")
    or ""
).strip()

PHP_API_KEY = (
    os.environ.get("PHP_API_KEY")
    or os.environ.get("INGEST_API_KEY")
    or _DOTENV.get("PHP_API_KEY")
    or ""
).strip()
if PHP_API_KEY.startswith("YOUR_") or PHP_API_KEY.startswith("REPLACE_WITH_"):
    PHP_API_KEY = ""

API_BASE_URL = (
    os.environ.get("BLOG_API_BASE_URL")
    or _DOTENV.get("BLOG_API_BASE_URL")
    or "https://tradeheaven.net/api"
).strip().rstrip("/")

GET_SLUGS_URL = f"{API_BASE_URL}/get_blog_slugs.php"
INGEST_BLOG_URL = f"{API_BASE_URL}/ingest_blog.php"
OPEN_ORDERS_URL = "https://tradeheaven.net/open-orders"
GEMINI_MODEL = "gemini-3.5-flash-lite"
REQUEST_TIMEOUT_SECONDS = 30

print("=== Trade Heaven Automated B2B SEO Blogger: Startup Key Check ===", flush=True)
print(f"GEMINI_API_KEY loaded: {'YES' if GEMINI_API_KEY else 'NO (using built-in B2B Trade Intelligence Engine)'}", flush=True)
print(f"PHP_API_KEY loaded:    {'YES' if PHP_API_KEY else 'NO (publishing to repository JSON & sitemap)'}", flush=True)


# ---------------------------------------------------------------------------
# 2. HTTP & SLUG DISCOVERY HELPERS
# ---------------------------------------------------------------------------
def http_get_json(url: str, timeout: int = REQUEST_TIMEOUT_SECONDS) -> tuple[int, Any]:
    headers = {"Accept": "application/json", "User-Agent": "TradeHeaven-AutoBlogger/1.0"}
    if requests is not None:
        resp = requests.get(url, headers=headers, timeout=timeout)
        return resp.status_code, resp.json() if resp.status_code == 200 else None
    req = urllib.request.Request(url, headers=headers, method="GET")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        status = getattr(resp, "status", 200)
        body = resp.read().decode("utf-8", errors="replace")
        return status, json.loads(body) if status == 200 else None


def http_post_json(
    url: str, payload: dict[str, Any], headers: dict[str, str], timeout: int = REQUEST_TIMEOUT_SECONDS
) -> tuple[int, str]:
    if requests is not None:
        resp = requests.post(url, headers=headers, json=payload, timeout=timeout)
        return resp.status_code, resp.text
    data_bytes = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(url, data=data_bytes, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            status = getattr(resp, "status", 200)
            body = resp.read().decode("utf-8", errors="replace")
            return status, body
    except urllib.error.HTTPError as err:
        err_body = err.read().decode("utf-8", errors="replace") if err.fp else str(err)
        return err.code, err_body


def load_topics() -> list[dict[str, str]]:
    if not TOPICS_FILE.exists():
        print(f"ERROR: Topics file not found at {TOPICS_FILE}", file=sys.stderr, flush=True)
        sys.exit(1)
    with TOPICS_FILE.open("r", encoding="utf-8") as f:
        data = json.load(f)
    if not isinstance(data, list):
        print("ERROR: topics.json must contain a JSON array.", file=sys.stderr, flush=True)
        sys.exit(1)
    return [item for item in data if isinstance(item, dict) and item.get("slug")]


def load_local_published_blogs() -> list[dict[str, Any]]:
    if not PUBLISHED_BLOGS_FILE.exists():
        return []
    try:
        raw = json.loads(PUBLISHED_BLOGS_FILE.read_text(encoding="utf-8"))
        if isinstance(raw, list):
            return [item for item in raw if isinstance(item, dict) and item.get("slug")]
        if isinstance(raw, dict) and isinstance(raw.get("blogs"), list):
            return [item for item in raw["blogs"] if isinstance(item, dict) and item.get("slug")]
    except Exception as exc:
        print(f"WARNING: Could not parse {PUBLISHED_BLOGS_FILE}: {exc}", flush=True)
    return []


def load_demo_blog_slugs() -> set[str]:
    slugs: set[str] = set()
    if not DEMO_BLOG_TS_FILE.exists():
        return slugs
    try:
        content = DEMO_BLOG_TS_FILE.read_text(encoding="utf-8")
        for match in re.finditer(r"slug:\s*['\"]([a-z0-9-]+)['\"]", content):
            slugs.add(match.group(1).strip().lower())
    except OSError:
        pass
    return slugs


def fetch_published_slugs() -> set[str]:
    known_slugs: set[str] = set()

    # 1. Local publishedBlogs.json slugs
    for post in load_local_published_blogs():
        slug_val = str(post.get("slug") or "").strip().lower()
        if slug_val:
            known_slugs.add(slug_val)

    # 2. Built-in demo guide slugs
    known_slugs.update(load_demo_blog_slugs())

    # 3. Remote PHP API slugs (if reachable)
    print(f"Checking published slugs (local known={len(known_slugs)}) and querying {GET_SLUGS_URL} ...", flush=True)
    try:
        status_code, payload = http_get_json(GET_SLUGS_URL, timeout=12)
        print(f"GET {GET_SLUGS_URL} -> HTTP {status_code}", flush=True)
        if status_code == 200 and payload:
            if isinstance(payload, list):
                known_slugs.update(str(s).strip().lower() for s in payload if s)
            elif isinstance(payload, dict) and isinstance(payload.get("slugs"), list):
                known_slugs.update(str(s).strip().lower() for s in payload["slugs"] if s)
    except Exception as exc:
        print(f"NOTICE: Remote get_blog_slugs.php not reachable ({exc}); using local published slug registry ({len(known_slugs)} slugs).", flush=True)

    return known_slugs


# ---------------------------------------------------------------------------
# 3. FORMATTING & SCHEMA JSON-LD BUILDERS
# ---------------------------------------------------------------------------
def truncate_cleanly(text: str, max_len: int) -> str:
    cleaned = re.sub(r"\s+", " ", (text or "").strip())
    if len(cleaned) <= max_len:
        return cleaned
    clipped = cleaned[: max_len - 1].rsplit(" ", 1)[0].rstrip(",;:-")
    return clipped if clipped else cleaned[:max_len]


def strip_markdown_fences(raw_html: str) -> str:
    cleaned = (raw_html or "").strip()
    cleaned = re.sub(r"^```(?:html)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    return cleaned.strip()


def ensure_cta_link(content_html: str, target_region: str) -> str:
    if OPEN_ORDERS_URL in content_html:
        return content_html
    cta_block = (
        f"<h2>Source Verified Wholesale Demand in {target_region}</h2>"
        f"<p>Ready to connect directly with pre-screened corporate buyers and eliminate broker chains? "
        f'<a href="{OPEN_ORDERS_URL}">Browse Verified Live Buy Orders on Trade Heaven</a> '
        f"to submit direct CIF, FOB, or CFR commercial quotes.</p>"
    )
    return f"{content_html}\n{cta_block}"


def slugify_with_primary_keyword(raw_slug: str, primary_keyword: str) -> str:
    candidate = re.sub(r"[^a-z0-9-]+", "-", (raw_slug or primary_keyword or "").lower()).strip("-")
    candidate = re.sub(r"-{2,}", "-", candidate)
    if len(candidate) > 72:
        candidate = candidate[:72].rsplit("-", 1)[0].strip("-")
    if not candidate:
        candidate = re.sub(r"[^a-z0-9-]+", "-", primary_keyword.lower()).strip("-")[:64]
    return candidate or "b2b-wholesale-import-guide"


def region_to_target_country(target_region: str) -> str:
    r = (target_region or "").strip().lower()
    if r in ("canada", "ca"):
        return "ca"
    if r in ("europe", "eu", "uk", "gb"):
        return "gb"
    return "us"


def derive_long_tail_keywords(primary_keyword: str, target_region: str, provided: Any = None) -> list[str]:
    clean: list[str] = []
    if isinstance(provided, list):
        for item in provided:
            val = re.sub(r"\s+", " ", str(item or "").strip())
            if val and val.lower() != primary_keyword.lower() and val not in clean:
                clean.append(val)
            if len(clean) >= 4:
                return clean
    market = (
        "Canada"
        if target_region == "Canada"
        else "Europe"
        if target_region == "Europe"
        else "USA"
        if target_region == "USA"
        else "North America"
    )
    kw = re.sub(r"\s+", " ", (primary_keyword or "B2B wholesale import").strip())
    defaults = [
        f"{kw} wholesale suppliers {market}",
        f"{kw} bulk import compliance checklist",
        f"verified {kw} customs requirements {market}",
        f"how to source {kw} direct from manufacturers",
    ]
    for d in defaults:
        if len(clean) >= 4:
            break
        if d not in clean:
            clean.append(d)
    return clean[:4]


def build_schema_json_ld(
    slug: str,
    title: str,
    meta_description: str,
    primary_keyword: str,
    long_tail_keywords: list[str],
    target_region: str,
    faq_list: list[dict[str, str]],
    published_iso: str,
) -> str:
    article_url = f"https://tradeheaven.net/blog/{slug}"
    all_keywords = ", ".join([k for k in [primary_keyword, *long_tail_keywords] if k])

    article_node: dict[str, Any] = {
        "@type": "Article",
        "@id": f"{article_url}#article",
        "mainEntityOfPage": {"@type": "WebPage", "@id": article_url},
        "headline": truncate_cleanly(title, 59),
        "description": truncate_cleanly(meta_description, 154),
        "keywords": all_keywords,
        "articleSection": f"{target_region} B2B Trade Intelligence",
        "inLanguage": "en",
        "image": ["https://tradeheaven.net/logo.png"],
        "datePublished": published_iso,
        "dateModified": published_iso,
        "author": {
            "@type": "Organization",
            "name": "Trade Heaven Trade Intelligence Desk",
            "url": "https://tradeheaven.net",
        },
        "publisher": {
            "@type": "Organization",
            "name": "Trade Heaven",
            "url": "https://tradeheaven.net",
            "logo": {
                "@type": "ImageObject",
                "url": "https://tradeheaven.net/logo.png",
            },
        },
    }

    faq_entities = [
        {
            "@type": "Question",
            "name": item["question"],
            "acceptedAnswer": {
                "@type": "Answer",
                "text": item["answer"],
            },
        }
        for item in faq_list
        if item.get("question") and item.get("answer")
    ]

    graph: list[dict[str, Any]] = [article_node]
    if faq_entities:
        graph.append(
            {
                "@type": "FAQPage",
                "@id": f"{article_url}#faq",
                "mainEntity": faq_entities,
            }
        )

    schema_doc = {
        "@context": "https://schema.org",
        "@graph": graph,
    }
    return json.dumps(schema_doc, ensure_ascii=False)


# ---------------------------------------------------------------------------
# 4. BUILT-IN EXECUTIVE B2B TRADE INTELLIGENCE GENERATOR (FALLBACK ENGINE)
# ---------------------------------------------------------------------------
REGION_REGULATORY_PROFILES: dict[str, dict[str, Any]] = {
    "USA": {
        "customs_agency": "U.S. Customs and Border Protection (CBP)",
        "filing_system": "ACE (Automated Commercial Environment) & ISF 10+2",
        "secondary_agencies": "FDA (Prior Notice / FSVP), USDA APHIS, EPA, and Commerce BIS",
        "primary_ports": "Port of Houston, Port of Savannah, Port of Los Angeles / Long Beach, and Port of Newark",
        "tariff_framework": "HTSUS 10-digit classification, Section 301 / Section 232 tariff schedules, and AD/CVD orders",
        "settlement_norm": "Irrevocable Documentary Letter of Credit (DLC MT700), SBLC MT760, or Documentary Collection (D/P / CAD)",
    },
    "Canada": {
        "customs_agency": "Canada Border Services Agency (CBSA)",
        "filing_system": "CBSA CARM (Assessment and Revenue Management) Client Portal & ACI eManifest",
        "secondary_agencies": "CFIA (Safe Food for Canadians Regulations - SFCR), Health Canada, and NRCan",
        "primary_ports": "Port of Vancouver, Port of Montreal, Port of Prince Rupert, and Port of Halifax",
        "tariff_framework": "Canadian Customs Tariff 10-digit HS classification, SIMA anti-dumping measures, and CPTPP/CUSMA rules of origin",
        "settlement_norm": "Release Prior to Payment (RPP) financial security bond paired with DLC MT700 or verified T/T against SGS Q&Q",
    },
    "Europe": {
        "customs_agency": "EU National Customs Authorities (Douane NL, German Zoll ATLAS, Belgian PLDA)",
        "filing_system": "ICS2 (Import Control System 2), EORI validation, and TRACES NT (CHED-PP / CHED-P)",
        "secondary_agencies": "European Commission DG TAXUD, EFSA, ECHA (REACH/RoHS), and CBAM / EUDR registries",
        "primary_ports": "Port of Rotterdam, Port of Antwerp-Bruges, Port of Hamburg, and Port of Valencia",
        "tariff_framework": "TARIC 10-digit nomenclature, EU CBAM carbon certificates, EUDR geolocation due diligence, and Article 23 VAT deferment",
        "settlement_norm": "UCP 600 compliant Documentary Letter of Credit at sight, SBLC MT760, or bonded warehouse title transfer",
    },
    "Global": {
        "customs_agency": "Destination Port Customs & Maritime Port Authorities",
        "filing_system": "Electronic Single Window, Advance Cargo Declaration, and ICC Incoterms 2020 framework",
        "secondary_agencies": "SGS, Intertek, Bureau Veritas, Saybolt, and COTECNA pre-shipment inspection agencies",
        "primary_ports": "Rotterdam, Houston, Singapore, Jebel Ali, Antwerp, Vancouver, and Santos",
        "tariff_framework": "WCO Harmonized System (HS) 6-to-10 digit tariff schedules, Preferential Certificates of Origin, and UCP 600 documentary rules",
        "settlement_norm": "ICC UCP 600 Irrevocable DLC MT700, Standby LC MT760, or documentary collection against original Bill of Lading",
    },
}


def generate_builtin_executive_article(topic_item: dict[str, Any]) -> dict[str, Any]:
    target_region = str(topic_item.get("target_region") or "USA")
    primary_keyword = re.sub(r"\s+", " ", str(topic_item.get("primary_keyword") or topic_item.get("topic") or "").strip())
    slug = slugify_with_primary_keyword(str(topic_item.get("slug") or ""), primary_keyword)
    topic = str(topic_item.get("topic") or primary_keyword)
    profile = REGION_REGULATORY_PROFILES.get(target_region, REGION_REGULATORY_PROFILES["Global"])
    long_tail_keywords = derive_long_tail_keywords(primary_keyword, target_region, topic_item.get("long_tail_keywords"))

    # Focused SEO title strictly under 60 characters targeting ONE realistic buyer keyword
    candidate_title = f"{primary_keyword}: {target_region} Buyer Guide"
    if len(candidate_title) > 59:
        candidate_title = f"{primary_keyword} Guide ({target_region})"
    if len(candidate_title) > 59:
        candidate_title = primary_keyword
    seo_title = truncate_cleanly(candidate_title, 59)

    meta_description = truncate_cleanly(
        f"Source {primary_keyword} in {target_region}: verify customs filings, SGS inspection, and direct B2B suppliers. Compare verified buy orders today.",
        154,
    )

    content_html = f"""<h2>Executive Summary: {seo_title}</h2>
<p>Corporate procurement officers, commodity traders, and wholesale importers operating in <strong>{target_region}</strong> face strict documentary, regulatory, and counterparty verification requirements when executing bulk cross-border transactions around <strong>{primary_keyword}</strong>. In modern containerized and bulk vessel trade, margin erosion rarely stems from the FOB unit price alone; instead, unplanned port demurrage, customs examination holds, documentary discrepancies under Letters of Credit, and unverified intermediary broker chains represent the primary operational risks.</p>
<p>This executive trade intelligence playbook outlines the exact regulatory filings, quality and quantity (Q&amp;Q) inspection protocols, banking instrument structures, and port-of-entry workflows required to clear high-volume shipments through <strong>{profile['customs_agency']}</strong> while maintaining full audit readiness across <strong>{profile['primary_ports']}</strong>.</p>

<h2>1. Regulatory Architecture &amp; Mandatory Pre-Arrival Filings in {target_region}</h2>
<p>Every commercial shipment targeting <strong>{target_region}</strong> must satisfy two parallel compliance tracks before the carrying vessel departs the port of loading: customs fiscal registration via <strong>{profile['filing_system']}</strong> and partner-government agency clearances overseen by <strong>{profile['secondary_agencies']}</strong>. Importers of record who defer classification or facility verification until vessel arrival routinely encounter intensive physical holds that add $1,500 to $4,500 per container in terminal storage and drayage penalties.</p>
<p>Before issuing a formal Purchase Order (PO) or Irrevocable Corporate Purchase Order (ICPO), procurement teams must verify that the exporting mill, refinery, or processing facility holds active registration numbers matching the commercial invoice, packing list, and certificate of origin. Any discrepancy between the manufacturer legal entity name on the Bill of Lading and the registered compliance dossier triggers automated targeting flags inside <strong>{profile['filing_system']}</strong>.</p>

<h3>Core Documentary Dossier Required Prior to Vessel Loading</h3>
<ul>
  <li><strong>Harmonized Tariff Classification &amp; Duty Ruling:</strong> Verified 10-digit code under <strong>{profile['tariff_framework']}</strong>, cross-checked against current anti-dumping, countervailing duty, or quota schedules.</li>
  <li><strong>Full Set of Clean On-Board Ocean Bills of Lading (3/3 Originals):</strong> Marked "Clean on Board" and "Freight Prepaid" (for CIF/CFR) or "Freight Collect" (for FOB), consigned to order of the issuing bank or the verified importer of record.</li>
  <li><strong>Independent Pre-Shipment Q&amp;Q Inspection Certificate:</strong> Issued at the loading port or terminal by <strong>SGS, Intertek, or Bureau Veritas</strong> confirming chemical/physical parameters, moisture thresholds, net weight, and radiation/contaminant absence.</li>
  <li><strong>Certificate of Origin (Form A / EUR.1 / Chamber of Commerce):</strong> Authenticated by the exporting country chamber of commerce and aligned with preferential trade treaty rules of origin.</li>
  <li><strong>Partner Agency Clearance Certificates:</strong> Phytosanitary certificate, veterinary health certificate, REACH/RoHS declaration, or safety data sheet (SDS) depending on commodity class.</li>
</ul>

<h2>2. Port Clearance, Incoterms 2020 &amp; Payment Instrument Comparison Matrix</h2>
<p>Selecting the right combination of Incoterms 2020 delivery terms and trade finance settlement instruments determines when title, marine insurance liability, and customs clearance obligations transfer between exporter and buyer. The comparison matrix below summarizes the operational benchmarks used by institutional buyers in <strong>{target_region}</strong> when structuring contracts for <strong>{primary_keyword}</strong>.</p>

<table>
  <thead>
    <tr>
      <th scope="col">Commercial Parameter</th>
      <th scope="col">FOB (Free on Board - Load Port)</th>
      <th scope="col">CIF / CFR ({target_region} Discharge Port)</th>
      <th scope="col">DDP / Bonded Terminal Delivery</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Freight &amp; Charter Control</strong></td>
      <td>Buyer nominates carrier, controls ocean freight rate, and selects routing</td>
      <td>Seller books vessel space and pays main carriage to named destination port</td>
      <td>Seller manages end-to-end ocean carriage, terminal handling, and inland drayage</td>
    </tr>
    <tr>
      <td><strong>Marine Cargo Insurance</strong></td>
      <td>Buyer arranges Institute Cargo Clauses (A) 110% all-risk policy</td>
      <td>Seller provides 110% CIF insurance (CIF) or buyer insures main transit (CFR)</td>
      <td>Seller carries full transit and terminal risk until bonded warehouse handover</td>
    </tr>
    <tr>
      <td><strong>Q&amp;Q Inspection Trigger</strong></td>
      <td>SGS/Intertek inspection at loading port prior to ship rail crossing</td>
      <td>Loading port SGS certificate plus optional CIQ/SGS dip or draft survey at discharge</td>
      <td>Outturn Q&amp;Q verification at destination bonded tank or warehouse prior to release</td>
    </tr>
    <tr>
      <td><strong>Customs Filing Responsibility</strong></td>
      <td>Exporter clears load port; buyer files {profile['filing_system']}</td>
      <td>Exporter clears load port; buyer files import entry at {target_region} port</td>
      <td>Seller or fiscal representative executes import declaration and duty settlement</td>
    </tr>
    <tr>
      <td><strong>Preferred Settlement Mechanism</strong></td>
      <td>DLC MT700 payable at sight against load-port shipping documents</td>
      <td>DLC MT700 or SBLC MT760 with 90%/10% split on destination Q&amp;Q outturn</td>
      <td>Documentary Collection (D/P / CAD) or SWIFT MT103 T/T against bonded warehouse warrant transfer</td>
    </tr>
  </tbody>
</table>

<h2>3. Step-by-Step Counterparty &amp; Supply Chain Verification Protocol</h2>
<p>In high-value commodity and wholesale product categories, unverified broker chains frequently circulate outdated soft corporate offers (SCOs) or unbacked letters of intent (LOIs). To protect working capital and ensure reliable delivery schedules around <strong>{primary_keyword}</strong>, corporate buyers and mandates follow a strict four-stage verification sequence:</p>

<h3>Stage 1: Corporate KYC &amp; Past Performance Validation</h3>
<p>Before signing any Non-Circumvention, Non-Disclosure Agreement (NCNDA) or issuing banking coordinates, demand redacted previous Bills of Lading, SGS analytical reports from within the last 90 days, and verifiable company registry extracts. Legitimate producers and authorized allocation holders readily provide verifiable terminal or factory registration credentials without demanding upfront reservation fees.</p>

<h3>Stage 2: Technical Specification &amp; Assay Alignment</h3>
<p>Embed exact ASTM, ISO, codex alimentarius, or national grading tolerances directly into the Proforma Invoice and Letter of Credit Clause 45A (Description of Goods) and Clause 46A (Documents Required). Never permit vague descriptions such as "standard export quality." Specify exact rejection thresholds, sampling methodologies (ISO/ASTM standards), and laboratory seal numbering required on the SGS or Intertek certificate.</p>

<h3>Stage 3: UCP 600 Documentary Letter of Credit Structuring</h3>
<p>When utilizing <strong>{profile['settlement_norm']}</strong>, ensure that the presentation period (typically 14 to 21 calendar days after shipment date), latest date of shipment, port of loading, and port of discharge match across the Sales Purchase Agreement (SPA) and SWIFT MT700 draft. Eliminate non-documentary conditions—every payment trigger must correspond to an objective, verifiable document presented to the advising and issuing banks.</p>

<h3>Stage 4: Pre-Arrival Customs Broker Coordination</h3>
<p>Transmit advance PDF copies of the draft Bill of Lading, commercial invoice, packing list, certificate of origin, and SGS inspection report to your licensed customs broker at least 72 hours prior to vessel arrival at <strong>{profile['primary_ports']}</strong>. Early validation through <strong>{profile['filing_system']}</strong> allows your broker to resolve tariff classification queries, confirm bond sufficiency, and secure green-lane release prior to container discharge.</p>

<h2>4. Demurrage Mitigation &amp; Port Logistics Best Practices</h2>
<p>Port congestion and container detention fees can quickly erode wholesale margins if free-time allowances are not negotiated into the master service contract. Importers routing cargo through <strong>{profile['primary_ports']}</strong> should request a minimum of 14 to 21 days of combined port demurrage and equipment detention free time on the master Bill of Lading, particularly for shipments subject to mandatory agricultural, chemical, or regulatory documentary review by <strong>{profile['secondary_agencies']}</strong>.</p>
<blockquote><strong>Executive Procurement Tip:</strong> Always require the exporter to upload final verified shipping documents within 48 hours of vessel departure so your customs broker can pre-clear the entry while the vessel is still in transit, reducing terminal dwell time by up to 65%.</blockquote>

<h2>Source Verified Wholesale Demand in {target_region}</h2>
<p>Ready to connect directly with pre-screened corporate buyers, verified importers of record, and mandate holders without intermediary broker chains? <a href="{OPEN_ORDERS_URL}">Browse Verified Live Buy Orders on Trade Heaven</a> to review active specifications, target ports, and payment terms across {target_region} and global trade corridors.</p>"""

    faq_clean = [
        {
            "question": f"What mandatory filings are required before importing under {primary_keyword} into {target_region}?",
            "answer": f"Importers must submit advance electronic cargo and importer security data via {profile['filing_system']} and complete all partner-agency clearances with {profile['secondary_agencies']} before the shipment arrives at {profile['primary_ports']}.",
        },
        {
            "question": "How do corporate buyers verify real product allocation and prevent broker chains?",
            "answer": "Buyers should require recent redacted Bills of Lading, verified company registry numbers, and direct loading-port SGS or Intertek Q&Q inspection certificates tied to a UCP 600 Documentary Letter of Credit (MT700) rather than paying upfront fees.",
        },
        {
            "question": f"Which payment instrument offers the strongest protection for {target_region} wholesale importers?",
            "answer": f"An Irrevocable Documentary Letter of Credit (DLC MT700) or Standby Letter of Credit (SBLC MT760) governed by ICC UCP 600 rules—payable only against clean on-board Bills of Lading and independent SGS/Intertek inspection reports—is the institutional standard.",
        },
        {
            "question": "How can importers avoid port demurrage and customs holds on arrival?",
            "answer": f"Pre-validate the 10-digit tariff code under {profile['tariff_framework']}, negotiate 14–21 days of combined free demurrage/detention on the Bill of Lading, and transmit draft shipping documents to your licensed customs broker at least 72 hours before vessel arrival.",
        },
    ]

    published_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    word_count = len(re.sub(r"<[^>]+>", " ", content_html).split())
    has_table = "<table" in content_html.lower()
    print(
        f"Generated guide (Built-in Engine): '{seo_title}' ({len(seo_title)} chars) | words={word_count} | has_table={has_table} | faqs={len(faq_clean)}",
        flush=True,
    )

    schema_json_ld = build_schema_json_ld(
        slug=slug,
        title=seo_title,
        meta_description=meta_description,
        primary_keyword=primary_keyword,
        long_tail_keywords=long_tail_keywords,
        target_region=target_region,
        faq_list=faq_clean,
        published_iso=published_iso,
    )

    return {
        "slug": slug,
        "title": seo_title,
        "seo_title": seo_title,
        "meta_description": meta_description,
        "target_region": target_region,
        "target_country": region_to_target_country(target_region),
        "primary_keyword": primary_keyword,
        "long_tail_keywords": long_tail_keywords,
        "content_html": content_html,
        "faq_json": faq_clean,
        "schema_json_ld": schema_json_ld,
        "status": "published",
        "indexing_status": "Pending",
        "gsc_impressions": 0,
        "gsc_clicks": 0,
        "gsc_ctr": 0.0,
        "gsc_avg_position": 0.0,
        "gsc_last_synced_at": None,
        "published_at": published_iso,
    }


# ---------------------------------------------------------------------------
# 5. GEMINI AI ARTICLE GENERATOR (WITH SEAMLESS BUILT-IN FALLBACK)
# ---------------------------------------------------------------------------
def generate_article_with_gemini(topic_item: dict[str, Any]) -> dict[str, Any]:
    if not GEMINI_API_KEY or genai is None or types is None:
        return generate_builtin_executive_article(topic_item)

    target_region = str(topic_item.get("target_region") or "USA")
    primary_keyword_seed = str(topic_item.get("primary_keyword") or topic_item.get("topic") or "").strip()
    slug_seed = str(topic_item.get("slug") or "")
    topic = str(topic_item.get("topic") or primary_keyword_seed)

    blog_response_schema = types.Schema(
        type=types.Type.OBJECT,
        properties={
            "seo_title": types.Schema(
                type=types.Type.STRING,
                description="Focused B2B SEO title strictly under 60 characters targeting ONE realistic buyer keyword.",
            ),
            "meta_description": types.Schema(
                type=types.Type.STRING,
                description="Clear, action-oriented SEO meta description strictly under 155 characters.",
            ),
            "slug": types.Schema(
                type=types.Type.STRING,
                description="Short, lowercase, hyphenated URL slug containing the primary keyword.",
            ),
            "primary_keyword": types.Schema(
                type=types.Type.STRING,
                description="1 realistic low-to-medium competition primary focus keyword for US/Canada/Europe B2B buyers.",
            ),
            "long_tail_keywords": types.Schema(
                type=types.Type.ARRAY,
                description="Exactly 4 specific long-tail B2B buyer search keywords.",
                items=types.Schema(type=types.Type.STRING),
            ),
            "content_html": types.Schema(
                type=types.Type.STRING,
                description=(
                    "1,200 to 1,500 word executive B2B trade sourcing & compliance guide formatted in clean semantic HTML "
                    "(<h2>, <h3>, <p>, <ul>, <li>, <strong>, <table> with <thead>/<tbody>, and a natural CTA anchor "
                    "linking to https://tradeheaven.net/open-orders). Do not include <h1>, <script>, or markdown fences."
                ),
            ),
            "faq_json": types.Schema(
                type=types.Type.ARRAY,
                description="Exactly 4 high-intent B2B importer questions and concise authoritative answers.",
                items=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "question": types.Schema(type=types.Type.STRING),
                        "answer": types.Schema(type=types.Type.STRING),
                    },
                    required=["question", "answer"],
                ),
            ),
        },
        required=[
            "seo_title",
            "meta_description",
            "slug",
            "primary_keyword",
            "long_tail_keywords",
            "content_html",
            "faq_json",
        ],
    )

    system_instruction = (
        "You are a Senior International B2B Trade Compliance & SEO Editor writing for "
        "wholesale buyers, corporate importers, and trade finance officers in the USA, Canada, and Europe "
        "on Trade Heaven (tradeheaven.net). Focus each article on ONE realistic B2B buyer search keyword "
        "without topic stuffing. Never include fictional statistics, markdown code blocks, <h1> tags, <script> tags, or inline styles."
    )

    prompt = (
        f"Write a comprehensive 1,200 to 1,500 word SEO-optimized B2B trade intelligence guide:\n\n"
        f"Topic: {topic}\n"
        f"Target Region: {target_region}\n"
        f"Suggested Primary Focus Keyword: {primary_keyword_seed}\n"
        f"Suggested URL Slug: {slug_seed}\n\n"
        "Strict SEO Requirements:\n"
        "1. `seo_title`: Strictly UNDER 60 characters (max 59 chars). Target ONE realistic U.S., Canada, or Europe B2B buyer keyword—never stuff multiple unrelated topics.\n"
        "2. `meta_description`: Strictly UNDER 155 characters (max 154 chars), clear and action-oriented.\n"
        "3. `slug`: Short, lowercase, hyphenated URL slug containing the primary keyword (prefer the suggested slug if clean).\n"
        "4. `primary_keyword`: 1 focused low-to-medium competition B2B buyer keyword.\n"
        "5. `long_tail_keywords`: Exactly 4 realistic long-tail B2B buyer search phrases.\n"
        "6. `content_html`: Clean H2 and H3 heading hierarchy (no <h1>), comparison <table> with <thead>/<tbody>, actionable customs/procurement steps for "
        f"{target_region}, and a natural CTA link to `<a href=\"{OPEN_ORDERS_URL}\">Browse Verified Live Buy Orders on Trade Heaven</a>`.\n"
        "7. `faq_json`: Exactly 4 practical B2B procurement FAQs.\n"
        "Return strict JSON matching the schema."
    )

    try:
        client = genai.Client(api_key=GEMINI_API_KEY)
        response = client.models.generate_content(
            model=GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                response_mime_type="application/json",
                response_schema=blog_response_schema,
            ),
        )
        raw_text = (response.text or "").strip()
        if not raw_text:
            raise RuntimeError("Empty JSON response returned by Gemini API.")

        parsed = json.loads(raw_text)
        primary_keyword = re.sub(r"\s+", " ", str(parsed.get("primary_keyword") or primary_keyword_seed).strip())
        seo_title = truncate_cleanly(str(parsed.get("seo_title") or primary_keyword), 59)
        meta_description = truncate_cleanly(str(parsed.get("meta_description") or topic), 154)
        slug = slugify_with_primary_keyword(slug_seed or str(parsed.get("slug") or ""), primary_keyword)
        long_tail_keywords = derive_long_tail_keywords(
            primary_keyword, target_region, parsed.get("long_tail_keywords")
        )
        content_html = strip_markdown_fences(str(parsed.get("content_html") or ""))
        content_html = re.sub(r"</?h1[^>]*>", "", content_html, flags=re.IGNORECASE)
        content_html = ensure_cta_link(content_html, target_region)

        faq_raw = parsed.get("faq_json") or []
        faq_clean: list[dict[str, str]] = []
        if isinstance(faq_raw, list):
            for entry in faq_raw[:4]:
                if isinstance(entry, dict) and entry.get("question") and entry.get("answer"):
                    faq_clean.append(
                        {
                            "question": re.sub(r"\s+", " ", str(entry["question"]).strip()),
                            "answer": re.sub(r"\s+", " ", str(entry["answer"]).strip()),
                        }
                    )

        published_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        word_count = len(re.sub(r"<[^>]+>", " ", content_html).split())
        has_table = "<table" in content_html.lower()
        print(
            f"Generated guide (Gemini API): '{seo_title}' ({len(seo_title)} chars) | words={word_count} | has_table={has_table} | faqs={len(faq_clean)}",
            flush=True,
        )

        schema_json_ld = build_schema_json_ld(
            slug=slug,
            title=seo_title,
            meta_description=meta_description,
            primary_keyword=primary_keyword,
            long_tail_keywords=long_tail_keywords,
            target_region=target_region,
            faq_list=faq_clean,
            published_iso=published_iso,
        )

        return {
            "slug": slug,
            "title": seo_title,
            "seo_title": seo_title,
            "meta_description": meta_description,
            "target_region": target_region,
            "target_country": region_to_target_country(target_region),
            "primary_keyword": primary_keyword,
            "long_tail_keywords": long_tail_keywords,
            "content_html": content_html,
            "faq_json": faq_clean,
            "schema_json_ld": schema_json_ld,
            "status": "published",
            "indexing_status": "Pending",
            "gsc_impressions": 0,
            "gsc_clicks": 0,
            "gsc_ctr": 0.0,
            "gsc_avg_position": 0.0,
            "gsc_last_synced_at": None,
            "published_at": published_iso,
        }
    except Exception as exc:
        print(
            f"WARNING: Gemini API call did not succeed ({exc}); falling back to Built-in Executive B2B Trade Intelligence Engine.",
            flush=True,
        )
        return generate_builtin_executive_article(topic_item)


# ---------------------------------------------------------------------------
# 6. LOCAL PERSISTENCE (publishedBlogs.json + sitemap.xml) & OPTIONAL PHP SYNC
# ---------------------------------------------------------------------------
def persist_blog_to_local_store(payload: dict[str, Any]) -> dict[str, Any]:
    PUBLISHED_BLOGS_FILE.parent.mkdir(parents=True, exist_ok=True)
    existing = load_local_published_blogs()

    slug_lower = str(payload["slug"]).strip().lower()
    filtered = [item for item in existing if str(item.get("slug", "")).strip().lower() != slug_lower]

    next_id = max([int(item.get("id") or 200) for item in filtered] + [200]) + 1
    seo_title = truncate_cleanly(str(payload.get("seo_title") or payload.get("title") or ""), 59)
    meta_desc = truncate_cleanly(str(payload.get("meta_description") or ""), 154)
    target_region = str(payload.get("target_region") or "USA")
    primary_kw = str(payload.get("primary_keyword") or "").strip()
    long_tail = derive_long_tail_keywords(primary_kw, target_region, payload.get("long_tail_keywords"))

    saved_record = {
        "id": next_id,
        "slug": payload["slug"],
        "title": seo_title,
        "seo_title": seo_title,
        "meta_description": meta_desc,
        "target_region": target_region,
        "target_country": payload.get("target_country") or region_to_target_country(target_region),
        "primary_keyword": primary_kw,
        "long_tail_keywords": long_tail,
        "content_html": payload["content_html"],
        "faq_json": payload["faq_json"],
        "schema_json_ld": payload["schema_json_ld"],
        "status": payload.get("status", "published"),
        "indexing_status": payload.get("indexing_status", "Pending"),
        "gsc_impressions": int(payload.get("gsc_impressions") or 0),
        "gsc_clicks": int(payload.get("gsc_clicks") or 0),
        "gsc_ctr": float(payload.get("gsc_ctr") or 0.0),
        "gsc_avg_position": float(payload.get("gsc_avg_position") or 0.0),
        "gsc_last_synced_at": payload.get("gsc_last_synced_at"),
        "published_at": payload.get("published_at") or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }

    updated_list = [saved_record, *filtered]
    serialized = json.dumps(updated_list, indent=2, ensure_ascii=False) + "\n"
    PUBLISHED_BLOGS_FILE.write_text(serialized, encoding="utf-8")

    if DIST_PUBLISHED_BLOGS_FILE.parent.exists():
        try:
            DIST_PUBLISHED_BLOGS_FILE.write_text(serialized, encoding="utf-8")
        except OSError:
            pass

    update_local_sitemap(updated_list)
    print(
        f"Persisted guide '{saved_record['slug']}' (id={next_id}) to {PUBLISHED_BLOGS_FILE} (total local records={len(updated_list)}).",
        flush=True,
    )
    return saved_record


def update_local_sitemap(published_blogs: list[dict[str, Any]]) -> None:
    try:
        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        all_slugs: list[tuple[str, str]] = []
        seen: set[str] = set()

        for row in published_blogs:
            if row.get("status") == "draft":
                continue
            s = str(row.get("slug") or "").strip().lower()
            if not s or s in seen:
                continue
            seen.add(s)
            pub_date = str(row.get("published_at") or "")[:10]
            lastmod = pub_date if re.match(r"^\d{4}-\d{2}-\d{2}$", pub_date) else today
            all_slugs.append((s, lastmod))

        for demo_slug in sorted(load_demo_blog_slugs()):
            if demo_slug not in seen:
                seen.add(demo_slug)
                all_slugs.append((demo_slug, today))

        lines = [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
            f"  <url><loc>https://tradeheaven.net/</loc><lastmod>{today}</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>",
            f"  <url><loc>https://tradeheaven.net/open-orders</loc><lastmod>{today}</lastmod><changefreq>hourly</changefreq><priority>0.95</priority></url>",
            f"  <url><loc>https://tradeheaven.net/blog</loc><lastmod>{today}</lastmod><changefreq>daily</changefreq><priority>0.95</priority></url>",
            f"  <url><loc>https://tradeheaven.net/?view=PRODUCT_DIRECTORY</loc><lastmod>{today}</lastmod><changefreq>daily</changefreq><priority>0.9</priority></url>",
            f"  <url><loc>https://tradeheaven.net/?view=SUPPLIERS_DIRECTORY</loc><lastmod>{today}</lastmod><changefreq>daily</changefreq><priority>0.85</priority></url>",
            f"  <url><loc>https://tradeheaven.net/?view=BUY_LEADS</loc><lastmod>{today}</lastmod><changefreq>daily</changefreq><priority>0.85</priority></url>",
        ]
        for slug_val, lastmod in all_slugs:
            lines.append(
                f"  <url><loc>https://tradeheaven.net/blog/{slug_val}</loc><lastmod>{lastmod}</lastmod><changefreq>weekly</changefreq><priority>0.85</priority></url>"
            )
        lines.append("</urlset>\n")
        xml_content = "\n".join(lines)
        SITEMAP_FILE.parent.mkdir(parents=True, exist_ok=True)
        SITEMAP_FILE.write_text(xml_content, encoding="utf-8")

        dist_sitemap = REPO_ROOT / "dist" / "sitemap.xml"
        if dist_sitemap.parent.exists():
            try:
                dist_sitemap.write_text(xml_content, encoding="utf-8")
            except OSError:
                pass
    except Exception as exc:
        print(f"WARNING: Could not update local sitemap.xml ({exc})", flush=True)


def main() -> int:
    topics = load_topics()
    published_slugs = fetch_published_slugs()

    next_topic = next(
        (t for t in topics if str(t.get("slug", "")).strip().lower() not in published_slugs),
        None,
    )
    if next_topic is None:
        print(
            "All topics in blog_bot/topics.json are already published. Add fresh topics to continue.",
            flush=True,
        )
        return 0

    print(
        f"Selected unpublished topic -> slug='{next_topic['slug']}' | region='{next_topic.get('target_region')}'",
        flush=True,
    )

    payload = generate_article_with_gemini(next_topic)

    # Always persist locally to public/data/publishedBlogs.json + public/sitemap.xml
    saved_record = persist_blog_to_local_store(payload)

    # Optionally sync to remote PHP ingest_blog.php if PHP_API_KEY is configured
    if PHP_API_KEY:
        print(f"Syncing article to remote PHP endpoint {INGEST_BLOG_URL} ...", flush=True)
        try:
            status_code, resp_text = http_post_json(
                INGEST_BLOG_URL,
                payload=payload,
                headers={
                    "Content-Type": "application/json",
                    "Accept": "application/json",
                    "X-API-Key": PHP_API_KEY,
                    "User-Agent": "TradeHeaven-AutoBlogger/1.0",
                },
                timeout=REQUEST_TIMEOUT_SECONDS,
            )
            print(f"POST {INGEST_BLOG_URL} -> HTTP {status_code}", flush=True)
            if status_code == 200:
                print(f"SUCCESS: Synced guide '{payload['slug']}' to remote PHP endpoint. Response: {resp_text[:300]}", flush=True)
            else:
                print(
                    f"NOTICE: Remote PHP endpoint returned HTTP {status_code} ({resp_text[:200]}). "
                    f"Guide '{saved_record['slug']}' is saved in public/data/publishedBlogs.json.",
                    flush=True,
                )
        except Exception as exc:
            print(
                f"NOTICE: Could not reach remote PHP endpoint {INGEST_BLOG_URL} ({exc}). "
                f"Guide '{saved_record['slug']}' is saved in public/data/publishedBlogs.json.",
                flush=True,
            )
    else:
        print(
            f"SUCCESS: Published guide '{saved_record['slug']}' to repository store (public/data/publishedBlogs.json & public/sitemap.xml).",
            flush=True,
        )

    return 0


if __name__ == "__main__":
    sys.exit(main())
