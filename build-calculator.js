const DB='https://raw.githubusercontent.com/EXBO-Studio/stalzone-database/main/global';
const Core=window.StalzoneCalculatorCore;
const $=s=>document.querySelector(s);
const state={listing:[],selected:null,items:{armor:null,container:null,artifacts:[]},inventory:new Set(JSON.parse(localStorage.getItem('sz-build-inventory')||'[]')),mode:'all',category:'artefact',busy:false};
const groups=[['armor','Pancerze'],['containers','Kontenery'],['backpacks','Plecaki'],['artefact','Artefakty'],['supply/food','Jedzenie'],['supply/drink','Napoje'],['supply/medicine','Medycyna']];
const plPath=x=>x.data.replace(/^\//,'');
const en=x=>x?.lines?.en||x?.text||'Unknown item';
function categoryOf(path){return path.split('/').filter(Boolean).slice(1,-1).join('/')}
function groupLabel(c){return groups.find(x=>x[0]===c)?.[1]||c}
function showStatus(t){$('#status').textContent=t}
async function loadListing(){showStatus('Pobieram katalog EXBO…');const r=await fetch(DB+'/listing.json');if(!r.ok)throw Error('Nie udało się pobrać katalogu EXBO ('+r.status+')');const all=await r.json();state.listing=all.filter(x=>groups.some(([g])=>categoryOf(x.data)===g||categoryOf(x.data).startsWith(g+'/')));$('#catalogCount').textContent=state.listing.length;$('#category').innerHTML=groups.map(([v,l])=>'<option value="'+v+'">'+l+'</option>').join('');showStatus('Katalog załadowany: '+state.listing.length+' pozycji. Szczegóły pobierane są po wybraniu przedmiotu.');renderList()}
function visibleItems(){const q=$('#search').value.trim().toLocaleLowerCase();return state.listing.filter(x=>(categoryOf(x.data)===state.category||categoryOf(x.data).startsWith(state.category+'/'))&&(!q||en(x.name).toLocaleLowerCase().includes(q))&&(state.mode==='all'||state.inventory.has(x.data)))}
function renderList(){const list=visibleItems();$('#items').innerHTML=list.slice(0,100).map(x=>{const path=plPath(x);const owned=state.inventory.has(x.data);return '<div class="item"><div><strong>'+escapeHtml(en(x.name))+'</strong><small>'+escapeHtml(groupLabel(state.category))+' · '+escapeHtml(x.color||'')+'</small></div><div class="item-actions"><button data-add="'+escapeHtml(path)+'">Wybierz</button><button data-own="'+escapeHtml(x.data)+'" aria-label="Zmień stan ekwipunku">'+(owned?'✓ Mam':'＋ Mam')+'</button></div></div>'}).join('')||'<div class="empty">Brak wyników w tej kategorii i puli.</div>';$('#more').textContent=list.length>100?'Pokazano 100 z '+list.length+' wyników. Doprecyzuj wyszukiwanie.':''}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
async function getItem(path){const r=await fetch(DB+'/'+path);if(!r.ok)throw Error('Nie udało się pobrać danych przedmiotu');return r.json()}
function flatten(item){return Core.readProperties(item)}
function statRows(item){return flatten(item).filter(x=>x.type!=='threshold'&&(x.property||/effectiveness|inner protection|capacity|weight/i.test(x.label)))}
function isPositiveStat(row){return Core.isBeneficial(row)}
function isInfectionStat(key){return Core.isContamination(key)}
function calculateArtifactRow(row,artifact){const effectiveness=state.items.container?Core.containerProperties(state.items.container).effectiveness:100;return Core.calculateArtifactStat(row,artifact._quality,artifact._level,effectiveness)}
function renderTotals(){const eff=state.items.container?Core.containerProperties(state.items.container).effectiveness:100;const rows=Core.sumArtifactStats(state.items.artifacts,eff);$('#totals').innerHTML=rows.length?rows.map(x=>'<div class="stat"><span>'+escapeHtml(x.label)+'</span><b>'+(x.value>=0?'+':'')+formatNumber(x.value)+'</b></div>').join(''):'<p class="muted">Łączne statystyki dodatnie pojawią się po dodaniu artefaktów.</p>';const inner=state.items.container?Core.containerProperties(state.items.container).innerProtection:0;const hazards=Core.contaminationTotals([...state.items.artifacts,...(state.items.container?[state.items.container]:[])],inner);$('#hazards').innerHTML=hazards.map(x=>'<div class="stat"><span>'+escapeHtml(x.label)+(x.frost?' · bez inner protection':' · po inner protection')+'</span><b>['+formatNumber(x.afterInnerProtection.min)+'; '+formatNumber(x.afterInnerProtection.max)+']</b></div>').join('')||'<p class="muted">Brak statystyk skażeń w wybranych artefaktach.</p>'}

