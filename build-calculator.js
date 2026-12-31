let DB='https://raw.githubusercontent.com/EXBO-Studio/stalzone-database/main/global';
let DB_VERSION=null;
let DB_UPDATED_AT=null;
const Core=window.StalzoneCalculatorCore;
const $=s=>document.querySelector(s);
function readStoredArray(key){try{const raw=localStorage.getItem(key);if(raw===null)return [];const value=JSON.parse(raw);if(!Array.isArray(value))throw Error('Stored value is not an array');return value}catch(e){return null}}
const initialInventory=readStoredArray('sz-build-inventory');
const state={listing:[],items:{armor:null,container:null,artifacts:[],supplies:[]},inventory:new Set(initialInventory||[]),inventoryCorrupt:initialInventory===null,mode:'all',category:'armor',rankFilter:null,busy:false};
const groups=[['armor','Pancerz'],['backpack-container','Plecak / kontener'],['artefact','Artefakty'],['buffs','Buffy']];
const qualityTiers=[{name:'Common',color:'white',value:100,min:90},{name:'Uncommon',color:'green',value:115,min:100.1},{name:'Special',color:'blue',value:130,min:115.1},{name:'Rare',color:'purple',value:145,min:130.1},{name:'Exceptional',color:'red',value:160,min:145.1},{name:'Legendary',color:'yellow',value:175,min:160.1}];
const clamp=(value,min,max)=>Math.min(max,Math.max(min,Number(value)||min));
const clampQuality=value=>Math.round(clamp(value,90,175)*10)/10;
const clampArmorLevel=value=>Math.round(clamp(value,0,15));
// Armor upgrade increments are item-specific; bullet resistance stays at base until its verified table is available.
const formatQuality=value=>Number(value).toLocaleString('pl-PL',{minimumFractionDigits:1,maximumFractionDigits:1});
const formatRange=(min,max)=>'Min. '+formatNumber(min)+' · Maks. '+formatNumber(max);
const pathOf=x=>String(x?.data||'').replace(/^\//,'');
const containsCyrillic=s=>/[\u0400-\u04FF]/.test(String(s||''));
const en=x=>{const value=x?.lines?.en||x?.text||'';return value&&!containsCyrillic(value)?value:'Nieznany przedmiot'};
function categoryOf(path){return String(path).split('/').filter(Boolean).slice(1,-1).join('/')}
function categoryMatches(path,group){const c=categoryOf(path);if(group==='backpack-container')return c==='containers'||c.startsWith('containers/')||c==='backpacks'||c.startsWith('backpacks/');if(group==='buffs')return c.startsWith('supply/');return c===group||c.startsWith(group+'/')}
function iconUrl(entry){const icon=entry?.icon;if(!icon)return '';return DB+'/'+String(icon).replace(/^\/+/, '')}
function rankInfo(item){const rank=String(item?.color||'').toUpperCase();const ranks={DEFAULT:{className:'rank-picklock',label:'Picklock'},RANK_PICKLOCK:{className:'rank-picklock',label:'Picklock'},RANK_LOCKPICK:{className:'rank-picklock',label:'Picklock'},RANK_BEGINNER:{className:'rank-newbie',label:'Newbie'},RANK_NEWBIE:{className:'rank-newbie',label:'Newbie'},RANK_STALKER:{className:'rank-stalker',label:'Stalker'},RANK_VETERAN:{className:'rank-veteran',label:'Veteran'},RANK_MASTER:{className:'rank-master',label:'Master'},RANK_LEGEND:{className:'rank-legend',label:'Legend'},RANK_LEGENDARY:{className:'rank-legend',label:'Legend'}};return ranks[rank]||{className:'',label:''}}
function findListing(path){return state.listing.find(x=>pathOf(x)===path)}
function itemImage(item){return item?._icon||iconUrl(findListing(item?._path))}
function showStatus(message){$('#status').textContent=message}
function escapeHtml(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
async function loadDatabaseVersion(){
 showStatus('Sprawdzanie najnowszej wersji bazy EXBO…');
 const response=await fetch('https://api.github.com/repos/EXBO-Studio/stalzone-database/commits/main',{headers:{Accept:'application/vnd.github+json'}});
 if(!response.ok)throw Error('Nie można potwierdzić aktualnej wersji bazy EXBO ('+response.status+'). Kalkulator nie użyje niezweryfikowanych danych.');
 const commit=await response.json();
 if(!/^[0-9a-f]{40}$/i.test(commit.sha||''))throw Error('EXBO zwróciło nieprawidłowy identyfikator wersji bazy.');
 DB_VERSION=commit.sha;
 DB_UPDATED_AT=commit.commit?.committer?.date||commit.commit?.author?.date||null;
 DB='https://raw.githubusercontent.com/EXBO-Studio/stalzone-database/'+DB_VERSION+'/global';
 const version=$('#dbVersion');
 if(version){
  const date=DB_UPDATED_AT?new Date(DB_UPDATED_AT).toLocaleString('pl-PL',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'})+' UTC':'data niedostępna';
  version.textContent='Wersja bazy EXBO: '+DB_VERSION.slice(0,12)+' · '+date;
  version.title='Pełny commit EXBO: '+DB_VERSION;
 }
}
async function loadListing(){showStatus('Ładowanie bazy EXBO…');const response=await fetch(DB+'/listing.json');if(!response.ok)throw Error('Nie udało się pobrać bazy EXBO ('+response.status+').');const all=await response.json();state.listing=all.filter(x=>['armor','containers','backpacks','artefact'].some(group=>categoryOf(x.data)===group||categoryOf(x.data).startsWith(group+'/'))||categoryOf(x.data).startsWith('supply/'));$('#catalogCount').textContent=state.listing.length;showStatus('Załadowano bazę: '+state.listing.length+' przedmiotów.');renderList()}
function visibleItems(){const query=$('#search').value.trim().toLocaleLowerCase();return state.listing.filter(x=>categoryMatches(x.data,state.category)&&!(state.category==='armor'&&/\bNVG\b/i.test(en(x.name)))&&(!query||en(x.name).toLocaleLowerCase().includes(query))&&(state.mode==='all'||state.inventory.has(x.data))&&(!state.rankFilter||rankInfo(x).className===state.rankFilter)).sort((a,b)=>en(a.name).localeCompare(en(b.name),'pl',{sensitivity:'base'})||pathOf(a).localeCompare(pathOf(b),'en'))}
function renderList(){const list=visibleItems();$('#items').innerHTML=list.slice(0,120).map(entry=>{const path=pathOf(entry),owned=state.inventory.has(entry.data),icon=iconUrl(entry),chosen=[state.items.armor,state.items.container,...state.items.artifacts,...state.items.supplies].some(item=>item?._path===path);const rank=rankInfo(entry);return '<article class="item item-card '+rank.className+' '+(chosen?'selected':'')+'"><div class="item-art">'+(icon?'<img loading="lazy" src="'+escapeHtml(icon)+'" alt="" onerror="this.remove()">':'<span class="no-icon">Brak grafiki</span>')+'</div><div class="item-copy"><strong>'+escapeHtml(en(entry.name))+'</strong><small>'+escapeHtml(rank.label||'Przedmiot STALZONE')+'</small><div class="item-actions"><button class="choose-button" data-add="'+escapeHtml(path)+'">'+(chosen?'Wybrano':'Wybierz')+'</button><button class="owned-button" data-own="'+escapeHtml(entry.data)+'">'+(owned?'✓ Mam':'＋ Mam')+'</button></div></div></article>'}).join('')||'<div class="empty">Brak przedmiotów w tej kategorii.</div>';$('#more').textContent=list.length>120?'Wyświetlono 120 z '+list.length+' przedmiotów. Doprecyzuj wyszukiwanie.':''}
async function getItem(path){const response=await fetch(DB+'/'+path);if(!response.ok)throw Error('Nie udało się pobrać szczegółów przedmiotu.');return response.json()}
function flatten(item){return Core.readProperties(item)}
function statRows(item){return flatten(item).filter(x=>x.type==='numeric'||x.type==='range')}
function formatNumber(value){return (Math.round(value*100)/100).toLocaleString('pl-PL',{maximumFractionDigits:2})}
function formatContainerValue(row){return String(row.formatted??'').replace(/-?\d+(?:[.,]\d+)?/g,value=>{const number=Number(value.replace(',','.'));return Number.isFinite(number)?number.toLocaleString('pl-PL',{maximumFractionDigits:1}):value})}
function getValue(item,needle){const row=flatten(item).find(x=>x.key.toLowerCase().includes(needle));return row?.value??'—'}
function getCapacity(item){return Number(getValue(item,'backpack.info.size'))||0}
function slotCount(){return Math.min(10,Math.max(getCapacity(state.items.container),state.items.artifacts.length))}
function artifactQualityColor(value){return [...qualityTiers].reverse().find(tier=>Number(value)>=tier.min)?.color||'white'}
function selectedCard(item,label,kind,index){if(!item)return '<div class="selected-card"><div class="selected-placeholder">'+label+' · Nie wybrano</div><span></span></div>';const image=itemImage(item),rank=rankInfo(item),qualityClass=kind==='artifact'?' artifact-quality-'+artifactQualityColor(item._quality):'';const levelText=kind==='artifact'?' · Jakość '+formatQuality(item._quality)+'% · Poziom +'+item._level:kind==='armor'?' · Poziom +'+(item._level??0):'';return '<div class="selected-card '+rank.className+qualityClass+'">'+(image?'<img src="'+escapeHtml(image)+'" alt="" onerror="this.remove()">':'<div class="item-art"></div>')+'<div><strong>'+escapeHtml(en(item.name))+'</strong><small>'+label+(rank.label?' · '+rank.label:'')+levelText+'</small></div><button data-clear="'+kind+'"'+(index!==undefined?' data-index="'+index+'"':'')+'>Usuń</button></div>'}
function calculateArtifactRow(row,artifact){const effectiveness=state.items.container?Core.containerProperties(state.items.container).effectiveness:100;return Core.calculateArtifactRange(row,artifact._quality,artifact._level,effectiveness)}

function renderCalculatedStats(){
 const chosen=[state.items.armor,state.items.container,...state.items.artifacts,...state.items.supplies].filter(Boolean);
 const summary=chosen.flatMap(item=>statRows(item).map(row=>({itemObject:item,item:en(item.name),...row})));
 $('#stats').innerHTML=summary.length?summary.map(row=>{const artifact=state.items.artifacts.includes(row.itemObject)?row.itemObject:null;const calculated=artifact?calculateArtifactRow(row,artifact):null;const shown=calculated===null?(row.itemObject===state.items.container?formatContainerValue(row):row.formatted):(row.type==='range'?formatRange(calculated.min,calculated.max):((calculated.max>=0?'+':'')+formatNumber(calculated.max)));return '<div class="stat"><span>'+escapeHtml(row.label)+' · '+escapeHtml(row.item)+(calculated===null&&artifact?' · zakres źródłowy':'')+'</span><b>'+escapeHtml(shown)+'</b></div>'}).join(''):'<div class="empty">Wybierz przedmioty, aby zobaczyć ich parametry.</div>';
}
function renderDetails(){
 const chosen=[state.items.armor,state.items.container,...state.items.artifacts,...state.items.supplies].filter(Boolean);
 $('#chosen').innerHTML=selectedCard(state.items.armor,'Pancerz','armor')+(state.items.armor?'<div class="armor-config"><div class="level-control"><label for="armor-level">Poziom ulepszenia pancerza</label><div class="stepper"><button type="button" data-armor-level-step="-1" aria-label="Zmniejsz poziom pancerza">−</button><input id="armor-level" type="number" min="0" max="15" step="1" value="'+(state.items.armor._level??0)+'" data-armor-level><button type="button" data-armor-level-step="1" aria-label="Zwiększ poziom pancerza">+</button><b data-armor-level-value>+'+(state.items.armor._level??0)+'</b></div><p class="control-hint">Zakres poziomu: 0–15. Każdy pancerz ma własną tabelę przyrostu odporności na pociski; do czasu podłączenia pełnych danych wyświetlana wartość pozostaje bazowa.</p></div></div>':'')+selectedCard(state.items.container,'Plecak / kontener','container')+Array.from({length:slotCount()},(_,index)=>{const artifact=state.items.artifacts[index];return '<div class="artifact-config">'+(artifact?selectedCard(artifact,'Slot artefaktu '+(index+1),'artifact',index):'<div class="selected-placeholder">Slot artefaktu '+(index+1)+' · Pusty</div>')+(artifact?'<div class="artifact-controls"><div class="quality-control"><label for="quality-'+index+'">Jakość artefaktu</label><div class="number-control"><button type="button" data-quality-step="'+index+'" data-step="-1" aria-label="Zmniejsz jakość o 1%">−</button><input id="quality-'+index+'" type="number" min="90" max="175" step="0.1" value="'+artifact._quality+'" data-quality="'+index+'"><button type="button" data-quality-step="'+index+'" data-step="1" aria-label="Zwiększ jakość o 1%">+</button><span>%</span></div><div class="quality-presets">'+qualityTiers.map(tier=>'<button type="button" class="quality-preset quality-'+tier.color+(artifact._quality===tier.value?' active':'')+'" data-quality-set="'+index+'" data-value="'+tier.value+'" title="'+tier.name+' · '+tier.value+'%">'+tier.name+'<b>'+tier.value+'%</b></button>').join('')+'</div><p class="control-hint">Wybierz próg jakości lub wpisz wartość ręcznie (90,0–175,0%).</p></div><div class="level-control"><label for="level-'+index+'">Poziom ulepszenia</label><div class="stepper"><button type="button" data-level-step="'+index+'" data-step="-1" aria-label="Zmniejsz poziom">−</button><input id="level-'+index+'" type="number" min="0" max="15" step="1" value="'+artifact._level+'" data-level="'+index+'"><button type="button" data-level-step="'+index+'" data-step="1" aria-label="Zwiększ poziom">+</button><b data-level-value="'+index+'">+'+artifact._level+'</b></div><p class="control-hint">Zakres poziomu: 0–15.</p></div></div>':'')+'</div>'}).join('');
 renderCalculatedStats();
 $('#slotInfo').textContent=state.items.container?'Liczba slotów według EXBO: '+getCapacity(state.items.container):(state.items.artifacts.length?'Nie wybrano kontenera · tymczasowy limit: 10 artefaktów.':'Wybierz kontener, aby sprawdzić liczbę slotów na artefakty.');
 $('#effectiveness').textContent=state.items.container?Number(getValue(state.items.container,'effectiveness')).toLocaleString('pl-PL',{maximumFractionDigits:1})+'%':'—';$('#inner').textContent=state.items.container?Number(getValue(state.items.container,'inner_protection')).toLocaleString('pl-PL',{maximumFractionDigits:1})+'%':'—';$('#artifactNote').hidden=!state.items.artifacts.length;renderTotals();renderSupplies();
}
function renderTotals(){
 const container=state.items.container;
 const containerProps=container?Core.containerProperties(container):{capacity:0,effectiveness:100,innerProtection:0};
 const thresholds=container?Core.containerThresholds(container):{};
 const totals=new Map();
 const colorStatus=row=>{
  const color=String(row.color||'').toUpperCase();
  if(/^53C/.test(color))return 'beneficial';
  if(/^(C1|D[0-9A-F])/.test(color))return 'harmful';
  return 'neutral';
 };
 const addStat=(row,min,max,status)=>{
  if(typeof min!=='number'||typeof max!=='number')return;
  const key=row.key||row.label;
  const current=totals.get(key)||{key,label:row.label,min:0,max:0,range:false,goodSign:null,conflict:false};
  current.min+=min;current.max+=max;current.range=current.range||row.type==='range'||min!==max;
  const sign=min>0&&max>0?1:max<0&&min<0?-1:null;
  const goodSign=sign===null?null:(status==='beneficial'?sign:status==='harmful'?-sign:null);
  if(goodSign!==null){if(current.goodSign!==null&&current.goodSign!==goodSign)current.conflict=true;else current.goodSign=goodSign;}
  totals.set(key,current);
 };
 for(const item of [state.items.armor,container].filter(Boolean)){
  for(const row of statRows(item)){
   if(!row.property||Core.isContamination(row.key))continue;
   const min=typeof row.min==='number'?row.min:row.value;
   const max=typeof row.max==='number'?row.max:row.value;
   addStat(row,min,max,colorStatus(row));
  }
 }
 for(const artifact of state.items.artifacts){
  for(const row of statRows(artifact)){
   if(!row.property||Core.isContamination(row.key))continue;
   const calculated=calculateArtifactRow(row,artifact);
   const min=calculated?.min??(typeof row.min==='number'?row.min:row.value);
   const max=calculated?.max??(typeof row.max==='number'?row.max:row.value);
   addStat(row,min,max,colorStatus(row));
  }
 }
 if(container){
  addStat({key:'build.container.capacity',label:'Capacity',type:'numeric'},containerProps.capacity,containerProps.capacity,'neutral');
  addStat({key:'build.container.effectiveness',label:'Effectiveness',type:'numeric'},containerProps.effectiveness,containerProps.effectiveness,'neutral');
  addStat({key:'build.container.inner_protection',label:'Inner protection',type:'numeric'},containerProps.innerProtection,containerProps.innerProtection,'neutral');
 }
 const hazards=new Map();
 const addHazard=(row,min,max)=>{
  const current=hazards.get(row.key)||{key:row.key,label:row.label,min:0,max:0};
  current.min+=min;current.max+=max;hazards.set(row.key,current);
 };
 for(const item of [state.items.armor,container].filter(Boolean)){
  for(const row of statRows(item).filter(itemRow=>Core.isContamination(itemRow.key))){
   addHazard(row,typeof row.min==='number'?row.min:row.value,typeof row.max==='number'?row.max:row.value);
  }
 }
 for(const row of Core.contaminationTotals(state.items.artifacts,0))addHazard(row,row.min,row.max);
 const inner=Math.min(100,Math.max(0,Number(containerProps.innerProtection)||0));
 const finalRows=[...totals.values()].map(row=>{
  const actualSign=row.min>0?1:row.max<0?-1:null;
  const status=!row.conflict&&row.goodSign!==null&&actualSign!==null?(actualSign===row.goodSign?'beneficial':'harmful'):'neutral';
  return {...row,status,value:row.max};
 });
 for(const row of hazards.values()){
  const frost=row.key.includes('frost');
  const apply=value=>value>0&&!frost?value*(1-inner/100):value;
  const min=apply(row.min),max=apply(row.max),limit=thresholds[row.key]?.limit;
  const safe=typeof limit==='number'&&max<=limit;
  const harmful=typeof limit==='number'&&min>limit;
  finalRows.push({...row,min,max,range:min!==max,status:typeof limit==='number'?(safe?'beneficial':harmful?'harmful':'neutral'):'neutral',value:max});
 }
 const renderValue=row=>row.range?formatRange(row.min,row.max):((row.value>0&&row.status==='beneficial'?'+':'')+formatNumber(row.value));
 $('#totals').innerHTML=finalRows.length?finalRows.map(row=>'<div class="final-stat"><span>'+escapeHtml(row.label)+'</span><b class="final-stat-value '+row.status+'">'+escapeHtml(renderValue(row))+'</b></div>').join(''):'<p class="hint">Dodaj wyposażenie lub artefakty, aby zobaczyć końcowe parametry buildu.</p>';
 $('#hazards').innerHTML='';
}
function renderSupplies(){const list=state.items.supplies||[];$('#supplies').innerHTML=list.map((item,index)=>{const rows=flatten(item),purpose=rows.find(row=>row.key.endsWith('.effect_type'))?.valueText||'—',priority=rows.find(row=>row.key.endsWith('.priority'))?.value,duration=rows.find(row=>row.key.endsWith('.duration'))?.value,stats=rows.filter(row=>row.property&&(row.type==='numeric'||row.type==='range'));const image=itemImage(item);return '<div class="saved"><div class="supply-info">'+(image?'<img src="'+escapeHtml(image)+'" alt="" width="36" height="36">':'')+'<div><strong>'+escapeHtml(en(item.name))+'</strong><div class="hint">'+escapeHtml(purpose)+' · Priorytet '+escapeHtml(priority??'—')+' · '+(duration?Math.round(duration/60)+' min':'nieznany czas działania')+'</div><div class="hint">'+stats.map(row=>escapeHtml(row.label)+' '+escapeHtml(row.formatted)).join(' · ')+'</div></div></div><button data-clear="supply" data-index="'+index+'">Usuń</button></div>'}).join('')||'<p class="hint">Nie wybrano buffów.</p>'}
async function choose(path){if(state.busy)return;state.busy=true;showStatus('Ładowanie szczegółów przedmiotu…');try{const item=await getItem(path);item._path=path;item._icon=iconUrl(findListing(path));const category=categoryOf('/'+path);if(category==='armor'||category.startsWith('armor/')){item._level=0;state.items.armor=item;}else if(category==='containers'||category==='backpacks')state.items.container=item;else if(category==='artefact'||category.startsWith('artefact/')){const capacity=state.items.container?getCapacity(state.items.container):10;if(state.items.artifacts.length>=capacity){showStatus(state.items.container?'Wybrany kontener nie ma wolnych slotów na artefakty.':'Osiągnięto tymczasowy limit 10 artefaktów bez kontenera.');return}item._quality=175;item._level=0;state.items.artifacts.push(item)}else if(category.startsWith('supply/')){if(!state.items.supplies.some(existing=>existing._path===path))state.items.supplies.push(item);else{showStatus('Ten przedmiot jest już wybrany.');return}}else{showStatus('Ten typ przedmiotu nie jest obsługiwany w Build Lab.');return}renderDetails();renderList();const over=state.items.container&&state.items.artifacts.length>getCapacity(state.items.container);showStatus(over?'Uwaga: zestaw przekracza pojemność wybranego kontenera.':'Dodano: '+en(item.name))}catch(error){showStatus(error.message)}finally{state.busy=false}}
function saveInventory(){if(state.inventoryCorrupt){showStatus('Dane ekwipunku są uszkodzone. Nie zostały nadpisane.');return false}try{localStorage.setItem('sz-build-inventory',JSON.stringify([...state.inventory]));return true}catch(error){showStatus('Nie udało się zapisać ekwipunku: '+error.message);return false}}
function renderSaved(){const saved=readStoredArray('sz-build-saved');if(saved===null){$('#saved').innerHTML='<p class="hint">Dane zapisanych zestawów są uszkodzone. Nie zostały zmienione.</p>';return}$('#saved').innerHTML=saved.map((item,index)=>item&&typeof item==='object'&&!Array.isArray(item)?'<div class="saved"><span>'+escapeHtml(item.name||'Zestaw bez nazwy')+' · '+(Number(item.count)||0)+' przedmiotów</span><button data-load="'+index+'">Wczytaj</button></div>':'').join('')||'<p class="hint">Brak zapisanych zestawów na tym urządzeniu.</p>'}
function saveBuild(){try{const name=$('#buildName').value.trim()||'Zestaw '+new Date().toLocaleDateString('pl-PL');const payload={name,armor:state.items.armor?state.items.armor._path:null,armorSettings:state.items.armor?{path:state.items.armor._path,level:state.items.armor._level??0}:null,container:state.items.container?state.items.container._path:null,artifacts:state.items.artifacts.map(item=>item._path),supplies:state.items.supplies.map(item=>item._path),artifactSettings:state.items.artifacts.map(item=>({path:item._path,quality:item._quality,level:item._level})),count:[state.items.armor,state.items.container,...state.items.artifacts,...state.items.supplies].filter(Boolean).length};const saved=readStoredArray('sz-build-saved');if(saved===null){showStatus('Dane zapisanych zestawów są uszkodzone. Nie zostały nadpisane.');return}saved.push(payload);localStorage.setItem('sz-build-saved',JSON.stringify(saved));renderSaved();showStatus('Zestaw zapisany lokalnie.')}catch(error){showStatus('Nie udało się zapisać zestawu: '+error.message)}}
async function loadBuild(index){try{const saved=readStoredArray('sz-build-saved');if(saved===null){showStatus('Dane zapisanych zestawów są uszkodzone.');return}const build=saved[index];if(!build){showStatus('Nie znaleziono zapisanego zestawu.');return}const next={armor:null,container:null,artifacts:[],supplies:[]};if(build.armor){next.armor=await getItem(build.armor);next.armor._path=build.armor;next.armor._icon=iconUrl(findListing(build.armor));next.armor._level=clampArmorLevel(build.armorSettings?.level??0)}if(build.container){next.container=await getItem(build.container);next.container._path=build.container;next.container._icon=iconUrl(findListing(build.container))}for(const path of build.artifacts||[]){const artifact=await getItem(path);artifact._path=path;artifact._icon=iconUrl(findListing(path));const settings=(build.artifactSettings||[]).find(item=>item.path===path);artifact._quality=settings?.quality??175;artifact._level=settings?.level??0;next.artifacts.push(artifact)}for(const path of build.supplies||[]){const item=await getItem(path);item._path=path;item._icon=iconUrl(findListing(path));next.supplies.push(item)}state.items=next;renderDetails();renderList();showStatus('Wczytano zestaw: '+build.name)}catch(error){showStatus('Nie udało się wczytać całego zestawu: '+error.message)}}
function renderRankFilters(){const wrap=$('#rankFilters');wrap.hidden=!['armor','backpack-container','buffs'].includes(state.category);wrap.querySelectorAll('button[data-rank]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.rank===state.rankFilter)))}
function setCategory(value){if(value!==state.category){$('#search').value='';state.rankFilter=null}state.category=value;document.querySelectorAll('#categoryTabs button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.category===value)));renderRankFilters();renderList()}
document.addEventListener('click',event=>{const button=event.target.closest('button');if(!button)return;if(button.dataset.rank!==undefined){state.rankFilter=state.rankFilter===button.dataset.rank?null:button.dataset.rank;renderRankFilters();renderList()}if(button.dataset.add)choose(button.dataset.add);if(button.dataset.own){const wasOwned=state.inventory.has(button.dataset.own);wasOwned?state.inventory.delete(button.dataset.own):state.inventory.add(button.dataset.own);if(!saveInventory()){wasOwned?state.inventory.add(button.dataset.own):state.inventory.delete(button.dataset.own)}renderList()}if(button.dataset.clear){if(button.dataset.clear==='armor')state.items.armor=null;if(button.dataset.clear==='container')state.items.container=null;if(button.dataset.clear==='artifact')state.items.artifacts.splice(Number(button.dataset.index),1);if(button.dataset.clear==='supply')state.items.supplies.splice(Number(button.dataset.index),1);renderDetails();renderList()}if(button.dataset.load)loadBuild(Number(button.dataset.load));if(button.dataset.qualitySet!==undefined){const artifact=state.items.artifacts[Number(button.dataset.qualitySet)];if(artifact){artifact._quality=clampQuality(button.dataset.value);renderDetails()}}if(button.dataset.qualityStep!==undefined){const artifact=state.items.artifacts[Number(button.dataset.qualityStep)];if(artifact){artifact._quality=clampQuality(artifact._quality+Number(button.dataset.step)*1);renderDetails()}}if(button.dataset.levelStep!==undefined){const artifact=state.items.artifacts[Number(button.dataset.levelStep)];if(artifact){artifact._level=clamp(artifact._level+Number(button.dataset.step),0,15);renderDetails()}}if(button.dataset.armorLevelStep!==undefined&&state.items.armor){state.items.armor._level=clampArmorLevel((state.items.armor._level??0)+Number(button.dataset.armorLevelStep));renderDetails()}});
$('#categoryTabs').addEventListener('click',event=>{const button=event.target.closest('button[data-category]');if(button)setCategory(button.dataset.category)});

$('#search').addEventListener('input',renderList);
$('#mode').addEventListener('click',event=>{const button=event.target.closest('button[data-mode]');if(!button)return;state.mode=button.dataset.mode;document.querySelectorAll('#mode button').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));renderList()});
$('#save').addEventListener('click',saveBuild);
$('#reset').addEventListener('click',()=>{state.items={armor:null,container:null,artifacts:[],supplies:[]};renderDetails();renderList();showStatus('Zestaw wyczyszczony.')});
document.addEventListener('input',event=>{let recalculate=false;if(event.target.dataset.quality!==undefined){const artifact=state.items.artifacts[Number(event.target.dataset.quality)];if(artifact&&event.target.value!==''){artifact._quality=clampQuality(event.target.value);recalculate=true;const label=document.querySelector('[data-quality-value="'+Number(event.target.dataset.quality)+'"]');if(label)label.textContent=formatQuality(artifact._quality)+'%'}}if(event.target.dataset.level!==undefined){const artifact=state.items.artifacts[Number(event.target.dataset.level)];if(artifact&&event.target.value!==''){artifact._level=clamp(event.target.value,0,15);recalculate=true;const label=document.querySelector('[data-level-value="'+Number(event.target.dataset.level)+'"]');if(label)label.textContent='+'+artifact._level}}if(event.target.dataset.armorLevel!==undefined&&state.items.armor&&event.target.value!==''){state.items.armor._level=clampArmorLevel(event.target.value);const label=document.querySelector('[data-armor-level-value]');if(label)label.textContent='+'+state.items.armor._level}if(recalculate){renderCalculatedStats();renderTotals()}});
document.addEventListener('change',event=>{if(event.target.matches('[data-quality],[data-level]')){const index=Number(event.target.dataset.quality??event.target.dataset.level),artifact=state.items.artifacts[index];if(artifact){if(event.target.dataset.quality!==undefined)artifact._quality=clampQuality(event.target.value);else artifact._level=clamp(event.target.value,0,15);renderDetails()}}if(event.target.matches('[data-armor-level]')&&state.items.armor){state.items.armor._level=clampArmorLevel(event.target.value);renderDetails()}});
renderSaved();renderDetails();renderRankFilters();loadDatabaseVersion().then(loadListing).catch(error=>showStatus(error.message));
