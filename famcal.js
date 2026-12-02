/* Calendar pop-out for the in-car hubs. Plain ES5, no libraries.
   Data comes from the private Worker endpoint GET /calendar (needs the pairing key this screen already stores).
   Month grid + upcoming list. Events are tagged with calendar name and color.
   Nothing about the feeds lives in this file. An unpaired screen never gets a working button. */
(function(){
var cfg=window.FAMCAL||{};
if(!cfg.worker||!cfg.key)return;
var btn=null,box=null,list=null,grid=null,upB=null,dnB=null,upd=null,data=null,loading=false,tick=0;
var viewY=0,viewM=0,selDate='',todayYmd='';
function $(i){return document.getElementById(i);}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function calColor(s){s=String(s||'');return /^#[0-9A-Fa-f]{3,8}$/.test(s)?s:'';}
function pad(n){return (n<10?'0':'')+n;}
function ymd(y,m,d){return y+'-'+pad(m)+'-'+pad(d);}
function nyParts(ms){
  try{
    var o={},f=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hourCycle:'h23'});
    f.formatToParts(new Date(ms)).forEach(function(p){if(p.type!=='literal')o[p.type]=p.value;});
    return {y:+o.year,m:+o.month,d:+o.day,ymd:o.year+'-'+o.month+'-'+o.day};
  }catch(e){
    var d=new Date(ms);return {y:d.getFullYear(),m:d.getMonth()+1,d:d.getDate(),ymd:ymd(d.getFullYear(),d.getMonth()+1,d.getDate())};
  }
}
function weekdayNY(y,m,d){
  try{
    var w=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short'}).format(new Date(Date.UTC(y,m-1,d,17,0,0)));
    return {Sun:0,Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6}[w]||0;
  }catch(e){return new Date(y,m-1,d).getDay();}
}
function dim(y,m){return new Date(Date.UTC(y,m,0)).getUTCDate();}
function get(cb){
  var k=cfg.key();if(!k){cb(0);return;}
  var done=false,ac=window.AbortController?new AbortController():null;
  var t=setTimeout(function(){if(done)return;done=true;if(ac)try{ac.abort();}catch(e){}cb(-1,null,k);},15000);
  fetch(cfg.worker()+'/calendar?days=42',{headers:{'X-Access-Key':k},cache:'no-store',signal:ac?ac.signal:undefined}).then(function(r){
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
  '#famcal .fcmain{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;gap:8px;overflow:hidden}'+
  '#famcal .fclist{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--line,#1f2d3d);border-radius:14px;background:var(--p2,#0a121b);padding:8px 14px 14px}'+
  '#famcal .fcnav{flex:none;display:flex;align-items:center;gap:8px}'+
  '#famcal .fcnav h3{flex:1;margin:0;text-align:center;font-size:22px;font-weight:800;color:var(--acc2,var(--acc,#22d3ee))}'+
  '#famcal .fcnav button{flex:none;min-width:72px;height:52px;border-radius:12px;border:2px solid var(--acc,#22d3ee);background:rgba(34,211,238,.14);color:var(--acc2,var(--acc,#22d3ee));font-weight:800;font-size:18px;font-family:inherit;cursor:pointer;touch-action:manipulation}'+
  '#famcal .fcnav button:disabled{opacity:.35;cursor:default}'+
  '#famcal .fcgrid{flex:none;display:grid;grid-template-columns:repeat(7,1fr);gap:4px}'+
  '#famcal .fcdow{text-align:center;font-size:13px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;color:var(--mut,#8aa0b6);padding:2px 0}'+
  '#famcal .fcdaybtn{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-height:52px;padding:4px 2px;border-radius:10px;border:1px solid var(--line,#1f2d3d);background:var(--p,#0c1620);color:var(--fg,#e8f1fa);font-weight:800;font-size:18px;font-family:inherit;cursor:pointer;touch-action:manipulation}'+
  '#famcal .fcdaybtn .dots{display:flex;gap:3px;height:6px}'+
  '#famcal .fcdaybtn .dots i{width:6px;height:6px;border-radius:50%;background:currentColor}'+
  '#famcal .fcdaybtn.out{opacity:.28;cursor:default}'+
  '#famcal .fcdaybtn.past{opacity:.5}'+
  '#famcal .fcdaybtn.today{border-color:var(--acc,#22d3ee);box-shadow:0 0 0 2px var(--acc,#22d3ee);color:var(--acc2,var(--acc,#22d3ee))}'+
  '#famcal .fcdaybtn.sel{background:rgba(34,211,238,.2);border-color:var(--acc,#22d3ee)}'+
  '#famcal .fcdaybtn.has{border-color:#3a5168}'+
  '#famcal .fcsec{margin-top:10px;padding-bottom:4px;border-bottom:2px solid var(--acc,#22d3ee);display:flex;align-items:baseline;gap:10px}'+
  '#famcal .fcsec b{font-size:22px;color:var(--acc2,var(--acc,#22d3ee))}#famcal .fcsec span{font-size:15px;color:var(--mut,#8aa0b6)}'+
  '#famcal .fcev{display:flex;gap:14px;padding:9px 2px 9px 10px;border-bottom:1px solid var(--line,#1f2d3d);border-left:6px solid var(--cal,var(--acc,#22d3ee));align-items:flex-start}'+
  '#famcal .fct{flex:none;width:112px;font-size:20px;font-weight:800;line-height:1.2}#famcal .fct small{display:block;font-size:14px;font-weight:600;color:var(--mut,#8aa0b6)}'+
  '#famcal .fcn{min-width:0;flex:1;font-size:21px;font-weight:700;line-height:1.25;word-wrap:break-word}'+
  '#famcal .fccal{display:block;margin-top:3px;font-size:14px;font-weight:800;letter-spacing:.2px}'+
  '#famcal .fcn small{display:block;font-size:15px;font-weight:500;color:var(--mut,#8aa0b6)}'+
  '#famcal .fcev.past{opacity:.45}'+
  '#famcal .fcnone{padding:8px 2px;font-size:16px;color:var(--mut,#8aa0b6)}'+
  '#famcal .fclegs{display:flex;flex-wrap:wrap;gap:8px 14px;padding:4px 2px 6px}'+
  '#famcal .fcleg{display:inline-flex;align-items:center;gap:6px;font-size:14px;font-weight:700;color:var(--mut,#8aa0b6)}'+
  '#famcal .fcleg i{flex:none;width:12px;height:12px;border-radius:4px;background:currentColor}'+
  '#famcal .fcmsg{padding:30px 10px;font-size:22px;text-align:center;color:var(--mut,#8aa0b6)}'+
  '#famcal .fcpg{flex:none;width:104px;display:flex;flex-direction:column;gap:8px}'+
  '#famcal .fcpg button{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;border-radius:14px;border:2px solid var(--acc,#22d3ee);background:rgba(34,211,238,.14);color:var(--acc2,var(--acc,#22d3ee));font-weight:800;font-size:20px;font-family:inherit;cursor:pointer;touch-action:manipulation;padding:0}'+
  '#famcal .fcpg button svg{width:44px;height:44px;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}'+
  '#famcal .fcpg button:disabled{border-color:var(--line,#1f2d3d);background:var(--p2,#0a121b);color:#4a5a6a;cursor:default}'+
  '#famcal .fcpg .fctoday{flex:.6}'+
  '#famcalOpen{display:inline-flex;align-items:center;justify-content:center;gap:10px;cursor:pointer;touch-action:manipulation;font-family:inherit}'+
  '#famcalOpen[hidden]{display:none!important}'+
  '#famcalOpen.mcbtn,#famcalOpen.calbtn{flex:1 1 0;min-width:0;min-height:72px;padding:10px 16px;border-radius:14px;border:2px solid var(--acc,#22d3ee);background:linear-gradient(90deg,#0a1724,#0d2a22);color:var(--fg,#e8f1fa);font-weight:800;font-size:26px;letter-spacing:.3px}'+
  '#famcalOpen.mcbtn svg.i,#famcalOpen.calbtn svg.i{width:30px;height:30px;flex:none;stroke:currentColor;fill:none;stroke-width:2;color:var(--acc,#22d3ee)}'+
  '#famcalOpen.calbtn{width:100%;margin:0 0 8px;background:linear-gradient(90deg,rgba(180,124,255,.22),#0a121b 55%);border-color:var(--acc,#b47cff);color:var(--fg,#e8f1fa)}'+
  '@media (max-width:640px){#famcal .fct{width:86px;font-size:17px}#famcal .fcn{font-size:18px}#famcal .fcpg{width:84px}#famcal .fctop h2{font-size:20px}#famcal .fcdaybtn{min-height:44px;font-size:16px}}';
  document.head.appendChild(s);
}
function byDate(){
  var map={},i,j,d,e;
  if(!data||!data.days)return map;
  for(i=0;i<data.days.length;i++){
    d=data.days[i];
    map[d.date]=d;
  }
  return map;
}
function calsList(){
  var cals=(data&&data.cals)||[],seen={},i,j,e;
  if(cals.length||!data)return cals;
  for(i=0;i<data.days.length;i++){
    for(j=0;j<(data.days[i].events||[]).length;j++){
      e=data.days[i].events[j];
      if(e.cal&&!seen[e.cal]){seen[e.cal]=1;cals.push({name:e.cal,color:calColor(e.color)});}
    }
  }
  return cals;
}
function evHtml(e,past){
  var col=calColor(e.color);
  return '<div class="fcev'+(past?' past':'')+'"'+(col?' style="--cal:'+esc(col)+'"':'')+'><div class="fct">'+(e.allDay?'All day':esc(e.t)+(e.e?'<small>to '+esc(e.e)+'</small>':''))+'</div><div class="fcn">'+esc(e.title)+(e.cal?'<span class="fccal"'+(col?' style="color:'+esc(col)+'"':'')+'>'+esc(e.cal)+'</span>':'')+(e.loc?'<small>'+esc(e.loc)+'</small>':'')+'</div></div>';
}
function dayLabel(ds,info){
  if(info&&(info.label==='Today'||info.label==='Tomorrow'))return info.label;
  try{
    var p=ds.split('-');
    var dt=new Date(Date.UTC(+p[0],+p[1]-1,+p[2],17,0,0));
    return dt.toLocaleDateString('en-US',{timeZone:'America/New_York',weekday:'long'});
  }catch(e){return ds;}
}
function mdLabel(ds,info){
  if(info&&info.md)return info.md;
  try{
    var p=ds.split('-');
    var dt=new Date(Date.UTC(+p[0],+p[1]-1,+p[2],17,0,0));
    return dt.toLocaleDateString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric'});
  }catch(e){return ds;}
}
function buildGrid(){
  if(!grid)return;
  var months=['January','February','March','April','May','June','July','August','September','October','November','December'];
  var mh=$('fcmonth');if(mh)mh.textContent=months[viewM-1]+' '+viewY;
  var map=byDate(),first=weekdayNY(viewY,viewM,1),days=dim(viewY,viewM);
  var last=ymd(viewY,viewM,days);
  var prevB=$('fcprev'),nextB=$('fcnext');
  if(prevB)prevB.disabled=!data||!data.days.length||data.days[0].date>=ymd(viewY,viewM,1);
  if(nextB)nextB.disabled=!data||!data.days.length||data.days[data.days.length-1].date<=last;
  var h='',i,dow=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  for(i=0;i<7;i++)h+='<div class="fcdow">'+dow[i]+'</div>';
  var cell,date,info,evs,cls,dots,k,col,seen;
  for(cell=0;cell<42;cell++){
    var day=cell-first+1;
    if(day<1||day>days){h+='<div class="fcdaybtn out" aria-hidden="true"></div>';continue;}
    date=ymd(viewY,viewM,day);
    info=map[date];
    evs=(info&&info.events)||[];
    cls='fcdaybtn';
    if(date===todayYmd)cls+=' today';
    if(date===selDate)cls+=' sel';
    if(date<todayYmd)cls+=' past';
    if(evs.length)cls+=' has';
    dots='';seen={};
    for(k=0;k<evs.length;k++){
      col=calColor(evs[k].color)||'#8aa0b6';
      if(seen[col])continue;seen[col]=1;
      if(Object.keys(seen).length>3)break;
      dots+='<i style="background:'+esc(col)+'"></i>';
    }
    h+='<button type="button" class="'+cls+'" data-date="'+date+'" aria-label="'+esc(mdLabel(date,info)+(evs.length?(' · '+evs.length+' events'):''))+'">'+day+(dots?'<span class="dots">'+dots+'</span>':'')+'</button>';
  }
  grid.innerHTML=h;
}
function renderList(){
  if(!list)return;
  if(!data){return;}
  var map=byDate(),now=Date.now(),h='',cals=calsList(),k,info,evs,j,e,past,n,i,d,shown=0;
  if(cals.length){
    h+='<div class="fclegs">';
    for(k=0;k<cals.length;k++){
      h+='<span class="fcleg"><i style="background:'+(calColor(cals[k].color)||'#8aa0b6')+'"></i>'+esc(cals[k].name)+'</span>';
    }
    h+='</div>';
  }
  info=map[selDate];
  evs=(info&&info.events)||[];
  h+='<div class="fcsec"><b>'+esc(selDate===todayYmd?'Today':dayLabel(selDate,info))+'</b><span>'+esc(mdLabel(selDate,info))+'</span></div>';
  if(selDate<todayYmd){h+='<div class="fcnone">Earlier days are not listed.</div>';}
  else if(!info){h+='<div class="fcnone">No details for this day yet.</div>';}
  else if(!evs.length){h+='<div class="fcnone">Nothing planned</div>';}
  else{
    for(j=0;j<evs.length;j++){
      e=evs[j];
      past=selDate===todayYmd&&!e.allDay&&(e.en?e.en:e.s)<now;
      h+=evHtml(e,past);
    }
  }
  h+='<div class="fcsec"><b>Upcoming</b><span>Next on the calendar</span></div>';
  n=0;var lastDay='';
  for(i=0;i<(data.days||[]).length && n<10;i++){
    d=data.days[i];
    if(selDate && d.date<=selDate && map[selDate])continue;
    evs=d.events||[];
    if(!evs.length)continue;
    for(j=0;j<evs.length && n<10;j++){
      e=evs[j];
      if(d.date===todayYmd&&!e.allDay&&(e.en?e.en:e.s)<now)continue;
      if(lastDay!==d.date){
        h+='<div class="fcsec"><b>'+esc(d.label==='Today'||d.label==='Tomorrow'?d.label:d.dow)+'</b><span>'+esc((d.label==='Today'||d.label==='Tomorrow'?d.dow+' ':'')+d.md)+'</span></div>';
        lastDay=d.date;
      }
      h+=evHtml(e,false);
      n++;
    }
  }
  if(!n)h+='<div class="fcnone">Nothing else coming up in the next few weeks.</div>';
  list.innerHTML=h;
}
function render(){
  if(!data){return;}
  var nowP=nyParts(Date.now());
  todayYmd=nowP.ymd;
  if(!viewY){viewY=nowP.y;viewM=nowP.m;}
  if(!selDate)selDate=todayYmd;
  buildGrid();
  renderList();
  var t=new Date(data.updated);
  var ts='';try{ts=isNaN(t)?'':t.toLocaleTimeString('en-US',{timeZone:'America/New_York',hour:'numeric',minute:'2-digit'})+' ET';}catch(e){}
  if(upd)upd.textContent='Synced'+(ts?' · '+ts:'');
  sync();
}
function sync(){if(!list)return;if(upB)upB.disabled=list.scrollTop<=2;if(dnB)dnB.disabled=list.scrollTop+list.clientHeight>=list.scrollHeight-2;}
function showMsg(t){if(list){list.innerHTML='<div class="fcmsg">'+esc(t)+'</div>';if(upd)upd.textContent='';if(grid)grid.innerHTML='';sync();}}
function shiftMonth(delta){
  viewM+=delta;
  while(viewM<1){viewM+=12;viewY--;}
  while(viewM>12){viewM-=12;viewY++;}
  var days=dim(viewY,viewM);
  var want=selDate?+selDate.slice(8):1;
  selDate=ymd(viewY,viewM,Math.min(want,days));
  if(selDate<todayYmd && todayYmd.indexOf(ymd(viewY,viewM,1).slice(0,7))===0)selDate=todayYmd;
  render();
}
function build(){
  if(box)return;css();
  box=document.createElement('div');box.id='famcal';box.hidden=true;
  box.setAttribute('role','dialog');box.setAttribute('aria-label','Calendar');
  box.innerHTML='<div class="fctop"><h2>Calendar</h2><span class="fcupd" id="fcupd"></span><button type="button" class="fcx" id="fcx">Close</button></div>'+
  '<div class="fcbody"><div class="fcmain">'+
  '<div class="fcnav"><button type="button" id="fcprev" aria-label="Previous month">‹</button><h3 id="fcmonth"></h3><button type="button" id="fcnext" aria-label="Next month">›</button></div>'+
  '<div class="fcgrid" id="fcgrid"></div>'+
  '<div class="fclist" id="fclist"></div></div><div class="fcpg">'+
  '<button type="button" id="fcup" aria-label="Scroll up"><svg viewBox="0 0 24 24"><path d="M5 15l7-7 7 7"/></svg>Up</button>'+
  '<button type="button" class="fctoday" id="fctoday">Today</button>'+
  '<button type="button" id="fcdn" aria-label="Scroll down">Down<svg viewBox="0 0 24 24"><path d="M5 9l7 7 7-7"/></svg></button></div></div>';
  document.body.appendChild(box);
  list=$('fclist');grid=$('fcgrid');upB=$('fcup');dnB=$('fcdn');upd=$('fcupd');
  $('fcx').onclick=close;
  upB.onclick=function(){list.scrollTop=Math.max(0,list.scrollTop-Math.round(list.clientHeight*.8));sync();};
  dnB.onclick=function(){list.scrollTop=list.scrollTop+Math.round(list.clientHeight*.8);sync();};
  $('fctoday').onclick=function(){
    var p=nyParts(Date.now());viewY=p.y;viewM=p.m;selDate=p.ymd;if(data)render();if(list){list.scrollTop=0;sync();}
  };
  $('fcprev').onclick=function(){shiftMonth(-1);};
  $('fcnext').onclick=function(){shiftMonth(1);};
  grid.onclick=function(ev){
    var b=ev.target.closest?ev.target.closest('button[data-date]'):null;
    if(!b)return;
    selDate=b.getAttribute('data-date');
    if(data)render();
    if(list){list.scrollTop=0;sync();}
  };
  list.onscroll=sync;
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&box&&!box.hidden)close();});
}
function load(){
  if(loading)return;loading=true;
  get(function(s,j,sent){
    loading=false;
    if(s===401||s===0){if(sent&&sent===cfg.key())badKey=sent;hide();close();return;}
    if(s===200&&j&&j.ok){data=j;if(box&&!box.hidden)render();return;}
    if(box&&!box.hidden&&!data)showMsg(j&&j.configured===false?'The calendar is not connected yet.':(s===-1?'Calendar is slow to load. Try again in a moment.':'Calendar is refreshing. Try again in a moment.'));
  });
}
function open(){
  build();box.hidden=false;
  if(data&&Date.now()-Date.parse(data.updated)>4*3600000)data=null;
  if(data)render();else showMsg('Loading calendar…');
  if(list){list.scrollTop=0;sync();}
  load();
  clearInterval(tick);tick=setInterval(function(){if(box&&!box.hidden&&!document.hidden)load();},300000);
}
function close(){if(box)box.hidden=true;clearInterval(tick);}
function hide(){if(btn)btn.hidden=true;data=null;}
function btnHtml(){return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>Calendar';}
function mountBtn(){
  css();
  if(btn){btn.hidden=false;return;}
  btn=$('famcalOpen');
  if(!btn){
    btn=document.createElement('button');btn.type='button';btn.id='famcalOpen';
    if(cfg.mount)cfg.mount(btn);
    else document.body.appendChild(btn);
  }
  if(cfg.cls){if((' '+btn.className+' ').indexOf(' '+cfg.cls+' ')<0)btn.className=(btn.className?btn.className+' ':'')+cfg.cls;}
  if(!btn.innerHTML)btn.innerHTML=btnHtml();
  btn.hidden=false;
  btn.onclick=open;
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
setTimeout(function(){check();setInterval(watch,4000);},400);
document.addEventListener('visibilitychange',function(){if(!document.hidden)watch();});
})();
