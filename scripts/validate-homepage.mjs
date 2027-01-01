import fs from 'node:fs';
const read=f=>fs.readFileSync(f,'utf8');let fail=[];
const below=read('src/components/marketplace/TradeWheelHomePageBelowFold.tsx');
if(!below.includes('isFeaturedEligibleCompany'))fail.push('featured gate missing');
if(!below.includes('featuredIds.has'))fail.push('latest excludes featured missing');
if(below.includes("'Preview only' : 'Quote"))fail.push('double sample label');
// Relaxed Featured gate: paid-KYC > Basic/SILVER > verified/other paid,
// never back to paid-KYC-only (that emptied Featured/Latest).
if(!below.includes('featuredPriorityRank'))fail.push('featured priority rank missing');
if(!below.includes('badge.isPaid || Boolean(c.isVerifiedKYC)'))fail.push('featured eligibility not relaxed');
if(below.includes('badge.isPaid && badge.isKycVerified;\n}'))fail.push('strict paid-KYC-only gate returned');
if(!below.includes("tier === 'BASIC'")||!below.includes("tier === 'SILVER'"))fail.push('Basic/SILVER rank missing');
// Latest Products must not be emptied by the freshness filter.
if(!below.includes('fresh.length > 0 ? fresh : base'))fail.push('latest products freshness fallback missing');
const cms=read('src/services/cmsService.ts'); if(!/dedupe|seen/i.test(cms))fail.push('video dedupe missing');
const foot=read('src/components/common/TradeHeavenFooter.tsx'); if(!foot.includes('2027')&&!foot.includes('getFullYear'))fail.push('copyright 2027 missing');
console.log('validate-homepage',fail.length?fail:'PASS');process.exit(fail.length?1:0);
