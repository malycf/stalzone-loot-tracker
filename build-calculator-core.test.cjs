const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('./build-calculator-core.js');
const tr=(key,en)=>({key,lines:{en}});
const range=(key,en,min,max,color='53C353')=>({type:'range',name:tr(key,en),min,max,formatted:{nameColor:color,value:{en:'['+min+'; '+max+']'}}});
const artifact=(quality=150,level=0)=>({_quality:quality,_level:level,infoBlocks:[{elements:[
 range('stalker.artefact_properties.factor.stamina_bonus','Stamina',10,12),
 range('stalker.artefact_properties.factor.psycho_accumulation','Psyonics',-20,-15),
 range('stalker.artefact_properties.factor.health_bonus','Vitality',-8,-6.8,'C15252'),
 range('stalker.artefact_properties.factor.radiation_accumulation','Radiation',4,6,'C15252'),
 range('stalker.artefact_properties.factor.frost_accumulation','Frost',3,4,'C15252')
]}]});
test('range-valued stats remain ranges after quality and container multipliers',()=>{
 const a={_quality:175,_level:0,infoBlocks:[{elements:[
  range('stalker.artefact_properties.factor.stamina_bonus','Stamina',13.09,15.4)
 ]}]};
 const result=C.calculateArtifactRange(C.readProperties(a)[0],175,0,97);
 assert.ok(Math.abs(result.min-22.220275)<1e-9);
 assert.ok(Math.abs(result.max-26.1415)<1e-9);
 const totals=C.sumArtifactStats([a],97)[0];
 assert.equal(totals.range,true);
 assert.ok(Math.abs(totals.min-22.220275)<1e-9);
 assert.ok(Math.abs(totals.max-26.1415)<1e-9);
});
test('real EXBO translation-shaped item properties are parsed and labels preserved',()=>{
 const item={infoBlocks:[{elements:[{
  type:'range',
  name:{key:'stalker.artefact_properties.factor.stamina_bonus',lines:{en:'Stamina'}},
  min:13.09,max:15.4,
  formatted:{value:{en:'[+13.09%; +15.4%]'},nameColor:'53C353'}
 }]}]};
 const row=C.readProperties(item)[0];
 assert.equal(row.key,'stalker.artefact_properties.factor.stamina_bonus');
 assert.equal(row.label,'Stamina');
 assert.equal(row.type,'range');
 assert.equal(C.calculateArtifactRange(row,175,0,97).min,22.220275);
});
test('pinned EXBO item schema parses translated names, formatted ranges and container thresholds',()=>{
 const translated=(key,en)=>({type:'translation',key,args:{},lines:{en}});
 const item={infoBlocks:[
  {type:'list',elements:[
   {type:'range',name:translated('stalker.artefact_properties.factor.stamina_bonus','Stamina'),min:9.18,max:10.8,formatted:{value:{en:'[+9.18%; +10.8%]'},nameColor:'53C353',valueColor:'53C353'}},
   {type:'range',name:translated('stalker.artefact_properties.factor.health_bonus','Vitality'),min:-0.5,max:-0.425,formatted:{value:{en:'[-0.5%; -0.42%]'},nameColor:'C15252',valueColor:'C15252'}}
  ]},
  {type:'list',elements:[
   {type:'threshold',name:translated('stalker.artefact_properties.factor.radiation_accumulation','Radiation'),value:0,limit:25.000027,withinLimit:true}
  ]}
 ]};
 const rows=C.readProperties(item);
 assert.equal(rows.length,3);
 assert.equal(rows[0].key,'stalker.artefact_properties.factor.stamina_bonus');
 assert.equal(rows[0].label,'Stamina');
 assert.equal(rows[0].color,'53C353');
 assert.equal(rows[0].formatted,'[+9.18%; +10.8%]');
 assert.equal(rows[0].type,'range');
 assert.equal(rows[1].color,'C15252');
 assert.equal(rows[1].label,'Vitality');
 assert.equal(rows[2].type,'threshold');
 assert.equal(rows[2].label,'Radiation');
 assert.equal(rows[2].limit,25.000027);
 assert.equal(rows[2].withinLimit,true);
});

test('EXBO Cycle and Sheaf Container sample produce a stable build result',()=>{
 const cycle={_quality:175,_level:0,infoBlocks:[{elements:[
  {type:'range',name:{key:'stalker.artefact_properties.factor.stamina_bonus',lines:{en:'Stamina'}},min:13.09,max:15.4,formatted:{nameColor:'53C353',value:{en:'[+13.09%; +15.4%]'}}},
  {type:'range',name:{key:'stalker.artefact_properties.factor.biological_accumulation',lines:{en:'Biological infection'}},min:-81.6,max:-69.36,formatted:{nameColor:'53C353',value:{en:'[-81.6; -69.36]'}}},
  {type:'range',name:{key:'stalker.artefact_properties.factor.bleeding_accumulation',lines:{en:'Bleeding'}},min:-14,max:-11.9,formatted:{nameColor:'53C353',value:{en:'[-14; -11.9]'}}}
 ]}]};
 const sheaf={infoBlocks:[{elements:[
  {type:'numeric',name:{key:'stalker.tooltip.backpack.info.size',lines:{en:'Capacity'}},value:7},
  {type:'numeric',name:{key:'stalker.tooltip.backpack.stat_name.effectiveness',lines:{en:'Effectiveness'}},value:97},
  {type:'numeric',name:{key:'stalker.tooltip.backpack.stat_name.inner_protection',lines:{en:'Inner protection'}},value:60}
 ]}]};
 assert.deepEqual(C.containerProperties(sheaf),{capacity:7,effectiveness:97,innerProtection:60});
 const stamina=C.sumArtifactStats([cycle],C.containerProperties(sheaf).effectiveness)[0];
 assert.ok(Math.abs(stamina.min-22.220275)<1e-9);
 assert.ok(Math.abs(stamina.max-26.1415)<1e-9);
 const hazards=C.contaminationTotals([cycle],60);
 const bio=hazards.find(x=>x.key.endsWith('biological_accumulation'));
 assert.ok(Math.abs(bio.min-(-142.8))<1e-9);
 assert.ok(Math.abs(bio.max-(-121.38))<1e-9);
 const allTotals=C.sumArtifactStats([cycle],C.containerProperties(sheaf).effectiveness);
 assert.equal(allTotals.some(x=>x.key.endsWith('biological_accumulation')),false);
 assert.ok(allTotals.some(x=>x.key.endsWith('bleeding_accumulation')));
 const bleed=C.sumArtifactStats([cycle],C.containerProperties(sheaf).effectiveness).find(x=>x.key.endsWith('bleeding_accumulation'));
 assert.ok(Math.abs(bleed.min-(-23.765))<1e-9);
 assert.ok(Math.abs(bleed.max-(-20.20025))<1e-9);
});
test('artifact quality and container effectiveness are separate from EXBO level variants',()=>{
 const a=artifact();const row=C.readProperties(a)[0];
 assert.ok(Math.abs(C.calculateArtifactStat(row,150,15,120)-21.6)<1e-9);
 assert.equal(C.calculateArtifactStat(row,150,0,120),C.calculateArtifactStat(row,150,15,120));
});
test('infection purge is not multiplied by container effectiveness',()=>{
 const a=artifact();const row=C.readProperties(a)[1];
 assert.ok(Math.abs(C.calculateArtifactStat(row,150,15,120)-(-22.5))<1e-9);
});
test('harmful artifact properties interpolate within the six EXBO quality bands and scale with container effectiveness',()=>{
 const a=artifact();const row=C.readProperties(a)[2];
 assert.ok(Math.abs(C.calculateArtifactStat(row,150,15,120)-(-9.126442953020133))<1e-9);
 assert.ok(Math.abs(C.calculateArtifactStat(row,145,0,120)-(-8.16))<1e-9);
 assert.ok(Math.abs(C.calculateArtifactStat(row,145.1,0,120)-(-9.6))<1e-9);
});
test('harmful quality resets at each EXBO rarity boundary and does not scale with artifact level',()=>{
 const a=artifact();const row=C.readProperties(a)[2];
 assert.equal(C.calculateArtifactStat(row,145,0,100),C.calculateArtifactStat(row,145,15,100));
 assert.equal(C.calculateArtifactStat(row,160,0,100),-6.8);
 assert.equal(C.calculateArtifactStat(row,160.1,15,100),-8);
 assert.equal(C.qualityTierPosition(100).fraction,1);
 assert.equal(C.qualityTierPosition(100.1).fraction,0);
 assert.equal(C.qualityTierPosition(115).fraction,1);
 assert.equal(C.qualityTierPosition(115.1).fraction,0);
 assert.equal(C.qualityTierPosition(130).fraction,1);
 assert.equal(C.qualityTierPosition(130.1).fraction,0);
 assert.equal(C.qualityTierPosition(145).fraction,1);
 assert.equal(C.qualityTierPosition(145.1).fraction,0);
 assert.equal(C.qualityTierPosition(160).fraction,1);
 assert.equal(C.qualityTierPosition(160.1).fraction,0);
 assert.equal(C.qualityTierPosition(175).fraction,1);
});
test('neutral EXBO properties remain visible at their source value without invented multipliers',()=>{
 const row={key:'stalker.artefact_properties.factor.bullet_dmg_factor',color:'838383',type:'numeric',value:190};
 assert.deepEqual(C.calculateArtifactRange(row,150,15,120),{min:190,max:190});
 assert.equal(C.calculateArtifactStat(row,150,15,120),190);
});
test('inner protection reduces positive non-frost accumulation but never frost',()=>{
 const hazards=C.contaminationTotals([artifact()],50);
 const rad=hazards.find(x=>x.key.endsWith('radiation_accumulation'));
 const frost=hazards.find(x=>x.key.endsWith('frost_accumulation'));
 assert.deepEqual(rad.afterInnerProtection,{min:2,max:3});
 assert.deepEqual(frost.afterInnerProtection,{min:3,max:4});
});

test('beneficial negative contamination is scaled by quality but not container effectiveness or generic level formulas',()=>{
 const a=artifact(150,0);
 const hazards=C.contaminationTotals([a],80);
 const purge=hazards.find(x=>x.key.endsWith('psycho_accumulation'));
 assert.ok(Math.abs(purge.min-(-30))<1e-9);
 assert.ok(Math.abs(purge.max-(-22.5))<1e-9);
 assert.ok(Math.abs(purge.afterInnerProtection.min-(-30))<1e-9);
 assert.ok(Math.abs(purge.afterInnerProtection.max-(-22.5))<1e-9);
});

test('container properties read capacity, effectiveness and inner protection',()=>{
 const item={infoBlocks:[{elements:[
 {type:'numeric',name:tr('stalker.tooltip.backpack.info.size','Capacity'),value:7},
 {type:'numeric',name:tr('stalker.tooltip.backpack.stat_name.effectiveness','Effectiveness'),value:97},
 {type:'numeric',name:tr('stalker.tooltip.backpack.stat_name.inner_protection','Inner protection'),value:60}
]}]};
 assert.deepEqual(C.containerProperties(item),{capacity:7,effectiveness:97,innerProtection:60});
});

test('range metadata is preserved instead of inventing a single value',()=>{
 const item={infoBlocks:[{elements:[range('stalker.artefact_properties.factor.stamina_bonus','Stamina',13.09,15.4)]}]};
 const row=C.readProperties(item)[0];
 assert.equal(row.type,'range');
 assert.equal(row.min,13.09);
 assert.equal(row.max,15.4);
 assert.equal(row.value,undefined);
});
test('threshold blocks are typed separately from numeric properties',()=>{
 const item={infoBlocks:[{elements:[{type:'threshold',name:tr('stalker.artefact_properties.factor.radiation_accumulation','Radiation'),value:0}]}]};
 const row=C.readProperties(item)[0];
 assert.equal(row.type,'threshold');
 assert.equal(row.value,0);
 assert.equal(row.property,'radiation_accumulation');
});

test('browser UI script has valid JavaScript syntax',()=>{
 const fs=require('node:fs');
 assert.doesNotThrow(()=>new Function(fs.readFileSync('build-calculator.js','utf8')));
});

test('consumables are selectable, saved, and previewed without assumed stacking',()=>{
 const fs=require('node:fs');
 const ui=fs.readFileSync('build-calculator.js','utf8');
 const html=fs.readFileSync('build-calculator.html','utf8');
 assert.match(ui,/function renderSupplies\(\)/);
 assert.match(ui,/supplies:state\.items\.supplies\.map/);
 assert.match(ui,/data-clear="supply"/);
 assert.match(html,/id="supplies"/);
 assert.match(html,/Nie zakładamy niepotwierdzonych zasad kumulacji/);
});
test('artifact quality and level sliders have live value labels',()=>{
 const fs=require('node:fs');
 const ui=fs.readFileSync('build-calculator.js','utf8');
 assert.match(ui,/data-quality="/);
 assert.match(ui,/data-level-value=/);
 assert.match(ui,/renderCalculatedStats\(\);renderTotals\(\)/);
 assert.match(ui,/\[data-level-value=/);
});


test('removing a container does not silently discard selected artifacts',()=>{
 const fs=require('node:fs');
 const ui=fs.readFileSync('build-calculator.js','utf8');
 assert.match(ui,/if\(button\.dataset\.clear==='container'\)state\.items\.container=null/);
 assert.doesNotMatch(ui,/if\(button\.dataset\.clear==='container'\)\{state\.items\.container=null;state\.items\.artifacts=\[\]\}/);
});

test('local storage reads are guarded and reject malformed or non-array data',()=>{
 const fs=require('node:fs');
 const ui=fs.readFileSync('build-calculator.js','utf8');
 assert.match(ui,/function readStoredArray\(key\)\{try\{const raw=localStorage\.getItem\(key\);if\(raw===null\)return \[\];const value=JSON\.parse\(raw\);if\(!Array\.isArray\(value\)\)throw Error/);
 assert.match(ui,/const initialInventory=readStoredArray\('sz-build-inventory'\)/);
 assert.match(ui,/inventory:new Set\(initialInventory\|\|\[\]\)/);
 assert.match(ui,/function saveInventory\(\)\{if\(state\.inventoryCorrupt\)/);
 assert.match(ui,/const wasOwned=state\.inventory\.has\(button\.dataset\.own\);wasOwned\?state\.inventory\.delete\(button\.dataset\.own\):state\.inventory\.add\(button\.dataset\.own\);if\(!saveInventory\(\)\)\{wasOwned\?state\.inventory\.add\(button\.dataset\.own\):state\.inventory\.delete\(button\.dataset\.own\)\}/);
 assert.match(ui,/localStorage\.setItem\('sz-build-inventory'/);
 assert.match(ui,/inventoryCorrupt:initialInventory===null/);
 assert.match(ui,/function saveInventory\(\)\{if\(state\.inventoryCorrupt\)\{showStatus\('Dane ekwipunku są uszkodzone\. Nie zostały nadpisane\.'/);
 assert.match(ui,/function renderSaved\(\)\{const saved=readStoredArray\('sz-build-saved'\);if\(saved===null\)/);
 assert.match(ui,/saved\.map\(\(item,index\)=>item&&typeof item==='object'&&!Array\.isArray\(item\)/);
 assert.match(ui,/function saveBuild\(\)\{try\{/);
 assert.match(ui,/if\(saved===null\)\{showStatus\('Dane zapisanych zestawów są uszkodzone\. Nie zostały nadpisane\.'\);return\}/);
 assert.match(ui,/async function loadBuild\(index\)\{try\{const saved=readStoredArray\('sz-build-saved'\);if\(saved===null\)/);
});

test('loading a saved build is transactional and handles corrupt local storage',()=>{
 const fs=require('node:fs');
 const ui=fs.readFileSync('build-calculator.js','utf8');
 assert.ok(ui.includes("const saved=readStoredArray('sz-build-saved');if(saved===null){showStatus('Dane zapisanych zestawów są uszkodzone.');return}const build=saved[index]"));
 assert.ok(ui.includes("if(!build){showStatus('Nie znaleziono zapisanego zestawu.');return}"));
 assert.ok(ui.includes('const next={armor:null,container:null,artifacts:[],supplies:[]}'));
 assert.ok(ui.includes('next.artifacts.push(artifact)'));
 assert.ok(ui.includes('next.supplies.push(item)'));
 assert.ok(ui.includes('state.items=next;renderDetails();renderList()'));
 assert.ok(ui.indexOf('state.items=next;')>ui.indexOf('for(const path of build.supplies||[])'));
});
test('HTML loads the calculation core before the UI',()=>{
 const fs=require('node:fs');
 const html=fs.readFileSync('build-calculator.html','utf8');
 assert.ok(html.indexOf('build-calculator-core.js')<html.indexOf('build-calculator.js'));
});


test('armor upgrade controls support integer levels 0–15 and persist settings',()=>{
 const fs=require('node:fs');
 const ui=fs.readFileSync('build-calculator.js','utf8');
 assert.match(ui,/data-armor-level-step/);
 assert.match(ui,/data-armor-level-value/);
 assert.match(ui,/data-armor-level/);
 assert.match(ui,/armorSettings:state\.items\.armor\?\{path:state\.items\.armor\._path,level:state\.items\.armor\._level\?\?0\}:null/);
 assert.match(ui,/next\.armor\._level=clampArmorLevel\(build\.armorSettings\?\.level\?\?0\)/);
 assert.match(ui,/item\._level=0;state\.items\.armor=item/);
 assert.match(ui,/state\.items\.armor\._level=clampArmorLevel\(\(state\.items\.armor\._level\?\?0\)\+Number\(button\.dataset\.armorLevelStep\)\)/);
});
test('legacy saved builds without armorSettings restore armor at level zero',()=>{
 const fs=require('node:fs');
 const ui=fs.readFileSync('build-calculator.js','utf8');
 assert.match(ui,/build\.armorSettings\?\.level\?\?0/);
});

// Armor upgrade UI tests cover the item-specific level setting and legacy build defaults.

test('Final Stats use EXBO container thresholds rather than a shared percentage',()=>{
 const tr=(key,en)=>({key,lines:{en}});
 const container={infoBlocks:[{elements:[
  {type:'threshold',name:tr('stalker.artefact_properties.factor.radiation_accumulation','Radiation'),value:0,limit:10,withinLimit:true},
  {type:'threshold',name:tr('stalker.artefact_properties.factor.frost_accumulation','Frost'),value:0,limit:0,withinLimit:true}
 ]}]};
 const artifact=(radiation,frost)=>({_quality:100,_level:0,infoBlocks:[{elements:[
  {type:'numeric',name:{...tr('stalker.artefact_properties.factor.radiation_accumulation','Radiation')},value:radiation,formatted:{nameColor:'C15252',valueColor:'C15252'}},
  {type:'numeric',name:{...tr('stalker.artefact_properties.factor.frost_accumulation','Frost')},value:frost,formatted:{nameColor:'C15252',valueColor:'C15252'}}
 ]}]});
 const safe=C.evaluateBuildStats([artifact(6,-2)],container,100,0);
 assert.equal(safe.find(x=>x.key.endsWith('radiation_accumulation')).status,'beneficial');
 assert.equal(safe.find(x=>x.key.endsWith('frost_accumulation')).status,'beneficial');
 const over=C.evaluateBuildStats([artifact(11,1)],container,100,0);
 assert.equal(over.find(x=>x.key.endsWith('radiation_accumulation')).status,'harmful');
 assert.equal(over.find(x=>x.key.endsWith('frost_accumulation')).status,'harmful');
});
test('Final Stats keep threshold-crossing ranges neutral and non-contamination colors semantic',()=>{
 const tr=(key,en)=>({key,lines:{en}});
 const container={infoBlocks:[{elements:[{type:'threshold',name:tr('stalker.artefact_properties.factor.radiation_accumulation','Radiation'),value:0,limit:10,withinLimit:true}]}]};
 const artifact={_quality:100,_level:0,infoBlocks:[{elements:[
  {type:'range',name:tr('stalker.artefact_properties.factor.radiation_accumulation','Radiation'),min:8,max:12,formatted:{nameColor:'C15252',valueColor:'C15252'}},
  {type:'numeric',name:tr('stalker.artefact_properties.factor.stamina_bonus','Stamina'),value:4,formatted:{nameColor:'53C353',valueColor:'53C353'}}
 ]}]};
 const rows=C.evaluateBuildStats([artifact],container,100,0);
 assert.equal(rows.find(x=>x.key.endsWith('radiation_accumulation')).status,'neutral');
 assert.equal(rows.find(x=>x.key.endsWith('stamina_bonus')).status,'beneficial');
});

test('Build Lab pins all item requests to the reviewed EXBO commit without a runtime GitHub API dependency',()=>{
 const fs=require('node:fs');
 const ui=fs.readFileSync('build-calculator.js','utf8');
 const html=fs.readFileSync('build-calculator.html','utf8');
 assert.ok(ui.includes("const DB_VERSION='516f784d1ddc3e69b3d7311424383a32751b914d'"));
 assert.ok(ui.includes("DB='https://raw.githubusercontent.com/EXBO-Studio/stalzone-database/'+DB_VERSION+'/global'"));
 assert.ok(!ui.includes('commits/main'));
 assert.ok(ui.includes('loadDatabaseVersion();loadListing().catch'));
 assert.ok(html.includes('id="dbVersion"'));
});


// Regression fixtures copied from the pinned EXBO global item records
// (commit 516f784d1ddc3e69b3d7311424383a32751b914d).
test('pinned EXBO Spiral and White Rose records preserve official English labels and semantic colors',()=>{
 const spiral={infoBlocks:[{type:'list',elements:[
  {type:'range',name:{type:'translation',key:'stalker.artefact_properties.factor.health_bonus',args:{},lines:{en:'Vitality'}},min:-0.5,max:-0.425,formatted:{value:{en:'[-0.5%; -0.42%]'},nameColor:'C15252',valueColor:'C15252'}},
  {type:'range',name:{type:'translation',key:'stalker.artefact_properties.factor.speed_modifier',args:{},lines:{en:'Movement speed'}},min:0.85,max:1,formatted:{value:{en:'[+0.85%; +1%]'},nameColor:'53C353',valueColor:'53C353'}},
  {type:'range',name:{type:'translation',key:'stalker.artefact_properties.factor.radiation_accumulation',args:{},lines:{en:'Radiation'}},min:21.25,max:25,formatted:{value:{en:'[+21.25; +25]'},nameColor:'C15252',valueColor:'C15252'}}
 ]}]};
 const whiteRose={infoBlocks:[{type:'list',elements:[
  {type:'range',name:{type:'translation',key:'stalker.artefact_properties.factor.stamina_bonus',args:{},lines:{en:'Stamina'}},min:6.46,max:7.6,formatted:{value:{en:'[+6.46%; +7.6%]'},nameColor:'53C353',valueColor:'53C353'}},
  {type:'range',name:{type:'translation',key:'stalker.artefact_properties.factor.psycho_accumulation',args:{},lines:{en:'Psyonics'}},min:-43.2,max:-36.72,formatted:{value:{en:'[-43.2; -36.72]'},nameColor:'53C353',valueColor:'53C353'}}
 ]}]};
 const spiralRows=C.readProperties(spiral), roseRows=C.readProperties(whiteRose);
 assert.deepEqual(spiralRows.map(x=>x.label),['Vitality','Movement speed','Radiation']);
 assert.deepEqual(roseRows.map(x=>x.label),['Stamina','Psyonics']);
 assert.equal(spiralRows[0].color,'C15252');
 assert.equal(spiralRows[1].color,'53C353');
 assert.equal(roseRows[1].key,'stalker.artefact_properties.factor.psycho_accumulation');
});

test('pinned EXBO Tri-Zip thresholds retain all five contamination limits and official labels',()=>{
 const triZip={infoBlocks:[{type:'list',elements:[
  {type:'threshold',key:{type:'translation',key:'stalker.artefact_properties.factor.radiation_accumulation',args:{},lines:{en:'Radiation'}},value:0,limit:25.000027,withinLimit:true},
  {type:'threshold',key:{type:'translation',key:'stalker.artefact_properties.factor.biological_accumulation',args:{},lines:{en:'Biological infection'}},value:0,limit:25.000027,withinLimit:true},
  {type:'threshold',key:{type:'translation',key:'stalker.artefact_properties.factor.psycho_accumulation',args:{},lines:{en:'Psyonics'}},value:0,limit:25.000027,withinLimit:true},
  {type:'threshold',key:{type:'translation',key:'stalker.artefact_properties.factor.thermal_accumulation',args:{},lines:{en:'Temperature'}},value:0,limit:25.000027,withinLimit:true},
  {type:'threshold',key:{type:'translation',key:'stalker.artefact_properties.factor.frost_accumulation',args:{},lines:{en:'Frost'}},value:0,limit:20,withinLimit:true}
 ]}]};
 const rows=C.readProperties(triZip);
 assert.deepEqual(rows.map(x=>x.label),['Radiation','Biological infection','Psyonics','Temperature','Frost']);
 assert.deepEqual(rows.map(x=>x.limit),[25.000027,25.000027,25.000027,25.000027,20]);
 assert.deepEqual(rows.map(x=>x.withinLimit),[true,true,true,true,true]);
});


// Regression fixture from the pinned EXBO Yorsh Protective Armored Suit record.
test('pinned EXBO Yorsh armor retains official combat stats and neutral protection values',()=>{
 const tr=(key,en)=>({type:'translation',key,args:{},lines:{en}});
 const yorsh={infoBlocks:[
  {type:'list',elements:[
   {type:'numeric',name:tr('stalker.artefact_properties.factor.stamina_bonus','Stamina'),value:20,formatted:{value:{en:'+20%'},nameColor:'53C353',valueColor:'53C353'}},
   {type:'numeric',name:tr('stalker.artefact_properties.factor.speed_modifier','Movement speed'),value:-1,formatted:{value:{en:'-1%'},nameColor:'C15252',valueColor:'C15252'}},
   {type:'numeric',name:tr('stalker.artefact_properties.factor.max_weight_bonus','Carry weight'),value:25,formatted:{value:{en:'+25'},nameColor:'53C353',valueColor:'53C353'}}
  ]},
  {type:'list',elements:[
   {type:'numeric',name:tr('stalker.artefact_properties.factor.bullet_dmg_factor','Bullet resistance'),value:190,formatted:{value:{en:'190'},nameColor:'838383',valueColor:'EEEEEE'}},
   {type:'numeric',name:tr('stalker.artefact_properties.factor.tear_dmg_factor','Laceration protection'),value:240,formatted:{value:{en:'240'},nameColor:'838383',valueColor:'EEEEEE'}}
  ]}
 ]};
 const rows=C.readProperties(yorsh);
 assert.deepEqual(rows.map(x=>x.label),['Stamina','Movement speed','Carry weight','Bullet resistance','Laceration protection']);
 assert.deepEqual(rows.map(x=>x.property),['stamina_bonus','speed_modifier','max_weight_bonus','bullet_dmg_factor','tear_dmg_factor']);
 assert.equal(C.isBeneficial(rows[0]),true);
 assert.equal(C.isBeneficial(rows[1]),false);
 assert.equal(rows[3].color,'838383');
 assert.equal(rows[3].valueColor,'EEEEEE');
 assert.equal(C.isBeneficial(rows[3]),false); // EXBO marks this protection value neutral (838383 / EEEEEE), not beneficial.
});

test('inner protection applies to artifact contamination only, not armor contamination',()=>{
 const tr=(key,en)=>({key,lines:{en}});
 const artifactItem={_quality:100,_level:0,infoBlocks:[{elements:[
  {type:'numeric',name:tr('stalker.artefact_properties.factor.radiation_accumulation','Radiation'),value:10}
 ]}]};
 const armor={infoBlocks:[{elements:[
  {type:'numeric',name:tr('stalker.artefact_properties.factor.radiation_accumulation','Radiation'),value:4}
 ]}]};
 const totals=C.buildContaminationTotals([artifactItem],[armor],50);
 const radiation=totals.find(x=>x.key.endsWith('radiation_accumulation'));
 assert.equal(radiation.min,9);
 assert.equal(radiation.max,9);
});


test('harmful contamination ranges are preserved and are not scaled by artifact level or container effectiveness',()=>{
 const tr=(key,en)=>({key,lines:{en}});
 const artifact=(quality,level)=>({_quality:quality,_level:level,infoBlocks:[{elements:[
  {type:'range',name:tr('stalker.artefact_properties.factor.radiation_accumulation','Radiation'),min:10,max:20,formatted:{nameColor:'C15252',valueColor:'C15252'}}
 ]}]});
 const low=C.contaminationTotals([artifact(90,0)],0)[0];
 const highArtifact=artifact(100,15);highArtifact._artifactVariants={15:{infoBlocks:highArtifact.infoBlocks}};
 const high=C.contaminationTotals([highArtifact],80)[0];
 assert.deepEqual({min:low.min,max:low.max},{min:10,max:20});
 assert.deepEqual({min:high.min,max:high.max},{min:10,max:20});
 assert.ok(Math.abs(high.afterInnerProtection.min-2)<1e-9);
 assert.ok(Math.abs(high.afterInnerProtection.max-4)<1e-9);
});

test('armor variants select the final absolute Bullet resistance and ignore the yellow bonus delta',()=>{
 const item={infoBlocks:[{elements:[
  {type:'numeric',name:tr('stalker.artefact_properties.factor.bullet_dmg_factor','Bullet resistance'),value:335.58,formatted:{nameColor:'838383',valueColor:'EEEEEE'}},
  {type:'numeric',name:tr('stalker.artefact_properties.factor.bullet_dmg_factor','Bullet resistance'),value:100.58,formatted:{nameColor:'F1AA21',valueColor:'F1AA21'}}
 ]}]};
 assert.equal(C.armorBulletResistance(item),335.58);
});
test('armor variants without a final absolute Bullet resistance return null rather than guessing',()=>{
 const item={infoBlocks:[{elements:[{type:'numeric',name:tr('stalker.artefact_properties.factor.bullet_dmg_factor','Bullet resistance'),value:100.58,formatted:{nameColor:'F1AA21',valueColor:'F1AA21'}}]}]};
 assert.equal(C.armorBulletResistance(item),null);
});
test('armor upgrade source is pinned to a reviewed EXBO commit and does not call GitHub main',()=>{
 const fs=require('node:fs');const ui=fs.readFileSync('build-calculator.js','utf8');
 assert.ok(ui.includes("const DB_VERSION='516f784d1ddc3e69b3d7311424383a32751b914d'"));
 assert.ok(!ui.includes('commits/main'));
 assert.ok(ui.includes('item._armorBulletVariants=Object.fromEntries(entries)'));
});


test('container and artifact effectiveness preserve an explicit zero instead of defaulting to 100',()=>{
 const item={infoBlocks:[{elements:[
  {type:'numeric',name:tr('stalker.tooltip.backpack.info.size','Capacity'),value:0},
  {type:'numeric',name:tr('stalker.tooltip.backpack.stat_name.effectiveness','Effectiveness'),value:0},
  {type:'numeric',name:tr('stalker.tooltip.backpack.stat_name.inner_protection','Inner protection'),value:0}
 ]}]};
 assert.deepEqual(C.containerProperties(item),{capacity:0,effectiveness:0,innerProtection:0});
 const row={key:'stalker.artefact_properties.factor.stamina_bonus',color:'53C353',type:'numeric',value:10};
 assert.equal(C.calculateArtifactStat(row,100,0,0),0);
});

test('container-specific passive stats remain sourced as their own official numeric properties',()=>{
 const item={infoBlocks:[{elements:[
  {type:'numeric',name:tr('stalker.artefact_properties.factor.speed_modifier','Movement speed'),value:5.7,formatted:{nameColor:'53C353',valueColor:'53C353'}},
  {type:'numeric',name:tr('stalker.artefact_properties.factor.max_weight_bonus','Carry weight'),value:37,formatted:{nameColor:'53C353',valueColor:'53C353'}},
  {type:'numeric',name:tr('stalker.artefact_properties.factor.biological_accumulation','Biological infection'),value:-32.4,formatted:{nameColor:'53C353',valueColor:'53C353'}}
 ]}]};
 const rows=C.readProperties(item);
 assert.deepEqual(rows.map(row=>[row.label,row.value,row.color]),[
  ['Movement speed',5.7,'53C353'],['Carry weight',37,'53C353'],['Biological infection',-32.4,'53C353']
 ]);
});

test('artifact level 15 uses the exact Cycle EXBO variant values instead of generic level multipliers',()=>{
 const base={_quality:175,_level:15,_artifactVariants:{15:{infoBlocks:[{elements:[
  range('stalker.artefact_properties.factor.stamina_bonus','Stamina',17.017,20.019999),
  range('stalker.artefact_properties.factor.biological_accumulation','Biological infection',-106.08,-90.168),
  range('stalker.artefact_properties.factor.bleeding_accumulation','Bleeding',-18.199999,-15.469999)
 ]}] }},infoBlocks:[{elements:[
  range('stalker.artefact_properties.factor.stamina_bonus','Stamina',13.09,15.4),
  range('stalker.artefact_properties.factor.biological_accumulation','Biological infection',-81.6,-69.36),
  range('stalker.artefact_properties.factor.bleeding_accumulation','Bleeding',-14,-11.900001)
 ]}]};
 const rows=C.artifactProperties(base);
 assert.equal(rows[0].min,17.017);
 assert.equal(rows[0].max,20.019999);
 const totals=C.sumArtifactStats([base],97);
 assert.ok(Math.abs(totals[0].min-28.8863575)<1e-8);
 assert.ok(Math.abs(totals[0].max-33.9839483025)<1e-8);
 const hazards=C.contaminationTotals([base],60);
 const biological=hazards.find(row=>row.key.endsWith('biological_accumulation'));
 assert.ok(Math.abs(biological.min-(-185.64))<1e-9);
 assert.ok(Math.abs(biological.max-(-157.794))<1e-9);
 assert.equal(C.artifactProperties({...base,_artifactVariants:{}}),null);
});

test('missing container properties use defaults while explicit zero remains zero',()=>{
 const empty=C.containerProperties({infoBlocks:[]});
 assert.deepEqual(empty,{capacity:0,effectiveness:100,innerProtection:0});
});

test('Spiral EXBO variants keep harmful Vitality and Radiation fixed while upgrading beneficial stats',()=>{
 const makeVariant=(movement,running,carry)=>({infoBlocks:[{elements:[
  range('stalker.artefact_properties.factor.health_bonus','Vitality',-0.5,-0.425,'C15252'),
  range('stalker.artefact_properties.factor.speed_modifier','Movement speed',movement,movement+0.195,'53C353'),
  range('stalker.artefact_properties.factor.running_speed_modifier','Running speed',running,running+0.20655,'53C353'),
  range('stalker.artefact_properties.factor.max_weight_bonus','Carry weight',carry,carry+0.762,'53C353'),
  range('stalker.artefact_properties.factor.radiation_accumulation','Radiation',21.25,25,'C15252')
 ]}]});
 const spiral={_quality:100,_level:1,_artifactVariants:{1:makeVariant(0.867,1.17045,7.5429),15:makeVariant(1.105,1.49175,9.6135)}};
 const level1=C.artifactProperties(spiral),level15=C.artifactProperties({...spiral,_level:15});
 assert.equal(level1.find(x=>x.label==='Vitality').min,level15.find(x=>x.label==='Vitality').min);
 assert.equal(level1.find(x=>x.label==='Radiation').max,level15.find(x=>x.label==='Radiation').max);
 assert.equal(level1.find(x=>x.label==='Movement speed').min,0.867);
 assert.equal(level15.find(x=>x.label==='Movement speed').min,1.105);
 assert.equal(level15.find(x=>x.label==='Carry weight').min,9.6135);
});
