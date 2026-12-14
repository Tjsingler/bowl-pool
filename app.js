{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const VIEWS=['register','picks','standings','admin'],DEF='Bowl & CFP Pool';
const RN=['First round','Quarterfinals','Semifinals','Championship'];
const G=[['r1a',0,5,12],['r1b',0,6,11],['r1c',0,7,10],['r1d',0,8,9],['qa',1,1,'r1d'],['qb',1,2,'r1c'],['qc',1,3,'r1b'],['qd',1,4,'r1a'],['sa',2,'qa','qd'],['sb',2,'qb','qc'],['f',3,'sa','sb']].map(([id,rd,a,b])=>({id,rd,a,b}));
const SHOW=['r1d','r1a','r1c','r1b','qa','qd','qb','qc','sa','sb','f'];
const DLAB={r1a:'First round',r1b:'First round',r1c:'First round',r1d:'First round',qa:'Quarterfinal',qb:'Quarterfinal',qc:'Quarterfinal',qd:'Quarterfinal',sa:'Semifinal',sb:'Semifinal',f:'National Championship · Mon Jan 25 · Las Vegas'};
const S={sb:null,uid:null,email:'',owner:false,profile:null,cfg:{},teams:[],sample:false,bowls:[],results:{winners:{},labels:{},bowlWin:{}},board:[],rows:{},paid:{},loaded:false,drafts:{},sel:null,res:null,seg:'cfp',cfgDirty:false,fieldDirty:false,bowlsDirty:false,armed:null,wasLocked:null,busy:false,pending:null,codeFor:''};
const locked=()=>!!S.cfg.locked||(typeof S.cfg.lockAt==='number'&&Date.now()>=S.cfg.lockAt);
const tm=seed=>S.teams.find(t=>+t.seed===+seed);
const tName=s=>tm(s)?.name||('Seed '+s);
const gm=id=>G.find(g=>g.id===id);
const lab=id=>(S.res?.labels??S.results.labels??{})[id]||DLAB[id];
const num=v=>v===null||v===undefined||v===''||!Number.isFinite(+v)?null:+v;
const obj=o=>o&&typeof o==='object'&&!Array.isArray(o)?o:{};
const side=(src,m)=>typeof src==='number'?src:(m[src]??null);
function clean(raw){const m={},r=obj(raw);for(const g of G){const a=side(g.a,m),b=side(g.b,m),p=+r[g.id];if(p&&(p===a||p===b))m[g.id]=p}return m}
const isTbd=t=>!t||/^tb[ad]$/i.test(String(t).trim());
const open=b=>!isTbd(b.a)&&!isTbd(b.b);
function cleanB(raw){const m={},r=obj(raw);for(const b of S.bowls)if(open(b)&&(r[b.id]==='a'||r[b.id]==='b'))m[b.id]=r[b.id];return m}
// Every entry from the public board, with picks filled in where the database lets this viewer see them.
const allSheets=()=>S.board.map(b=>{const r=S.rows[b.id];return{sid:b.id,key:b.id,uid:b.user_id,name:b.person,entryName:b.entry_name,picks:r?.picks,bowls:r?.bowls,tb:r?r.tb:null,seen:!!r,cnt:b.n_picks,cntB:b.n_bowls,updatedAt:Date.parse(b.updated_at)||null}});
const myRows=()=>S.uid?allSheets().filter(s=>s.uid===S.uid&&s.seen):[];
const mine=()=>!!S.profile;
const maxEntries=()=>Math.max(1,Math.min(20,num(S.cfg.maxEntries)||5));
const mode=()=>['step','round','flat'].includes(S.cfg.scoring)?S.cfg.scoring:'step';
const RP=()=>({step:[1,2,3,4],round:[1,2,4,8],flat:[1,1,1,1]})[mode()];
const base=rd=>RP()[rd];
const cfpMax=()=>[4,4,2,1].reduce((a,n,i)=>a+n*base(i),0);
const nOpen=()=>S.bowls.filter(open).length;
const W=()=>clean(S.results.winners);
const BW=()=>{const r=obj(S.results.bowlWin),m={};for(const b of S.bowls)if(r[b.id]==='a'||r[b.id]==='b')m[b.id]=r[b.id];return m};
const elimSet=w=>{const out=new Set();for(const g of G){const x=w[g.id];if(!x)continue;const a=side(g.a,w),b=side(g.b,w);out.add(a===x?b:a)}return out};
function score(s){const P=clean(s.picks),B=cleanB(s.bowls),w=W(),bw=BW(),E=elimSet(w);let total=0,left=0,cr=0,br=0;
  for(const g of G){const p=P[g.id];if(!p)continue;const x=w[g.id];if(x){if(x===p){total+=base(g.rd);cr++}}else if(!E.has(p))left+=base(g.rd)}
  for(const b of S.bowls){const p=B[b.id];if(!p)continue;if(bw[b.id]){if(bw[b.id]===p){total++;br++}}else left++}
  return{P,B,total,max:total+left,cr,br,n:s.seen?Object.keys(P).length:s.cnt,nb:s.seen?Object.keys(B).length:s.cntB}}
const tbOf=s=>num(s?.tb),actual=()=>num(S.cfg.total);
const when=ms=>new Date(ms).toLocaleString([],{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const pad=n=>String(n).padStart(2,'0');
const toLocal=ms=>{const d=new Date(ms);return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`};
const day=b=>String(b.when||'').split('·')[0].trim()||'Date to be set';
const scoreText=()=>mode()==='flat'?'Every correct pick is worth 1 point, bowl or playoff.':`Every bowl game is worth 1 point. In the playoff, correct picks earn ${RP().join(', ')} points for the first round, quarterfinals, semifinals and title game.`;
const note=t=>{const n=$('#note');n.textContent=t||'';n.hidden=!t};
const msg=(sel,t)=>{$(sel).textContent=t};
function wErr(e){const m=String(e?.message||e||''),c=e?.code;
  if(m.includes('max_entries'))return `The limit is ${maxEntries()} entries per person.`;
  if(c==='23505')return 'That entry name is taken. Try another.';
  if(c==='42501'||m.includes('row-level security'))return locked()?'Picks are locked.':'You don’t have permission for that.';
  if(m.includes('JWT')||c==='PGRST301')return 'Your sign-in expired. Sign out and sign in again.';
  return 'Couldn’t save just now. Please try again.'}
const nameTaken=(n,except)=>S.board.some(b=>b.id!==except&&String(b.entry_name||'').trim().toLowerCase()===n.trim().toLowerCase());
function isDirty(s){const d=S.drafts[s.sid];if(!d)return false;if(d.picks&&JSON.stringify(clean(d.picks))!==JSON.stringify(clean(s.picks)))return true;if(d.bowls&&JSON.stringify(cleanB(d.bowls))!==JSON.stringify(cleanB(s.bowls)))return true;return d.tb!==undefined&&String(d.tb).trim()!==String(tbOf(s)??'')}
const feeder=src=>{const g=gm(src);return g.rd===0?`${g.b}/${g.a} winner`:`${RN[g.rd].replace(/s$/,'')} winner`};
function spread(b,k){const m=String(b.line||'').trim().match(/^(.*?)\s*([-+]?\d+(?:\.\d+)?)$/);
  if(!m){return /^(pk|pick|even)/i.test(String(b.line||'').trim())&&!isTbd(b[k])?'PK':''}
  const fav=m[1].trim().toLowerCase(),n=Math.abs(+m[2]);if(!n)return 'PK';
  if(fav===String(b[k]).trim().toLowerCase())return '-'+n;
  if(fav===String(b[k==='a'?'b':'a']).trim().toLowerCase())return '+'+n;return ''}
const slugB=n=>'b-'+String(n).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,50);

// ---------- data ----------
async function chk(p){const{data,error}=await p;if(error)throw error;return data}
async function load(){
  if(!S.sb)return;
  try{
    const [docs,board,rows,prof,adm]=await Promise.all([
      chk(S.sb.from('docs').select('id,data')),
      chk(S.sb.rpc('board')),
      chk(S.sb.from('entries').select('id,user_id,entry_name,picks,bowls,tb,updated_at')),
      S.uid?chk(S.sb.from('profiles').select('name').eq('user_id',S.uid).maybeSingle()):null,
      S.uid?chk(S.sb.rpc('is_admin')):false]);
    const D={};for(const d of docs||[])D[d.id]=obj(d.data);
    S.cfg={...D.config};
    S.teams=Array.isArray(D.teams?.teams)?D.teams.teams.filter(t=>t&&+t.seed>=1&&+t.seed<=12).map(t=>({...t,seed:+t.seed})):[];S.sample=!!D.teams?.sample;
    S.bowls=Array.isArray(D.bowls?.games)?D.bowls.games.filter(b=>b&&typeof b.id==='string'&&b.name).map(b=>({id:b.id,when:String(b.when||''),name:String(b.name),a:String(b.a||'TBD'),b:String(b.b||'TBD'),line:String(b.line||'')})):[];
    S.results={winners:obj(D.results?.winners),labels:obj(D.results?.labels),bowlWin:obj(D.results?.bowlWin)};
    S.paid=obj(D.paid?.ids);
    S.board=Array.isArray(board)?board:[];
    S.rows={};for(const r of rows||[])S.rows[r.id]=r;
    S.profile=prof||null;S.owner=!!adm;S.loaded=true;
    if($('#note').dataset.k==='load')note('');
  }catch(e){console.error(e);note('The pool couldn’t be reached. Check your connection and refresh.');$('#note').dataset.k='load'}
  S.wasLocked=locked();renderAll();
}

function route(){
  let v=location.hash.slice(1);
  if(!VIEWS.includes(v)||(v==='admin'&&!S.owner))v=mine()&&myRows().length?'standings':'register';
  for(const x of VIEWS)$('#v-'+x).hidden=x!==v;
  for(const a of document.querySelectorAll('#nav a')){if(a.getAttribute('href')==='#'+v)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
}

function rRegister(){
  const e=mine(),rows=myRows(),f=$('#fName'),lk=locked(),nb=nOpen();
  $('#authCard').hidden=!!S.uid;$('#regForm').hidden=!S.uid;
  $('#emailForm').hidden=!!S.codeFor;$('#codeForm').hidden=!S.codeFor;
  $('#regTitle').textContent=e?'Your details':'Almost in';
  $('#regBtn').textContent=e?'Save name':'Join the pool';
  $('#fEntryL').hidden=!!e;
  if(document.activeElement!==f&&!f.dataset.t)f.value=S.profile?.name||'';
  $('#regWho').textContent=S.email?`Signed in as ${S.email}.`:'';
  const lock=S.cfg.lockAt?`All picks lock ${when(S.cfg.lockAt)}; you can change them until then.`:'All picks lock before the first bowl kicks off; the commissioner sets the exact time.';
  $('#rules').innerHTML=[`Pick the winner of every bowl game (${S.bowls.length||'all'} of them) and fill out the whole 12-team playoff bracket: four first-round games, four quarterfinals, two semifinals and the title game.`,scoreText(),`A perfect sheet scores ${nb+cfpMax()}: ${nb} from bowls and ${cfpMax()} from the playoff.`,'The highest point total wins.','Tiebreaker: your guess at the total combined points in the national championship game. Closest guess wins.',`You can play up to ${maxEntries()} entries; each is scored separately.`,S.cfg.fee?`Entry fee: ${S.cfg.fee}`:'',lock,'Other entries stay hidden until picks lock.'].filter(Boolean).map(x=>`<li>${esc(x)}</li>`).join('');
  $('#gtable').innerHTML='<table class="gt">'+[['Every bowl game',`${S.bowls.length} games`,1],...RN.map((r,i)=>[i===0?'Playoff first round':'Playoff '+r.toLowerCase(),`${[4,4,2,1][i]} game${i<3?'s':''}`,base(i)])].map(([a,b,c])=>`<tr><td><b>${a}</b> · ${b}</td><td>${c} pt${c>1?'s':''} each</td></tr>`).join('')+'</table>';
  $('#myEntries').hidden=!e;
  if(!e)return;
  $('#feeLine').textContent=`${rows.length} of ${maxEntries()} entries`+(S.cfg.fee?` · Entry fee: ${S.cfg.fee}`:'');
  $('#elist').innerHTML=rows.map(s=>{const n=Object.keys(clean(s.picks)).length,b=Object.keys(cleanB(s.bowls)).length,paid=S.paid[s.sid];return `<li><div><b>${esc(s.entryName)}</b><span class="muted small">${b} of ${nb} bowls · ${n} of 11 playoff${tbOf(s)===null?' · no tiebreaker':''}${paid?' · paid':''}</span></div><div class="acts"><button type="button" class="sm" data-open="${esc(s.sid)}">${lk?'View':'Picks'}</button>${lk?'':`<button type="button" class="sm danger" data-drop="${esc(s.sid)}">${S.armed==='drop:'+s.sid?'Confirm delete':'Delete'}</button>`}</div></li>`}).join('')||'<li class="muted">No entries yet. Add one below.</li>';
  $('#addForm').hidden=lk||rows.length>=maxEntries();
}

function mark(on,isW,decided){return !decided?'':on?(isW?' right':' wrong'):(isW?' won':'')}
function slotHtml(g,seed,P,w,E,lk,src){
  if(!seed)return `<button type="button" class="slot tbd" disabled><span class="sd">?</span><span class="nm">${esc(typeof src==='string'?feeder(src):'TBD')}</span></button>`;
  const t=tm(seed),on=P[g.id]===seed,x=w[g.id];let cls=mark(on,x===seed,!!x),mk=x&&on?(x===seed?'✓':'✗'):'';
  if(!x&&on&&E.has(seed)){cls=' wrong';mk='✗'}
  return `<button type="button" class="slot${cls}" data-g="${g.id}" data-s="${seed}" aria-pressed="${on}"${lk?' disabled':''}><span class="sd">${seed}</span><span class="nm">${esc(t?.name||'Seed '+seed)}</span>${t?.rec?`<span class="rc">${esc(String(t.rec).split('·')[0].trim())}</span>`:''}${mk?`<span class="mk" aria-label="${mk==='✓'?'correct':'wrong'}">${mk}</span>`:''}</button>`;
}
function bowlBtn(b,k,B,bw,lk){const nm=b[k],on=B[b.id]===k,x=bw[b.id],mk=x&&on?(x===k?'✓':'✗'):'';
  if(isTbd(nm))return `<button type="button" class="slot tbd" disabled><span class="nm">TBD</span></button>`;
  const sp=spread(b,k);
  return `<button type="button" class="slot${mark(on,x===k,!!x)}" data-b="${esc(b.id)}" data-k="${k}" aria-pressed="${on}"${lk||!open(b)?' disabled':''}><span class="nm">${esc(nm)}</span>${sp?`<span class="rc" aria-label="spread ${esc(sp)}">${esc(sp)}</span>`:''}${mk?`<span class="mk">${mk}</span>`:''}</button>`}

function rPicks(){
  const rows=myRows(),lk=locked();
  if(rows.some(s=>s.sid===S.sel)){if(S.sel===S.pending)S.pending=null}else if(!S.pending||S.sel!==S.pending)S.sel=rows[0]?.sid||null;
  const s=rows.find(x=>x.sid===S.sel),d=(s&&S.drafts[s.sid])||{},P=clean(d.picks??s?.picks),B=cleanB(d.bowls??s?.bowls),tbi=$('#tb'),w=W(),bw=BW(),E=elimSet(w);
  $('#eswitch').innerHTML=rows.length>1?rows.map(x=>`<button type="button" data-sel="${esc(x.sid)}" aria-pressed="${x.sid===S.sel}">${esc(x.entryName)}${isDirty(x)?' •':''}</button>`).join(''):'';
  $('#pickTitle').textContent=s?s.entryName:'My picks';
  if(document.activeElement!==tbi)tbi.value=d.tb??(tbOf(s)??'');
  tbi.disabled=lk||!s;
  const dirty=!!s&&isDirty(s),n=Object.keys(P).length,nb=Object.keys(B).length,no=nOpen();
  $('#saveBtn').disabled=lk||!dirty||S.busy;
  $('#pickStatus').textContent=!S.uid?'Sign in first, then come back to make your picks.':!s?'Add an entry on the Sign up tab first.':lk?'Picks are locked. Good luck!':`${nb} of ${no} bowls · ${n} of 11 playoff games`+(dirty?' · unsaved changes':'')+(S.cfg.lockAt?` · locks ${when(S.cfg.lockAt)}`:'');
  const ch=P.f;$('#champ').classList.toggle('empty',!ch);$('#champName').textContent=ch?`${ch} · ${tName(ch)}`:'Not picked yet';
  $('#seg').innerHTML=[['cfp','Playoff',`${n}/11`],['bowls','Bowl games',`${nb}/${no}`]].map(([k,t,c])=>`<button type="button" data-seg="${k}" aria-pressed="${S.seg===k}">${t}${s?`<span>${c}</span>`:''}</button>`).join('');
  $('#bracket').hidden=S.seg!=='cfp';$('#bowls').hidden=S.seg!=='bowls';
  if(!s){$('#bracket').innerHTML='<p><a class="btn pri" href="#register">Go to sign up</a></p>';$('#bowls').innerHTML=$('#bracket').innerHTML;return}
  $('#bracket').innerHTML=S.teams.length<12?'<p class="muted">The playoff field hasn’t been posted yet.</p>':RN.map((r,rd)=>`<div class="rcol"><h3>${r}<small>${base(rd)} pt${base(rd)>1?'s':''} per correct pick${rd===1?' · seeds 1–4 enter here':''}</small></h3><div class="games">`+SHOW.map(gm).filter(g=>g.rd===rd).map(g=>`<div class="game"><p class="lb">${esc(lab(g.id))}</p>${slotHtml(g,side(g.a,P),P,w,E,lk,g.a)}${slotHtml(g,side(g.b,P),P,w,E,lk,g.b)}</div>`).join('')+'</div></div>').join('');
  if(!S.bowls.length){$('#bowls').innerHTML='<p class="muted">The bowl list hasn’t been posted yet.</p>';return}
  const days=[];for(const b of S.bowls){const k=day(b);let g=days.find(x=>x.k===k);if(!g)days.push(g={k,list:[]});g.list.push(b)}
  $('#bowls').innerHTML=(S.bowls.some(b=>b.line)?'<p class="muted small" style="margin:0 0 4px">Point spreads are shown for reference only. Picks are straight-up winners.</p>':'')+days.map(g=>`<h3>${esc(g.k)}</h3><div class="bgrid">`+g.list.map(b=>`<div class="game bowl"><p class="lb"><b>${esc(b.name)}</b>${String(b.when).includes('·')?' · '+esc(String(b.when).split('·').slice(1).join('·').trim()):''}${open(b)?'':' · teams to be named'}${b.line&&!spread(b,'a')&&!spread(b,'b')?' · '+esc(b.line):''}</p><div class="two">${bowlBtn(b,'a',B,bw,lk)}${bowlBtn(b,'b',B,bw,lk)}</div></div>`).join('')+'</div>').join('');
}

function rStandings(){
  const lk=locked(),M=actual(),off=s=>M===null||tbOf(s)===null?Infinity:Math.abs(tbOf(s)-M),w=W(),bw=BW(),E=elimSet(w);
  const rows=allSheets().map(s=>({s,...score(s),off:off(s)})).sort((a,b)=>b.total-a.total||(M!==null?a.off-b.off:0)||b.max-a.max||String(a.s.entryName).localeCompare(String(b.s.entryName)));
  const top=rows[0]?.total||0,people=new Set(rows.map(r=>r.s.uid)).size,dc=Object.keys(w).length,db=Object.keys(bw).length,all=11+S.bowls.length,no=nOpen();
  $('#stats').innerHTML=`<div class="stat"><b>${rows.length}</b><span>entries from ${people} ${people===1?'person':'people'} · ${rows.filter(r=>r.n===11&&r.nb===no).length} complete</span></div><div class="stat"><b>${dc+db}</b><span>of ${all} games played${w.f?' · '+esc(tName(w.f))+' won it all':''}</span></div><div class="stat"><b>${top}</b><span>${top&&lk?'leading score · '+esc(rows[0].s.entryName):'top score so far'}</span></div>`;
  const cnt={};for(const r of rows)if(r.P.f)cnt[r.P.f]=(cnt[r.P.f]||0)+1;const cs=Object.entries(cnt).sort((a,b)=>b[1]-a[1]),cm=cs[0]?.[1]||1;
  $('#dist').hidden=!lk||!cs.length;
  $('#dist').innerHTML=`<h3>Who the pool picked to win it all</h3>`+cs.map(([sd,c])=>`<div class="drow"><span>${esc(sd)} · ${esc(tName(sd))}</span><i style="width:${Math.round(c/cm*100)}%;${E.has(+sd)?'opacity:.35':''}"></i><span>${c}</span></div>`).join('');
  if(!rows.length){$('#board').innerHTML=`<p class="muted">${S.loaded?'No one has signed up yet. Be the first!':'Loading the pool…'}</p>`;return}
  let rank=0,prev=null;
  $('#board').innerHTML=rows.map((r,i)=>{
    const key=r.total+'|'+(M!==null?r.off:'');if(key!==prev){rank=i+1;prev=key}
    const me=!!S.uid&&r.s.uid===S.uid,show=r.s.seen&&(lk||me),tb=tbOf(r.s),P=r.P;
    const fin=[P.sa,P.sb].filter(Boolean).filter(x=>x!==P.f);
    const chips=show?(P.f?`<span class="chip ch${E.has(P.f)?' out':''}"><span class="sd">${P.f}</span>Champion: ${esc(tName(P.f))}</span>`:'<span class="muted small">No champion picked</span>')+fin.map(x=>`<span class="chip${E.has(x)?' out':''}"><span class="sd">${x}</span>Final: ${esc(tName(x))}</span>`).join('')+(db?`<span class="chip pl">Bowls ${r.br} of ${db}</span>`:'')+(dc?`<span class="chip pl">Playoff ${r.cr} of ${dc}</span>`:'')+(tb!==null?`<span class="chip pl">Tiebreaker ${tb}</span>`:''):`<span class="muted small">${r.nb} of ${no} bowls · ${r.n} of 11 playoff picked · hidden until lock</span>`;
    const li=(k,v,c)=>`<li><span class="muted">${esc(k)}</span><span class="${c}">${esc(v)}${c==='ok'?' ✓':''}</span></li>`;
    const full=show&&(r.n||r.nb)?`<details class="full"><summary>All picks</summary><ul class="plist">${SHOW.map(gm).map(g=>{const p=P[g.id];if(!p)return '';const x=w[g.id];return li(g.rd===3?'Title':RN[g.rd].replace(/s$/,''),tName(p),x?(x===p?'ok':'no'):E.has(p)?'no':'')}).join('')}${S.bowls.map(b=>{const p=r.B[b.id];if(!p)return '';const x=bw[b.id];return li(b.name,b[p],x?(x===p?'ok':'no'):'')}).join('')}</ul></details>`:'';
    return `<div class="row${me?' me':''}"><div class="rk${rank<=3&&r.total>0?' top':''}">${rank}</div><div class="who"><b>${esc(r.s.entryName||'Entry')}</b><span class="muted small">${esc(r.s.name||'')}${me?' · you':''}</span></div><div class="score"><b>${r.total}</b><span class="small muted">${show?'max '+r.max:'pts'}</span></div><div class="prow">${chips}</div>${full}${lk&&(dc+db)?`<div class="bar"><i style="width:${top?Math.round(r.total/top*100):0}%"></i></div>`:''}</div>`;
  }).join('');
}

const resDraft=()=>S.res??{winners:{...clean(S.results.winners)},labels:{...obj(S.results.labels)},bowlWin:{...BW()}};
function rAdmin(){
  if(!S.owner)return;
  if(!S.cfgDirty){$('#aName').value=S.cfg.name||DEF;$('#aLock').value=S.cfg.lockAt?toLocal(S.cfg.lockAt):'';$('#aScore').value=mode();$('#aLocked').checked=!!S.cfg.locked;$('#aFee').value=S.cfg.fee||'';$('#aTotal').value=actual()??'';$('#aMax').value=maxEntries()}
  if(!S.fieldDirty)$('#aField').value=[...S.teams].sort((a,b)=>a.seed-b.seed).map(t=>`${t.seed}, ${t.name}${t.rec?', '+t.rec:''}`).join('\n');
  if(!S.bowlsDirty)$('#aBowls').value=S.bowls.map(b=>[b.when,b.name,b.a,b.b,...(b.line?[b.line]:[])].join(' | ')).join('\n');
  const st=resDraft(),w=clean(st.winners),bw=obj(st.bowlWin);$('#aResBtn').disabled=!S.res;
  if(S.teams.length<12)$('#aRes').innerHTML='<p class="muted">Post the field first.</p>';
  else if(!document.activeElement?.closest?.('#aRes input'))$('#aRes').innerHTML=SHOW.map(gm).map(g=>{const a=side(g.a,w),b=side(g.b,w);const bt=(x,src)=>x?`<button type="button" class="sm" data-rw="${g.id}" data-s="${x}" aria-pressed="${w[g.id]===x}"><span class="sd">${x}</span>${esc(tName(x))}</button>`:`<button type="button" class="sm" disabled>${esc(feeder(src))}</button>`;return `<div class="rgame"><input data-lab="${g.id}" value="${esc(st.labels[g.id]||DLAB[g.id])}" maxlength="80" aria-label="Label for ${esc(RN[g.rd])} game">${bt(a,g.a)}${bt(b,g.b)}</div>`}).join('');
  $('#aBowlRes').innerHTML=S.bowls.length?S.bowls.map(b=>`<div class="rgame"><span><b>${esc(b.name)}</b><br><span class="muted small">${esc(b.when)}</span></span>${['a','b'].map(k=>`<button type="button" class="sm" data-bw="${esc(b.id)}" data-k="${k}" aria-pressed="${bw[b.id]===k}"${open(b)?'':' disabled'}>${esc(b[k])}</button>`).join('')}</div>`).join(''):'<p class="muted">Post the bowl list first.</p>';
  const all=allSheets();
  $('#aPaidSum').textContent=all.length?`${all.filter(s=>S.paid[s.key]).length} of ${all.length} entries paid.`:'';
  $('#aEntries').innerHTML=all.length?'<div class="scroll"><table><thead><tr><th>Entry</th><th>Name</th><th class="n">Bowls</th><th class="n">Playoff</th><th>Champion</th><th class="n">Tiebreaker</th><th>Paid</th><th>Updated</th><th></th></tr></thead><tbody>'+
    all.sort((a,b)=>String(a.name).localeCompare(String(b.name))).map(s=>{const P=clean(s.picks);return `<tr><td>${esc(s.entryName)}</td><td>${esc(s.name)}</td><td class="n">${s.seen?Object.keys(cleanB(s.bowls)).length:s.cntB}</td><td class="n">${s.seen?Object.keys(P).length:s.cnt}</td><td>${P.f?esc(tName(P.f)):''}</td><td class="n">${tbOf(s)??''}</td><td><button type="button" class="sm" data-paid="${esc(s.key)}" aria-pressed="${!!S.paid[s.key]}">${S.paid[s.key]?'Paid':'Not yet'}</button></td><td>${s.updatedAt?esc(when(s.updatedAt)):''}</td><td><button type="button" class="sm danger" data-del="${esc(s.key)}">${S.armed==='del:'+s.key?'Confirm remove':'Remove'}</button></td></tr>`}).join('')+'</tbody></table></div>':'<p class="muted">No entries yet.</p>';
}

function renderAll(){
  $('#poolName').textContent=S.cfg.name||DEF;
  document.title=S.cfg.name||DEF;
  $('#sample').hidden=!S.sample;
  $('#adminTab').hidden=!S.owner;
  rRegister();rPicks();rStandings();rAdmin();route();
}

function parse(txt){
  const out=[],seen=new Set(),lines=txt.split('\n').map(l=>l.trim()).filter(Boolean);
  for(const [i,l] of lines.entries()){
    const p=l.split(/\t|,/).map(s=>s.trim()),seed=parseInt(p[0],10),name=p[1],rec=p.slice(2).join(', ');
    if(!(seed>=1&&seed<=12)||!name)return{bad:`Line ${i+1} needs: seed (1–12), team, and optionally a note.`};
    if(seen.has(seed))return{bad:`Seed ${seed} appears twice.`};seen.add(seed);
    out.push({seed,name:name.slice(0,40),rec:rec.slice(0,40)});
  }
  return out.length===12?{teams:out.sort((a,b)=>a.seed-b.seed)}:{bad:`List all 12 seeds (you have ${out.length}).`};
}
function parseBowls(txt){
  const out=[],seen=new Set(),lines=txt.split('\n').map(l=>l.trim()).filter(Boolean);
  for(const [i,l] of lines.entries()){
    const p=l.split('|').map(s=>s.trim());
    if(p.length<4||p.length>5||!p[1]||!p[2]||!p[3])return{bad:`Line ${i+1} needs: date and time | bowl | team | team, and optionally | spread (like Tulsa -7.5).`};
    const id=slugB(p[1]);if(seen.has(id))return{bad:`${p[1]} appears twice.`};seen.add(id);
    out.push({id,when:p[0].slice(0,40),name:p[1].slice(0,50),a:p[2].slice(0,40),b:p[3].slice(0,40),line:(p[4]||'').slice(0,30)});
  }
  return{bowls:out};
}
const setDoc=(id,data)=>chk(S.sb.from('docs').upsert({id,data,updated_at:new Date().toISOString()}).select('id'));

// ---------- sign in ----------
$('#emailForm').addEventListener('submit',async ev=>{
  ev.preventDefault();if(!S.sb)return;
  const email=$('#fEmail').value.trim(),b=$('#emailBtn');if(!email)return;
  b.disabled=true;msg('#authMsg','Sending…');
  const{error}=await S.sb.auth.signInWithOtp({email,options:{emailRedirectTo:location.origin+location.pathname}});
  b.disabled=false;
  if(error){msg('#authMsg',/rate|limit|seconds/i.test(error.message)?'Too many emails just now. Wait a minute and try again.':'Couldn’t send the email: '+error.message);return}
  S.codeFor=email;msg('#authMsg',`Sent to ${email}. Tap the link in the email, or type its 6-digit code here. Check spam if it isn’t there in a minute.`);rRegister();$('#fCode').focus();
});
$('#codeForm').addEventListener('submit',async ev=>{
  ev.preventDefault();const token=$('#fCode').value.replace(/\s/g,'');if(!token||!S.codeFor)return;
  $('#codeBtn').disabled=true;
  const{error}=await S.sb.auth.verifyOtp({email:S.codeFor,token,type:'email'});
  $('#codeBtn').disabled=false;
  if(error){msg('#authMsg','That code didn’t work. It may have expired; send a new email.');return}
  $('#fCode').value='';msg('#authMsg','');
});
$('#codeBack').addEventListener('click',()=>{S.codeFor='';msg('#authMsg','');rRegister();$('#fEmail').focus()});
$('#signOut').addEventListener('click',async()=>{await S.sb.auth.signOut();location.hash='standings'});

// ---------- entries ----------
$('#regForm').addEventListener('submit',async ev=>{
  ev.preventDefault();
  if(!S.uid){msg('#regMsg','Sign in first.');return}
  const name=$('#fName').value.trim(),had=mine();if(!name)return;
  const b=$('#regBtn');
  try{
    if(!had){
      const en=$('#fEntry').value.trim();if(!en){msg('#regMsg','Give your first entry a name.');return}
      if(locked()){msg('#regMsg','Picks are locked, so the pool is closed to new entries.');return}
      if(nameTaken(en)){msg('#regMsg','That entry name is taken. Try another.');return}
      b.disabled=true;
      await chk(S.sb.from('profiles').upsert({user_id:S.uid,name,updated_at:new Date().toISOString()}));
      const row=await chk(S.sb.from('entries').insert({entry_name:en}).select('id').single());
      S.sel=S.pending=row.id;$('#fEntry').value='';await load();msg('#regMsg','You’re in! Now make your picks.');location.hash='picks';
    }else{b.disabled=true;await chk(S.sb.from('profiles').upsert({user_id:S.uid,name,updated_at:new Date().toISOString()}));await load();msg('#regMsg','Saved.')}
    $('#fName').dataset.t='';
  }catch(x){S.pending=null;msg('#regMsg',wErr(x))}
  b.disabled=false;
});
$('#fName').addEventListener('input',e=>{e.target.dataset.t='1'});
$('#addForm').addEventListener('submit',async ev=>{
  ev.preventDefault();
  const en=$('#newEntry').value.trim();if(!en||!mine())return;
  if(locked()){msg('#addMsg','Picks are locked, so no new entries.');return}
  if(myRows().length>=maxEntries()){msg('#addMsg',`The limit is ${maxEntries()} entries per person.`);return}
  if(nameTaken(en)){msg('#addMsg','That entry name is taken. Try another.');return}
  $('#addBtn').disabled=true;
  try{const row=await chk(S.sb.from('entries').insert({entry_name:en}).select('id').single());S.sel=S.pending=row.id;$('#newEntry').value='';await load();msg('#addMsg','Entry added.');location.hash='picks'}catch(x){S.pending=null;msg('#addMsg',wErr(x))}
  $('#addBtn').disabled=false;
});
$('#elist').addEventListener('click',async ev=>{
  const b=ev.target.closest('button');if(!b)return;
  if(b.dataset.open){S.sel=b.dataset.open;rPicks();location.hash='picks';return}
  const sid=b.dataset.drop;if(!sid||locked())return;
  if(S.armed!=='drop:'+sid){S.armed='drop:'+sid;rRegister();return}
  S.armed=null;
  try{const r=await chk(S.sb.from('entries').delete().eq('id',sid).select('id'));delete S.drafts[sid];msg('#addMsg',r.length?'Entry deleted.':wErr({code:'42501'}))}catch(x){msg('#addMsg',wErr(x))}
  await load();
});

$('#v-picks').addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b)return;
  if(b.dataset.seg){S.seg=b.dataset.seg;rPicks();$(`[data-seg="${S.seg}"]`)?.focus();return}
  if(b.dataset.sel){S.sel=b.dataset.sel;msg('#pickMsg','');rPicks();return}
  const s=myRows().find(x=>x.sid===S.sel);if(locked()||!s)return;
  const d=S.drafts[s.sid]||{};
  if(b.dataset.g){const cur={...clean(d.picks??s.picks)},g=b.dataset.g,sd=+b.dataset.s;
    if(cur[g]===sd)delete cur[g];else cur[g]=sd;
    S.drafts[s.sid]={...d,picks:clean(cur)};msg('#pickMsg','');rPicks();document.querySelector(`[data-g="${g}"][data-s="${sd}"]`)?.focus();return}
  if(b.dataset.b){const cur={...cleanB(d.bowls??s.bowls)},id=b.dataset.b,k=b.dataset.k;
    if(cur[id]===k)delete cur[id];else cur[id]=k;
    S.drafts[s.sid]={...d,bowls:cur};msg('#pickMsg','');rPicks();document.querySelector(`[data-b="${CSS.escape(id)}"][data-k="${k}"]`)?.focus()}
});
$('#tb').addEventListener('input',e=>{if(!S.sel)return;S.drafts[S.sel]={...(S.drafts[S.sel]||{}),tb:e.target.value};rPicks()});
$('#saveBtn').addEventListener('click',async()=>{
  const s=myRows().find(x=>x.sid===S.sel);if(!s||locked())return;
  const d=S.drafts[s.sid]||{},raw=String(d.tb??(tbOf(s)??'')).trim(),tb=raw===''?null:Math.round(+raw);
  if(tb!==null&&!(tb>=1&&tb<=150)){msg('#pickMsg','Enter a tiebreaker total between 1 and 150.');return}
  const b=$('#saveBtn');S.busy=true;b.disabled=true;b.textContent='Saving…';
  try{const r=await chk(S.sb.from('entries').update({picks:clean(d.picks??s.picks),bowls:cleanB(d.bowls??s.bowls),tb}).eq('id',s.sid).select('id'));
    if(!r.length)throw{code:'42501'};delete S.drafts[s.sid];await load();msg('#pickMsg',`Saved ${s.entryName}.`)}catch(x){msg('#pickMsg',wErr(x))}
  S.busy=false;b.textContent='Save picks';rPicks();
});
window.addEventListener('beforeunload',e=>{if(Object.keys(S.drafts).some(k=>{const s=myRows().find(x=>x.sid===k);return s&&isDirty(s)})){e.preventDefault();e.returnValue=''}});

// ---------- commissioner ----------
for(const id of ['aName','aLock','aScore','aLocked','aFee','aTotal','aMax'])for(const t of ['input','change'])$('#'+id).addEventListener(t,()=>{S.cfgDirty=true});
$('#aSaveCfg').addEventListener('click',async()=>{
  const lv=$('#aLock').value,tt=$('#aTotal').value.trim(),mx=Math.round(+$('#aMax').value);
  const body={...S.cfg,name:$('#aName').value.trim()||DEF,lockAt:lv?new Date(lv).getTime():null,scoring:$('#aScore').value,locked:$('#aLocked').checked,fee:$('#aFee').value.trim(),total:tt===''?null:Math.round(+tt),maxEntries:mx>=1&&mx<=20?mx:5};
  try{await setDoc('config',body);S.cfgDirty=false;msg('#aCfgMsg','Saved.');await load()}catch(e){msg('#aCfgMsg',wErr(e))}
});
$('#aField').addEventListener('input',()=>{S.fieldDirty=true;S.armed=null;$('#aFieldBtn').textContent='Replace field'});
$('#aFieldBtn').addEventListener('click',async()=>{
  const r=parse($('#aField').value),b=$('#aFieldBtn');
  if(r.bad){msg('#aFieldMsg',r.bad);return}
  if(S.armed!=='field'){S.armed='field';b.textContent='Confirm: post these 12 teams';msg('#aFieldMsg','');return}
  S.armed=null;b.textContent='Replace field';
  try{await setDoc('teams',{teams:r.teams,sample:false});S.fieldDirty=false;msg('#aFieldMsg','Posted the field.');await load()}catch(e){msg('#aFieldMsg',wErr(e))}
});
$('#aBowls').addEventListener('input',()=>{S.bowlsDirty=true;S.armed=null;$('#aBowlsBtn').textContent='Replace bowl list'});
$('#aBowlsBtn').addEventListener('click',async()=>{
  const r=parseBowls($('#aBowls').value),b=$('#aBowlsBtn');
  if(r.bad){msg('#aBowlsMsg',r.bad);return}
  if(S.armed!=='bowls'){S.armed='bowls';b.textContent=`Confirm: post ${r.bowls.length} bowls`;msg('#aBowlsMsg','');return}
  S.armed=null;b.textContent='Replace bowl list';
  try{await setDoc('bowls',{games:r.bowls});S.bowlsDirty=false;msg('#aBowlsMsg',`Posted ${r.bowls.length} bowls.`);await load()}catch(e){msg('#aBowlsMsg',wErr(e))}
});
$('#v-admin').addEventListener('click',ev=>{
  const b=ev.target.closest('[data-rw],[data-bw]');if(!b)return;const d=resDraft();
  if(b.dataset.rw){const g=b.dataset.rw,sd=+b.dataset.s;if(d.winners[g]===sd)delete d.winners[g];else d.winners[g]=sd;d.winners=clean(d.winners)}
  else{const id=b.dataset.bw,k=b.dataset.k;if(d.bowlWin[id]===k)delete d.bowlWin[id];else d.bowlWin[id]=k}
  S.res=d;msg('#aResMsg','Unsaved changes.');rAdmin();
  document.querySelector(b.dataset.rw?`[data-rw="${b.dataset.rw}"][data-s="${b.dataset.s}"]`:`[data-bw="${CSS.escape(b.dataset.bw)}"][data-k="${b.dataset.k}"]`)?.focus();
});
$('#aRes').addEventListener('input',ev=>{const i=ev.target.closest('[data-lab]');if(!i)return;const d=resDraft();d.labels={...d.labels,[i.dataset.lab]:i.value.slice(0,80)};S.res=d;$('#aResBtn').disabled=false;msg('#aResMsg','Unsaved changes.')});
$('#aRes').addEventListener('focusout',()=>setTimeout(()=>{if(!document.activeElement?.closest?.('#aRes input'))rAdmin()},0));
$('#aResBtn').addEventListener('click',async()=>{
  if(!S.res)return;$('#aResBtn').disabled=true;
  const labels={};for(const [k,v] of Object.entries(S.res.labels||{}))if(v&&v.trim()&&v.trim()!==DLAB[k])labels[k]=v.trim();
  try{await setDoc('results',{winners:clean(S.res.winners),labels,bowlWin:{...S.res.bowlWin}});S.res=null;msg('#aResMsg','Results saved. Standings are updated.');await load()}catch(e){msg('#aResMsg',wErr(e))}
  rAdmin();
});
$('#aEntries').addEventListener('click',async ev=>{
  const p=ev.target.closest('[data-paid]');
  if(p){const k=p.dataset.paid,next={...S.paid};if(next[k])delete next[k];else next[k]=true;p.disabled=true;
    try{await setDoc('paid',{ids:next});await load()}catch(x){note(wErr(x))}document.querySelector(`[data-paid="${CSS.escape(k)}"]`)?.focus();return}
  const b=ev.target.closest('[data-del]');if(!b)return;const k=b.dataset.del;
  if(S.armed!=='del:'+k){S.armed='del:'+k;rAdmin();return}
  S.armed=null;
  try{await chk(S.sb.from('entries').delete().eq('id',k))}catch(x){note(wErr(x))}
  await load();
});

window.addEventListener('hashchange',route);
setInterval(()=>{const l=locked();if(l!==S.wasLocked){S.wasLocked=l;load()}},30000);
setInterval(()=>{if(!document.hidden&&!S.busy&&!S.res&&!document.activeElement?.matches?.('input,textarea,select'))load()},90000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()});

function init(){
  renderAll();
  const C=window.POOL_CONFIG||{};
  if(!window.supabase||!C.supabaseUrl||!C.supabaseAnonKey||/YOUR-/.test(C.supabaseUrl+C.supabaseAnonKey)){note('This site isn’t connected to its database yet. The commissioner needs to fill in config.js.');return}
  // A sign-in link lands here with tokens in the address; keep them out of the page's own routing.
  const fromLink=/access_token|error_description/.test(location.hash);
  if(/error_description/.test(location.hash)){const m=decodeURIComponent((location.hash.match(/error_description=([^&]+)/)||[])[1]||'').replace(/\+/g,' ');setTimeout(()=>msg('#authMsg',`That sign-in link didn’t work (${m}). Send a new one.`),0)}
  S.sb=window.supabase.createClient(C.supabaseUrl,C.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  S.sb.auth.onAuthStateChange((evt,session)=>{
    const uid=session?.user?.id||null,changed=uid!==S.uid;
    S.uid=uid;S.email=session?.user?.email||'';
    if(evt==='SIGNED_IN'||fromLink){if(/access_token|error/.test(location.hash))history.replaceState(null,'',location.pathname+'#register')}
    if(!uid){S.profile=null;S.owner=false;S.codeFor=''}
    if(changed)setTimeout(load,0);
  });
  load();
}
init();
}
