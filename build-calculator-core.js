(function(root){
'use strict';
function english(value){return value?.lines?.en||value?.text||''}
function readProperties(item){
 const rows=[];
 for(const [blockIndex,block] of (item?.infoBlocks||[]).entries()){
  for(const element of block?.elements||[]){
   const key=element?.name?.key||element?.key?.key||(typeof element?.key==='string'?element.key:'');
   const name=english(element?.name||element?.key)||element?.label||'';
   const prefix='stalker.artefact_properties.factor.';const property=key.startsWith(prefix)?key.slice(prefix.length):null;
   const formatted=element?.formatted?.value?.en||element?.formatted?.en||(typeof element?.formatted==='string'?element.formatted:'');
   const common={key,label:name,property,block:blockIndex,color:element?.formatted?.nameColor||element?.color||'',valueColor:element?.formatted?.valueColor||element?.valueColor||''};
   if(element.type==='numeric'&&typeof element.value==='number')rows.push({...common,type:'numeric',value:element.value,formatted:formatted||String(element.value)});
   else if(element.type==='range'&&typeof element.min==='number'&&typeof element.max==='number')rows.push({...common,type:'range',min:element.min,max:element.max,formatted:formatted||'['+element.min+'; '+element.max+']'});
   else if(element.type==='key-value')rows.push({...common,type:'key-value',valueText:english(element.value)});
   else if(element.type==='threshold')rows.push({...common,type:'threshold',value:element.value,limit:element.limit,withinLimit:element.withinLimit,formatted:String(element.value??'')});
  }
 }
 return rows;
}
function isBeneficial(row){return /^53C/i.test(row.color)}
function isHarmful(row){return /^(C1|D[0-9A-F])/i.test(String(row?.color||''))}
function isContamination(key){return /(radiation|thermal|biological|psycho|frost)_accumulation$/.test(key||'')}
function finiteOr(value,fallback){if(value===null||value===undefined||value==='')return fallback;const number=Number(value);return Number.isFinite(number)?number:fallback;}
function qualityTierPosition(quality){
 const q=Math.min(175,Math.max(90,Number(quality)||90));
 if(q<=100)return {tier:0,fraction:(q-85)/15};
 const starts=[100.1,115.1,130.1,145.1,160.1];
 const ends=[115,130,145,160,175];
 let tier=starts.findIndex((start,index)=>q>=start&&(index===starts.length-1||q<starts[index+1]));
 if(tier<0)tier=4;
 return {tier:tier+1,fraction:Math.max(0,Math.min(1,(q-starts[tier])/(ends[tier]-starts[tier])))};
}
function artifactMultiplier(row,quality=175,level=0,effectiveness=100){
 if(!isBeneficial(row))return null;
 const q=Math.min(175,Math.max(90,Number(quality)||90))/100;
 const effectMultiplier=isContamination(row.key)?1:finiteOr(effectiveness,100)/100;
 return q*effectMultiplier;
}
function artifactProperties(artifact){
 const level=Math.min(15,Math.max(0,Number(artifact?._level)||0));
 if(level===0)return readProperties(artifact);
 const variant=artifact?._artifactVariants?.[level];
 return variant?readProperties(variant):null;
}
function calculateArtifactRange(row,quality=175,level=0,effectiveness=100){
 const min=typeof row.min==='number'?row.min:row.value;
 const max=typeof row.max==='number'?row.max:row.value;
 if(typeof min!=='number'||typeof max!=='number')return null;
 if(isBeneficial(row)){
  const multiplier=artifactMultiplier(row,quality,level,effectiveness);
  return {min:min*multiplier,max:max*multiplier};
 }
 if(isHarmful(row)&&!isContamination(row.key)){
  const {fraction}=qualityTierPosition(quality);
  const lessHarmful=min<0?max:min;
  const moreHarmful=min<0?min:max;
  const base=moreHarmful+(lessHarmful-moreHarmful)*fraction;
  const multiplier=finiteOr(effectiveness,100)/100;
  const value=base*multiplier;
  return {min:value,max:value};
 }
 return {min,max};
}
function calculateArtifactStat(row,quality=175,level=0,effectiveness=100){
 const range=calculateArtifactRange(row,quality,level,effectiveness);
 return range===null?null:range.max;
}
function containerProperties(item){
 const rows=readProperties(item);
 const value=(needle)=>rows.find(row=>row.key.includes(needle))?.value??null;
 return {capacity:finiteOr(value('backpack.info.size'),0),effectiveness:finiteOr(value('effectiveness'),100),innerProtection:finiteOr(value('inner_protection'),0)};
}
function sumRawStats(items){const totals={};for(const item of items||[]){for(const row of readProperties(item)){if(!row.property||typeof row.value!=='number')continue;totals[row.key]??={key:row.key,label:row.label,value:0};totals[row.key].value+=row.value}}return Object.values(totals)}
function sumArtifactStats(artifacts,effectiveness=100){
 const totals={};
 for(const artifact of artifacts||[]){
  for(const row of (artifactProperties(artifact)||[])){
   if(!row.property||isContamination(row.key))continue;
   const range=calculateArtifactRange(row,artifact._quality,artifact._level,effectiveness);
   if(range===null)continue;
   totals[row.key]??={key:row.key,label:row.label,color:row.color||'',min:0,max:0,value:0,range:false};
   totals[row.key].min+=range.min;totals[row.key].max+=range.max;totals[row.key].value+=range.max;totals[row.key].range=totals[row.key].range||row.type==='range';
  }
 }
 return Object.values(totals);
}
function contaminationTotals(artifacts,innerProtection=0){
 const totals={};
 for(const artifact of artifacts||[]){
  for(const row of (artifactProperties(artifact)||[])){
   if(!row.property||!isContamination(row.key))continue;
   const baseMin=typeof row.min==='number'?row.min:row.value;
   const baseMax=typeof row.max==='number'?row.max:row.value;
   if(typeof baseMin!=='number'||typeof baseMax!=='number')continue;
   const quality=Math.min(175,Math.max(90,Number(artifact._quality)||90))/100;
   let min=baseMin,max=baseMax;
   if(isBeneficial(row)){
    const multiplier=quality;
    min=baseMin*multiplier;max=baseMax*multiplier;
   }
   totals[row.key]??={key:row.key,label:row.label,min:0,max:0};
   totals[row.key].min+=min;totals[row.key].max+=max;
  }
 }
 return Object.values(totals).map(row=>{
  const frost=row.key.includes('frost');
  const apply=value=>value>0&&!frost?value*(1-Math.min(100,Math.max(0,Number(innerProtection)||0))/100):value;
  return {...row,frost,afterInnerProtection:{min:apply(row.min),max:apply(row.max)}};
 });
}
function buildContaminationTotals(artifacts,otherItems=[],innerProtection=0){
 const totals={};
 const add=(row,min,max)=>{
  totals[row.key]??={key:row.key,label:row.label,min:0,max:0};
  totals[row.key].min+=min;totals[row.key].max+=max;
 };
 for(const item of otherItems||[]){
  if(!item)continue;
  for(const row of readProperties(item)){
   if(!isContamination(row.key)||(row.type!=='numeric'&&row.type!=='range'))continue;
   const min=typeof row.min==='number'?row.min:row.value;
   const max=typeof row.max==='number'?row.max:row.value;
   if(typeof min==='number'&&typeof max==='number')add(row,min,max);
  }
 }
 for(const row of contaminationTotals(artifacts,innerProtection))add(row,row.afterInnerProtection.min,row.afterInnerProtection.max);
 return Object.values(totals);
}
function containerThresholds(item){
 const thresholds={};
 for(const row of readProperties(item)){
  if(row.type!=='threshold'||!isContamination(row.key)||typeof row.limit!=='number')continue;
  thresholds[row.key]={limit:row.limit,withinLimit:row.withinLimit};
 }
 return thresholds;
}
function classifyBuildValue(key,value,sourceColor,limit){
 if(typeof value!=='number'||Math.abs(value)<1e-9)return 'neutral';
 if(typeof limit==='number')return value<=limit?'beneficial':'harmful';
 const color=String(sourceColor||'').toUpperCase();
 if(/^53C/.test(color))return 'beneficial';
 if(/^C1|^C15|^D[0-9A-F]/.test(color))return 'harmful';
 return 'neutral';
}
function evaluateBuildStats(artifacts,container,effectiveness=100,innerProtection=0){
 const thresholds=containerThresholds(container);
 const totals=sumArtifactStats(artifacts,effectiveness);
 const hazards=contaminationTotals(artifacts,innerProtection);
 const result=[...totals.map(row=>({...row,kind:'stat',status:classifyBuildValue(row.key,row.value,row.color)}))];
 for(const row of hazards){
  const threshold=thresholds[row.key];
  const min=row.afterInnerProtection.min,max=row.afterInnerProtection.max;
  const limit=threshold?.limit;
  const safe=typeof limit==='number'&&max<=limit;const harmful=typeof limit==='number'&&min>limit;
  result.push({...row,kind:'contamination',limit,status:typeof limit==='number'?(safe?'beneficial':harmful?'harmful':'neutral'):'neutral'});
 }
 return result;
}
function armorBulletResistance(item){
 // Variant files contain both the final absolute value and a yellow bonus delta.
 // Only the neutral absolute Bullet resistance row is valid for Final Stats.
 const rows=readProperties(item).filter(row=>row.key==='stalker.artefact_properties.factor.bullet_dmg_factor'&&row.type==='numeric');
 const absolute=rows.find(row=>String(row.color||'').toUpperCase()!=='F1AA21'&&String(row.valueColor||'').toUpperCase()!=='F1AA21');
 return absolute&&typeof absolute.value==='number'?absolute.value:null;
}
root.StalzoneCalculatorCore={readProperties,artifactProperties,isBeneficial,isHarmful,isContamination,qualityTierPosition,calculateArtifactStat,calculateArtifactRange,containerProperties,sumArtifactStats,sumRawStats,contaminationTotals,buildContaminationTotals,containerThresholds,evaluateBuildStats,armorBulletResistance};
if(typeof module!=='undefined'&&module.exports)module.exports=root.StalzoneCalculatorCore;
})(globalThis);
