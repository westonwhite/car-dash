/* Family calendar pop-out for the in-car hubs. Plain ES5, no libraries.
   Data comes from the private Worker endpoint GET /calendar (needs the pairing key this screen already stores).
   Nothing about the calendar lives in this file. An unpaired screen never gets a button. */
(function(){
var cfg=window.FAMCAL||{};
if(!cfg.worker||!cfg.key||!cfg.mount)return;
var btn=null,box=null,list=null,upB=null,dnB=null,msg=null,upd=null,data=null,loading=false,openT=0,tick=0;
function $(i){return document.getElementById(i);}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function get(cb){
  var k=cfg.key();if(!k){cb(0);return;}
  var done=false,ac=window.AbortController?new AbortController():null;
  var t=setTimeout(function(){if(done)return;done=true;if(ac)try{ac.abort();}catch(e){}cb(-1,null,k);},15000);
  fetch(cfg.worker()+'/calendar?days=14',{headers:{'X-Access-Key':k},cache:'no-store',signal:ac?ac.signal:undefined}).then(function(r){
    return r.json().then(function(j){return {s:r.status,j:j};},function(){return {s:r.status,j:null};});
  }).then(function(x){if(done)return;done=true;clearTimeout(t);cb(x.s,x.j,k);},function(){if(done)return;done=true;clearTimeout(t);cb(-1,null,k);});
}
function css(){
  if($('famcal-css'))return;
  var s=document.createElement('style');s.id='famcal-css';
  s.textContent=
  '#famcal{position:fixed;left:0;top:0;right:0;bottom:0;z-index:9000;background:var(--bg,#05080c);color:var(--fg,#e8f1fa);display:flex;flex-direction:column;gap:8px;padding:8px;font-family:-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}'+
  '#famcal[hidden]{display:none}'+
  '#famcal .fctop{flex:none;display:flex;align-items:center;gap:12px;min-height:60px}'+
  '#famcal .fctop h2{margin:0;font-size:24px;letter-spacing:.5px;color:var(--acc2,var(--acc,#22d3ee))}'+
  '#famcal .fcupd{flex:1;min-width:0;font-size:14px;color:var(--mut,#8aa0b6);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
  '#famcal .fcx{flex:none;min-width:150px;height:60px;padding:0 20px;border-radius:14px;border:2px solid var(--acc,#22d3ee);background:var(--acc,#22d3ee);color:#04121c;font-weight:800;font-size:22px;font-family:inherit;cursor:pointer;touch-action:manipulation}'+
  '#famcal .fcbody{flex:1;min-height:0;display:flex;gap:8px}'+
  '#famcal .fclist{flex:1;min-width:0;overflow-y:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--line,#1f2d3d);border-radius:14px;background:var(--p2,#0a121b);padding:4px 14px 14px}'+
  '#famcal .fcday{margin-top:12px;padding-bottom:4px;border-bottom:2px solid var(--acc,#22d3ee);display:flex;align-items:baseline;gap:10px}'+
  '#famcal .fcday b{font-size:24px;color:var(--acc2,var(--acc,#22d3ee))}#famcal .fcday span{font-size:16px;color:var(--mut,#8aa0b6)}'+
  '#famcal .fcev{display:flex;gap:14px;padding:9px 2px;border-bottom:1px solid var(--line,#1f2d3d);align-items:flex-start}'+
  '#famcal .fct{flex:none;width:112px;font-size:20px;font-weight:800;line-height:1.2}#famcal .fct small{display:block;font-size:14px;font-weight:600;color:var(--mut,#8aa0b6)}'+
  '#famcal .fcn{min-width:0;flex:1;font-size:21px;font-weight:700;line-height:1.25;word-wrap:break-word}#famcal .fcn small{display:block;font-size:15px;font-weight:500;color:var(--mut,#8aa0b6)}'+
  '#famcal .fcev.past{opacity:.45}'+
  '#famcal .fcnone{padding:8px 2px;font-size:16px;color:var(--mut,#8aa0b6)}'+
  '#famcal .fcmsg{padding:30px 10px;font-size:22px;text-align:center;color:var(--mut,#8aa0b6)}'+
  '#famcal .fcpg{flex:none;width:104px;display:flex;flex-direction:column;gap:8px}'+
  '#famcal .fcpg button{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;border-radius:14px;border:2px solid var(--acc,#22d3ee);background:rgba(34,211,238,.14);color:var(--acc2,var(--acc,#22d3ee));font-weight:800;font-size:20px;font-family:inherit;cursor:pointer;touch-action:manipulation;padding:0}'+
  '#famcal .fcpg button svg{width:44px;height:44px;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}'+
  '#famcal .fcpg button:disabled{border-color:var(--line,#1f2d3d);background:var(--p2,#0a121b);color:#4a5a6a;cursor:default}'+
  '#famcal .fcpg .fctoday{flex:.6}'+
  '@media (max-width:640px){#famcal .fct{width:86px;font-size:17px}#famcal .fcn{font-size:18px}#famcal .fcpg{width:84px}#famcal .fctop h2{font-size:20px}}';
  document.head.appendChild(s);
}
function build(){
  if(box)return;css();
  box=document.createElement('div');box.id='famcal';box.hidden=true;
  box.setAttribute('role','dialog');box.setAttribute('aria-label','Family calendar');
  box.innerHTML='<div class="fctop"><h2>Family calendar</h2><span class="fcupd" id="fcupd"></span><button type="button" class="fcx" id="fcx">Close</button></div>'+
  '<div class="fcbody"><div class="fclist" id="fclist"></div><div class="fcpg">'+
  '<button type="button" id="fcup" aria-label="Scroll up"><svg viewBox="0 0 24 24"><path d="M5 15l7-7 7 7"/></svg>Up</button>'+
  '<button type="button" class="fctoday" id="fctoday">Today</button>'+
  '<button type="button" id="fcdn" aria-label="Scroll down">Down<svg viewBox="0 0 24 24"><path d="M5 9l7 7 7-7"/></svg></button></div></div>';
  document.body.appendChild(box);
  list=$('fclist');upB=$('fcup');dnB=$('fcdn');upd=$('fcupd');
  $('fcx').onclick=close;
  upB.onclick=function(){list.scrollTop=Math.max(0,list.scrollTop-Math.round(list.clientHeight*.8));sync();};
  dnB.onclick=function(){list.scrollTop=list.scrollTop+Math.round(list.clientHeight*.8);sync();};
  $('fctoday').onclick=function(){list.scrollTop=0;sync();};
  list.onscroll=sync;
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&box&&!box.hidden)close();});
}
function sync(){if(!list)return;upB.disabled=list.scrollTop<=2;dnB.disabled=list.scrollTop+list.clientHeight>=list.scrollHeight-2;}
function render(){
  if(!list)return;
  if(!data){return;}
  var now=Date.now(),h='',i,j,d,e;
  for(i=0;i<data.days.length;i++){
    d=data.days[i];
    h+='<div class="fcday"><b>'+esc(d.label==='Today'||d.label==='Tomorrow'?d.label:d.dow)+'</b><span>'+(d.label==='Today'||d.label==='Tomorrow'?esc(d.dow+' '):'')+esc(d.md)+'</span></div>';
    if(!d.events.length){h+='<div class="fcnone">Nothing planned</div>';continue;}
    for(j=0;j<d.events.length;j++){
      e=d.events[j];
      var past=i===0&&!e.allDay&&(e.en?e.en:e.s)<now;
      h+='<div class="fcev'+(past?' past':'')+'"><div class="fct">'+(e.allDay?'All day':esc(e.t)+(e.e?'<small>to '+esc(e.e)+'</small>':''))+'</div><div class="fcn">'+esc(e.title)+(e.loc?'<small>'+esc(e.loc)+'</small>':'')+'</div></div>';
    }
  }
  list.innerHTML=h;
  var t=new Date(data.updated);
  var ts='';try{ts=isNaN(t)?'':t.toLocaleTimeString('en-US',{timeZone:'America/New_York',hour:'numeric',minute:'2-digit'})+' ET';}catch(e){}
  upd.textContent='Synced from Google'+(ts?' · '+ts:'');
  sync();
}
function showMsg(t){if(list){list.innerHTML='<div class="fcmsg">'+esc(t)+'</div>';upd.textContent='';sync();}}
function load(){
  if(loading)return;loading=true;
  get(function(s,j,sent){
    loading=false;
    if(s===401||s===0){if(sent&&sent===cfg.key())badKey=sent;hide();close();return;}
    if(s===200&&j&&j.ok){data=j;if(box&&!box.hidden)render();return;}
    if(box&&!box.hidden&&!data)showMsg(j&&j.configured===false?'The Family calendar is not connected yet.':(s===-1?'Calendar is slow to load. Try again in a moment.':'Calendar is refreshing. Try again in a moment.'));
  });
}
function open(){
  build();box.hidden=false;
  if(data&&Date.now()-Date.parse(data.updated)>4*3600000)data=null;
  if(data)render();else showMsg('Loading calendar…');
  list.scrollTop=0;sync();load();
  clearInterval(tick);tick=setInterval(function(){if(box&&!box.hidden&&!document.hidden)load();},300000);
}
function close(){if(box)box.hidden=true;clearInterval(tick);}
function hide(){if(btn)btn.hidden=true;data=null;}
function mountBtn(){
  if(btn){btn.hidden=false;return;}
  btn=document.createElement('button');btn.type='button';btn.id='famcalOpen';btn.className=cfg.cls||'hbtn';
  btn.innerHTML='<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>Calendar';
  btn.onclick=open;cfg.mount(btn);
}
// Check once paired. A screen that pairs later gets the button without a reload.
var checking=false,badKey='',nextTry=0;
function check(){
  if(checking||!cfg.key()||cfg.key()===badKey||Date.now()<nextTry)return;checking=true;
  get(function(s,j,sent){
    checking=false;
    if(s===200&&j&&j.ok){data=j;mountBtn();}
    else if(s===200&&j&&j.configured===false){mountBtn();}
    else if(s===401||s===0){if(sent&&sent===cfg.key())badKey=sent;hide();}
    else if((s===502||s===503)&&j&&j.configured!==false){mountBtn();}
    else if(s===-1||s>=500){nextTry=Date.now()+60000;}
  });
}
function watch(){
  if(cfg.key()){if(!btn||btn.hidden)check();}else if(btn&&!btn.hidden){hide();close();}
}
setTimeout(function(){check();setInterval(watch,4000);},1500);
document.addEventListener('visibilitychange',function(){if(!document.hidden)watch();});
})();
