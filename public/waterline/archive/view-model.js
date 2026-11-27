export const views=[['grid','GRID','网格'],['flow','FLOW','关键词流'],['layer','LAYER','机制分层'],['map','MAP','坐标关系']];
export const keywords=r=>[...new Set((r.keywords||'').split(/[｜|、,，;；\n]/).map(x=>x.trim()).filter(Boolean))];
export function keywordIndex(rows){const groups=new Map();for(const r of rows)for(const word of keywords(r)){if(!groups.has(word))groups.set(word,[]);groups.get(word).push(r)}return [...groups].map(([word,records])=>({word,records})).sort((a,b)=>b.records.length-a.records.length||a.word.localeCompare(b.word,'zh'));}
export const natureTypes=['REAL SYSTEM','TRANSLATION','METAPHOR'];
// Coordinates are categorical database positions, not physical exhibition measurements.
export function coordinates(rows,mechanisms){const groups=new Map();return rows.map(r=>{const m=Math.max(0,mechanisms.indexOf((r.mechanism||'').split('｜')[0]));const n=Math.max(0,natureTypes.findIndex(v=>(r.nature||'').startsWith(v)));const key=m+':'+n,ordinal=groups.get(key)||0;groups.set(key,ordinal+1);return {record:r,x:mechanisms.length<2?0:m/(mechanisms.length-1)*2-1,y:1-n,z:ordinal,mechanism:m,nature:n};});}
