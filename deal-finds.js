/* Deal Hunter finds for Mission Control / X Deals.
   Token-free. Fetches deal-finds.json with cache:no-store and a cache-buster.
   Sorts newest first. Mount on any element with data-deal-finds, or call
   window.renderDealFinds(el, {compact:false}). */
(function(){
const SRC='deal-finds.json';
const TZ='America/New_York';
const CSS=`
.df-root{--df-bg:var(--p,#0a1119);--df-bg2:var(--p2,#0f1924);--df-line:var(--line,#15324a);--df-fg:var(--fg,#e8f1fa);--df-mut:var(--mut,#7f93a8);--df-acc:var(--acc,#22d3ee);--df-acc2:var(--acc2,#3ea6ff);--df-ok:var(--ok,#34d399);--df-warn:var(--warn,#fbbf24);color:var(--df-fg);font-family:inherit}
.df-root[hidden]{display:none!important}
.df-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:0 0 10px;padding:0 2px}
.df-head h2{margin:0;font-size:15px;letter-spacing:2px;text-transform:uppercase;color:var(--df-acc);font-weight:700}
.df-head .df-meta{color:var(--df-mut);font-size:14px}
.df-head a{color:var(--df-acc2);text-decoration:none;font-weight:600}
.df-list{display:flex;flex-direction:column;gap:12px}
.df-card{display:grid;grid-template-columns:120px minmax(0,1fr);gap:14px 16px;align-items:start;background:var(--df-bg);border:1px solid var(--df-line);border-radius:14px;padding:14px 16px;color:inherit}
.df-card .df-img{width:120px;height:120px;object-fit:contain;background:#071018;border-radius:10px;justify-self:center}
.df-card .df-img.df-off{display:none}
.df-card.df-no-img,.df-root.compact .df-card.df-no-img{grid-template-columns:minmax(0,1fr)}
.df-body{min-width:0;display:flex;flex-direction:column;gap:6px}
.df-title{font-size:20px;font-weight:800;line-height:1.25}
.df-price{display:flex;flex-wrap:wrap;align-items:baseline;gap:8px 12px}
.df-price .now{font-size:28px;font-weight:800;letter-spacing:-.5px;color:var(--df-ok)}
.df-price .was{font-size:16px;color:var(--df-mut);text-decoration:line-through}
.df-price .src{font-size:14px;color:var(--df-mut)}
.df-pct{display:inline-flex;align-items:center;justify-content:center;min-height:36px;padding:0 12px;border-radius:999px;background:rgba(52,211,153,.14);border:1px solid rgba(52,211,153,.45);color:var(--df-ok);font-weight:800;font-size:16px;letter-spacing:.4px}
.df-sub{color:var(--df-mut);font-size:15px;line-height:1.35}
.df-sub b{color:var(--df-fg);font-weight:650}
.df-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}
.df-actions a{display:inline-flex;align-items:center;justify-content:center;min-height:52px;padding:0 18px;border-radius:12px;border:1px solid var(--df-line);background:var(--df-bg2);color:var(--df-fg);text-decoration:none;font-size:17px;font-weight:700;touch-action:manipulation}
.df-actions a.buy{border-color:var(--df-acc);background:rgba(34,211,238,.12);color:var(--df-acc)}
.df-actions a:hover,.df-actions a:active{box-shadow:0 0 12px rgba(34,211,238,.3)}
.df-comp{margin:4px 0 0;padding:0;list-style:none;display:flex;flex-direction:column;gap:4px}
.df-comp a{color:var(--df-acc2);text-decoration:none;font-size:15px;min-height:36px;display:inline-flex;align-items:center}
.df-err{color:var(--df-mut);padding:16px 4px;font-size:16px}
.df-root.compact .df-card{grid-template-columns:72px minmax(0,1fr);padding:10px 12px;gap:10px 12px}
.df-root.compact .df-card .df-img{width:72px;height:72px}
.df-root.compact .df-title{font-size:17px}
.df-root.compact .df-price .now{font-size:22px}
.df-root.compact .df-actions a{min-height:48px;padding:0 14px;font-size:16px}
@media (max-width:640px){
  .df-card{grid-template-columns:88px minmax(0,1fr)}
  .df-card .df-img{width:88px;height:88px}
  .df-title{font-size:18px}
  .df-price .now{font-size:24px}
}
`;

function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function safeHttp(u){const s=String(u||'').trim();return /^https?:\/\//i.test(s)?s:'';}
function money(n){
  if(n==null||n==='')return '';
  const x=Number(n);
  if(!isFinite(x))return esc(n);
  return x.toLocaleString('en-US',{style:'currency',currency:'USD'});
}
function pct(n){
  if(n==null||n==='')return '';
  const x=Number(n);
  if(!isFinite(x))return '';
  return Math.round(x)+'% off';
}
function foundLabel(iso){
  if(!iso)return '';
  const s=String(iso);
  const d=/^\d{4}-\d{2}-\d{2}$/.test(s)?new Date(s+'T12:00:00Z'):new Date(s);
  if(isNaN(d))return esc(iso);
  return d.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',timeZone:TZ});
}
function foundSort(iso){
  if(!iso)return 0;
  const s=String(iso);
  // Date-only YYYY-MM-DD should sort as that civil date, not UTC midnight.
  if(/^\d{4}-\d{2}-\d{2}$/.test(s)) return Date.parse(s+'T23:59:59-05:00')||0;
  const t=Date.parse(s);
  return isNaN(t)?0:t;
}
function injectCss(){
  if(document.getElementById('deal-finds-css'))return;
  const el=document.createElement('style');
  el.id='deal-finds-css';
  el.textContent=CSS;
  document.head.appendChild(el);
}
function cardHtml(d){
  const imgSrc=safeHttp(d.image_url);
  const img=imgSrc?`<img class="df-img" src="${esc(imgSrc)}" alt="" loading="lazy" onerror="this.classList.add('df-off');var c=this.closest('.df-card');if(c)c.classList.add('df-no-img')">`:`<span class="df-img df-off"></span>`;
  const off=pct(d.pct_off);
  const usual=d.usual_price!=null&&d.usual_price!==''?`<span class="was">${esc(money(d.usual_price))}</span>`:'';
  const src=d.usual_source?`<span class="src">${esc(d.usual_source)}</span>`:'';
  const bits=[];
  if(d.store)bits.push('<b>'+esc(d.store)+'</b>');
  if(d.seller)bits.push(esc(d.seller));
  if(d.shipping)bits.push(esc(d.shipping));
  const when=foundLabel(d.date_found);
  if(when)bits.push('Found '+when);
  const comps=(d.comparables||[]).filter(c=>c&&(c.name||c.url));
  const compHtml=comps.length?('<ul class="df-comp">'+comps.map(c=>{
    const label=esc(c.name||'Comparable')+(c.price!=null&&c.price!==''?' · '+esc(money(c.price)):'');
    const cu=safeHttp(c.url);return cu?`<li><a href="${esc(cu)}">${label}</a></li>`:`<li>${label}</li>`;
  }).join('')+'</ul>'):'';
  const buyUrl=safeHttp(d.product_url);
  const keepaUrl=safeHttp(d.keepa_url);
  const buy=buyUrl?`<a class="buy" href="${esc(buyUrl)}">Buy on ${esc(d.store||'store')}</a>`:'';
  const keepa=keepaUrl?`<a href="${esc(keepaUrl)}">Keepa chart</a>`:'';
  return `<article class="${imgSrc?'df-card':'df-card df-no-img'}">${img}<div class="df-body"><div class="df-title">${esc(d.item||'Deal')}</div><div class="df-price"><span class="now">${esc(money(d.price))}</span>${usual}${src}${off?`<span class="df-pct">${esc(off)}</span>`:''}</div><div class="df-sub">${bits.join(' · ')}</div>${compHtml}<div class="df-actions">${buy}${keepa}</div></div></article>`;
}
function normalize(data){
  if(Array.isArray(data))return data.slice();
  if(data&&Array.isArray(data.deals))return data.deals.slice();
  if(data&&Array.isArray(data.items))return data.items.slice();
  return [];
}
async function load(){
  const url=SRC+(SRC.indexOf('?')>=0?'&':'?')+'t='+Date.now();
  const r=await fetch(url,{cache:'no-store'});
  if(!r.ok)throw new Error('HTTP '+r.status);
  return normalize(await r.json());
}
function draw(el, rows, opts){
  opts=opts||{};
  injectCss();
  el.classList.add('df-root');
  if(opts.compact)el.classList.add('compact');
  else el.classList.remove('compact');
  rows=rows.slice().sort(function(a,b){return foundSort(b.date_found)-foundSort(a.date_found);});
  const moreHref=safeHttp(opts.moreHref)||(/^(?:[#.\/]|[a-zA-Z0-9._-]+\.html)/.test(String(opts.moreHref||''))?String(opts.moreHref):'');
  const more=moreHref?`<a href="${esc(moreHref)}">${esc(opts.moreLabel||'All finds')}</a>`:'';
  const title=opts.title||'Deal Hunter finds';
  if(!rows.length){
    el.innerHTML='<div class="df-head"><h2>'+esc(title)+'</h2>'+more+'</div><div class="df-err">No deal finds yet.</div>';
    return rows;
  }
  const shown=opts.limit?rows.slice(0,opts.limit):rows;
  el.innerHTML='<div class="df-head"><h2>'+esc(title)+'</h2><span class="df-meta">'+shown.length+(shown.length!==rows.length?' of '+rows.length:'')+' live · newest first</span>'+more+'</div><div class="df-list">'+shown.map(cardHtml).join('')+'</div>';
  return rows;
}
async function renderDealFinds(el, opts){
  if(!el)return [];
  opts=opts||{};
  el.hidden=false;
  el.innerHTML='<div class="df-err">Loading deals…</div>';
  try{
    const rows=await load();
    return draw(el, rows, opts);
  }catch(e){
    injectCss();
    el.classList.add('df-root');
    el.innerHTML='<div class="df-err">Could not load deal finds.</div>';
    return [];
  }
}
window.renderDealFinds=renderDealFinds;
window.loadDealFinds=load;
function boot(){
  const nodes=document.querySelectorAll('[data-deal-finds]');
  for(let i=0;i<nodes.length;i++){
    const el=nodes[i];
    if(el.getAttribute('data-deal-auto')==='false')continue;
    const compact=el.getAttribute('data-compact')==='true';
    const limit=el.getAttribute('data-limit');
    const moreHref=el.getAttribute('data-more-href')||'';
    const moreLabel=el.getAttribute('data-more-label')||'';
    const title=el.getAttribute('data-title')||'';
    renderDealFinds(el,{
      compact:compact,
      limit:limit?parseInt(limit,10):0,
      moreHref:moreHref,
      moreLabel:moreLabel,
      title:title
    });
  }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);
else boot();
})();
