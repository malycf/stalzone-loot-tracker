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
function isContamination(key){return /(radiation|thermal|biological|psycho|frost)_accumulation$/.test(key||'')}
function artifactMultiplier(row,quality=175,level=0,effectiveness=100){
 if(!isBeneficial(row))return null;
 const q=Math.min(175,Math.max(90,Number(quality)||90))/100;
 const l=Math.min(15,Math.max(0,Number(level)||0));
 const levelMultiplier=1+0.3*l/15;
 const effectMultiplier=isContamination(row.key)?1:(Number(effectiveness)||100)/100;
 return q*levelMultiplier*effectMultiplier;
}
function calculateArtifactRange(row,quality=175,level=0,effectiveness=100){
 const multiplier=artifactMultiplier(row,quality,level,effectiveness);
 if(multiplier===null)return null;
 const min=typeof row.min==='number'?row.min:row.value;
 const max=typeof row.max==='number'?row.max:row.value;
 if(typeof min!=='number'||typeof max!=='number')return null;
 return {min:min*multiplier,max:max*multiplier};
}
function calculateArtifactStat(row,quality=175,level=0,effectiveness=100){
 const range=calculateArtifactRange(row,quality,level,effectiveness);
 return range===null?null:range.max;
}
function containerProperties(item){
 const rows=readProperties(item);
 const value=(needle)=>rows.find(row=>row.key.includes(needle))?.value??null;
 return {capacity:Number(value('backpack.info.size'))||0,effectiveness:Number(value('effectiveness'))||100,innerProtection:Number(value('inner_protection'))||0};
}
function sumRawStats(items){const totals={};for(const item of items||[]){for(const row of readProperties(item)){if(!row.property||typeof row.value!=='number')continue;totals[row.key]??={key:row.key,label:row.label,value:0};totals[row.key].value+=row.value}}return Object.values(totals)}
function sumArtifactStats(artifacts,effectiveness=100){
 const totals={};
 for(const artifact of artifacts||[]){
  for(const row of readProperties(artifact)){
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
  for(const row of readProperties(artifact)){
   if(!row.property||!isContamination(row.key))continue;
   const baseMin=typeof row.min==='number'?row.min:row.value;
   const baseMax=typeof row.max==='number'?row.max:row.value;
   if(typeof baseMin!=='number'||typeof baseMax!=='number')continue;
   const quality=Math.min(175,Math.max(90,Number(artifact._quality)||90))/100;
   const level=Math.min(15,Math.max(0,Number(artifact._level)||0));
   const purgeMultiplier=isBeneficial(row)?quality*(1+0.3*level/15):1;
   const min=baseMin*purgeMultiplier;
   const max=baseMax*purgeMultiplier;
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
root.StalzoneCalculatorCore={readProperties,isBeneficial,isContamination,calculateArtifactStat,calculateArtifactRange,containerProperties,sumArtifactStats,sumRawStats,contaminationTotals,buildContaminationTotals,containerThresholds,evaluateBuildStats};
if(typeof module!=='undefined'&&module.exports)module.exports=root.StalzoneCalculatorCore;
})(globalThis);
