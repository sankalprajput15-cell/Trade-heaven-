import fs from 'node:fs';
const read=f=>fs.readFileSync(f,'utf8');let fail=[];
const below=read('src/components/marketplace/TradeWheelHomePageBelowFold.tsx');
if(!below.includes('isFeaturedEligibleCompany'))fail.push('featured gate missing');
if(!below.includes('featuredIds.has'))fail.push('latest excludes featured missing');
if(below.includes("'Preview only' : 'Quote"))fail.push('double sample label');
const cms=read('src/services/cmsService.ts'); if(!/dedupe|seen/i.test(cms))fail.push('video dedupe missing');
const foot=read('src/components/common/TradeHeavenFooter.tsx'); if(!foot.includes('2027')&&!foot.includes('getFullYear'))fail.push('copyright 2027 missing');
console.log('validate-homepage',fail.length?fail:'PASS');process.exit(fail.length?1:0);
