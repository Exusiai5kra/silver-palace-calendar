'use strict';
const dash=document.getElementById('dashboard');
function el(tag,text,cls){
 const n=document.createElement(tag);
 if(text!=null)n.textContent=text;
 if(cls)n.className=cls;
 return n
}
function link(label,href,download){
 const a=el('a',label);a.href=href;
 if(download)a.download=download;
 else{a.target='_blank';a.rel='noopener noreferrer'}
 return a
}
const dateNow=()=>new Date(Date.now()+28800000).toISOString().slice(0,10);

const button=(title,fn,cls)=>{const b=el('button',title,cls);b.type='button';b.onclick=fn;return b};
function selectBox(label,opts,fn){
 const s=el('select');s.setAttribute('aria-label',label);
 opts.forEach(([v,t])=>s.add(new Option(t,v)));s.onchange=fn;return s;
}
const scheduleState={months:new Set(),types:new Set(),expanded:false};
let calendarTimer;
function calendar(){
 let today=dateNow(),px=28;
 const day=86400000,first=phases[0][0],last=new Date(Date.parse(phases.at(-1)[1])-day).toISOString().slice(0,10);
 const months=[];
 for(let d=Date.parse(first);d<=Date.parse(last);d+=day){
   const m=new Date(d).toISOString().slice(0,7);
   if(m!==months.at(-1))months.push(m)
 }
 const md=s=>s.slice(5).replace('-','/');
 const at=(s,t='00:00:00')=>Date.parse(s+'T'+t+'+08:00');
 const pos=s=>(at(s)-at(first))/day;
 const days=pos(last)+1;
 const dateAt=i=>new Date(Date.parse(first)+i*day).toISOString().slice(0,10);
 const faces=calendarFaces;
 const byRow=new Map(),clocks=new Map(),pictures=new Map();
 for(const [from,to,row,type,title,body,src,art,cut,opens] of events){
  const start=from,end=to,label=row==='社区联动'&&end?'创作激励':row;
  const begin=opens?at(start,opens):null,finish=cut?at(end||start,cut):null;
  // Calendar bars use date boundaries. The published last day of 1.0 is inclusive.
  const left=pos(start),right=art==='all'?days:end?pos(end)+(inclusiveEnds.includes(end)?1:0):left;
  if(!byRow.has(label))byRow.set(label,[]);
  byRow.get(label).push({start,end,row:label,type,title,body,src,art,cut,opens,begin,finish,left,right})
 }
 const tabs=el('nav',undefined,'siteTabs'),gifts=el('section',undefined,'gifts');
 const {refreshAll:refreshCodes,findCard}=buildCodes(gifts);
 const pages={calendar:'活动日历',reminders:'截止与其他提醒',codes:'兑换码'};
 const isNote=name=>['截止提醒','邮件赠礼','社区联动','修复记录'].includes(name);
 let section='',layout='timeline',savedScroll=null,nextChange=Infinity;
 const filters={calendar:new Set(),reminders:new Set()};
 const list=el('div',undefined,'mobileAgenda');
 const entryNodes=new Map(),entries=[];
 for(const [row,items] of byRow){
   const page=isNote(row)?'reminders':'calendar';
   for(const item of items)entries.push({page,item,name:item.title,info:row+' · '+md(item.start),
     text:[row,item.type,item.title,item.body,item.start,item.end,md(item.start),item.end&&md(item.end)].join(' ').toLowerCase()})
 }
 entries.sort((a,b)=>a.page.localeCompare(b.page)||a.item.start.localeCompare(b.item.start));
 for(const item of giftCodes)entries.push({page:'codes',item,name:item.code,info:item.region,
   text:('兑换码 '+item.region+' '+item.code).toLowerCase()});
 const mode=selectBox('日历视图',[['timeline','时间轴'],['list','日程列表']],()=>{
   layout=mode.value;render()
 });
 mode.className='layoutToggle';
 for(const [id,title] of Object.entries(pages)){
   const a=el('a',title);a.href='#'+id;a.dataset.page=id;
   a.append(el('small',entries.filter(row=>row.page===id).length));tabs.append(a)
 }
 tabs.setAttribute('aria-label','资料分区');
 function showSection(){
   const id=location.hash.slice(1);
   const next=Object.hasOwn(pages,id)?id:'calendar';
   if(section===next)return;
   finishDrag();hideGuide();
   if(section==='calendar'&&!scroll.hidden)savedScroll=[scroll.scrollLeft,scroll.scrollTop];
   section=next;
   for(const a of tabs.children){
     if(a.dataset.page===section)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')
   }
   wrap.hidden=section==='codes';gifts.hidden=!wrap.hidden;
   toggleFilters.hidden=wrap.hidden;
   if(wrap.hidden)menu.textContent='☰ 菜单';
   if(drawer.open)drawer.close();
   if(wrap.hidden&&isFull())toggleFull();
   document.title='白银之城 · '+pages[section];
   if(wrap.hidden){
     refreshCodes();hideGuide();
     guideNav.update(section,gifts,giftCodes.length,[...gifts.querySelectorAll('.regionHeading h2')]);
     return
   }
   today=dateNow();
   scheduleState.types=filters[section];
   tools.replaceChildren();
   const types=[...new Set(events.filter(e=>isNote(e[2])===(section==='reminders')).map(e=>e[3]))];
   chips('月份',months,scheduleState.months,'months');
   chips('日程',types,scheduleState.types,'types');
   tools.append(toolbar);mode.hidden=section!=='calendar';
   render();
   if(section==='calendar'&&savedScroll&&!scroll.hidden){
     [scroll.scrollLeft,scroll.scrollTop]=savedScroll;sync()
   }
 }
 function when(r){
   const date=md(r.start)+(r.opens?' '+r.opens:'')+(r.art==='all'?' 起 · 常驻':r.end?' — '+md(r.end):'');
   return date+(r.cut?' '+r.cut:'')+(r.end?' · '+(r.right-r.left)+' 天':'')
 }
 function buildList(rows){
   const groups=['正在进行','今天与即将开始','常驻与已开放节点','已结束'];
   const bucket=r=>{
     if(r.start>today||r.begin>Date.now())return 1;
     if(r.finish!==null?r.finish<=Date.now():r.end&&r.end<today)return 3;
     return r.end?0:r.start===today?1:2
   };
   for(const [index,title] of groups.entries()){
     const items=rows.filter(r=>bucket(r)===index);
     if(!items.length)continue;
     const key=r=>index===1?r.start:r.end||r.start;
     items.sort((a,b)=>key(a).localeCompare(key(b))*(index>1?-1:1));
     list.append(el('h2',title+' · '+items.length));
     for(const r of items){
       const box=makeCard(r);box.prepend(el('small',r.row,'rowLabel'));list.append(box)
     }
   }
 }

 const wrap=el('div',undefined,'schedule'),tools=el('div',undefined,'scheduleTools'),board=el('div',undefined,'scheduleBoard');
 const toolbar=el('div',undefined,'line'),summary=el('span',undefined,'low');
 summary.setAttribute('aria-live','polite');
 const sidebar=document.getElementById('sidebar');
 const drawer=el('dialog',undefined,'sideDrawer');
 drawer.setAttribute('aria-label','导航与筛选');
 const compactNav=matchMedia('(max-width: 1024px), (max-width:1180px) and (pointer:coarse)');
 let collapsed=false;
 const closeSide=button('‹ 收起',()=>{
   if(drawer.open)drawer.close();
   else{collapsed=true;mountNav();menu.focus({preventScroll:true})}
 },'closeSide');
 const menu=button('☰ 菜单',()=>{
   if(inDrawer()){
     if(!drawer.open)drawer.showModal()
   }else{
     collapsed=false;mountNav();closeSide.focus({preventScroll:true})
   }
   menu.setAttribute('aria-expanded','true')
 },'sideMenu');
 menu.setAttribute('aria-label','打开导航与筛选');
 menu.setAttribute('aria-controls','sidebar');
 const inDrawer=()=>compactNav.matches||isFull();
 function mountNav(){
   const overlay=inDrawer();
   if(drawer.open)drawer.close();
   if(overlay){
     (isFull()?wrap:dash).append(drawer);
     drawer.append(sidebar)
   }else{
     dash.prepend(sidebar)
   }
   sidebar.hidden=!overlay&&collapsed;
   menu.hidden=!overlay&&!collapsed;
   menu.setAttribute('aria-expanded',String(menu.hidden));
   closeSide.textContent=overlay?'关闭 ×':'‹ 收起';
   dash.classList.toggle('withSide',menu.hidden)
 }
 drawer.onclose=()=>menu.setAttribute('aria-expanded',String(menu.hidden));
 drawer.onclick=e=>{
   if(e.target!==drawer)return;
   const rect=drawer.getBoundingClientRect();
   if(e.clientX>rect.right||e.clientX<rect.left)drawer.close()
 };
 tabs.addEventListener('click',e=>{
   if(drawer.open&&e.target.closest('a'))drawer.close()
 });
 sidebar.querySelector('header').prepend(closeSide);
 const resources=sidebar.querySelector('.links');
 const toggleFilters=el('details',undefined,'filterGroup');
 toggleFilters.open=true;toggleFilters.append(el('summary','筛选与视图'),tools);
 sidebar.append(el('div','资料目录','railLabel'),tabs,toggleFilters,resources);
 resources.prepend(el('div','设置与来源','railLabel'));
 resources.append(link('官方日历 ↗',sources[43].source),el('small','资料更新 '+updated+' · UTC+8','railStamp'));
 const help=el('p','资料更新 '+updated+' · UTC+8 · 持续天数按官方日期跨度计算，不足整日的时刻以公告为准。','low intro');
 function chips(name,options,set,key){
   const line=el('div',undefined,'chipline');line.setAttribute('role','group');line.setAttribute('aria-label',name+'多选');
   line.append(el('strong',name));
   for(const value of ['',...options]){
    const b=button(!value?'全部':value,()=>{
     if(!value)set.clear();else if(set.has(value))set.delete(value);else set.add(value);
     if(set.size===options.length)set.clear();
     render()
    },'pick');
    b.dataset.filter=key;b.dataset.value=value;line.append(b)
   }
   tools.append(line)
 }
 toolbar.append(summary,button('重置筛选',()=>{scheduleState.types.clear();scheduleState.months.clear();render()}));
 wrap.append(board,help);dash.append(wrap,gifts,drawer);

 const nav=el('div',undefined,'timeNav'),scroll=el('div',undefined,'timeScroll'),track=el('div',undefined,'timeTrack');
 const rail=el('input'),windowLabel=el('small'),nowLabel=el('span',undefined,'nowDate');
 const scale=selectBox('时间轴比例',[['20','紧凑 · 20 像素/天'],['28','标准 · 28 像素/天'],['42','宽松 · 42 像素/天']],()=>{
  const center=(scroll.scrollLeft+visible()/2)/px;
  px=Number(scale.value);render(center)
 });
 scale.value=String(px);
 scroll.tabIndex=0;scroll.setAttribute('role','region');scroll.setAttribute('aria-label','版本时间轴，左右滚动浏览，方向键移动一周');
 rail.type='range';rail.min='0';rail.step='1';rail.value='0';rail.setAttribute('aria-label','横向滚动时间轴');
 rail.oninput=()=>scroll.scrollLeft=Number(rail.value);
 const visible=()=>Math.max(1,scroll.clientWidth-(track.querySelector('.laneName')?.offsetWidth||0));
 function moveTo(i){scroll.scrollLeft=Math.max(0,i*px-visible()/2);sync()}
 function sync(){
  const x=scroll.scrollLeft,lo=Math.max(0,Math.floor(x/px)),hi=Math.min(days-1,Math.ceil((x+visible())/px)-1);
  rail.max=String(Math.max(0,scroll.scrollWidth-scroll.clientWidth));rail.value=String(x);
  rail.disabled=Number(rail.max)===0;
  windowLabel.textContent=md(dateAt(lo))+' – '+md(dateAt(Math.max(lo,hi)));
  rail.setAttribute('aria-valuetext',windowLabel.textContent);
  prev.disabled=x<1;next.disabled=x>=Number(rail.max)-1;
 }
 function panTo(left){
   const behavior=matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth';
   scroll.scrollTo({left,behavior})
 }
 function step(n){panTo(scroll.scrollLeft+n*px)}
 const prev=button('← 7天',()=>step(-7)),next=button('7天 →',()=>step(7));
 const locate=button('定位今天',()=>panTo((pos(today)+0.5)*px-visible()/2));
 nav.append(prev,locate,next,rail,windowLabel,scale);
 scroll.onscroll=sync;
 scroll.onkeydown=e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step(e.key==='ArrowLeft'?-7:7)}
 };
 scroll.onwheel=e=>{
  if(e.shiftKey&&!e.deltaX&&e.deltaY){e.preventDefault();scroll.scrollLeft+=e.deltaY}
 };
 scroll.append(track);
 const reminders=el('div',undefined,'reminders'),empty=el('p','这组筛选没有匹配的日程。','noneHere');
 const bar=el('div',undefined,'timeBar'),modes=el('div',undefined,'timeModes');
 const expand=button('展开全部行',()=>setExpanded(!scheduleState.expanded),'expandRows');
 const full=button('全屏',toggleFull,'fullCalendar');
 modes.append(expand,full);bar.append(nav,modes);
 board.append(bar,scroll,list,reminders,empty);
 toolbar.prepend(nowLabel);toolbar.append(mode);

 // A normal device viewport keeps the controls readable. Fit only the time grid.
 const fitGrid=matchMedia('(max-width:760px), (max-width:1180px) and (pointer:coarse)');
 const gridScale=selectBox('时间轴缩放',[['1','适应屏宽'],['1.25','125%'],['1.5','150%'],['2','200%'],['3','300%']],()=>{
   const center=(scroll.scrollLeft+visible()/2)/px;
   hideGuide();fitTimeline();moveTo(center);pinDates()
 });
 gridScale.value='1.5';
 gridScale.className='gridScale';nav.append(gridScale);
 const fullLabels=Array.from(scale.options,o=>o.text);
 function fitTimeline(){
   const mobile=fitGrid.matches;
   dash.classList.toggle('fitTimeline',mobile);
   if(gridScale.hidden===mobile||!scale.dataset.ready){
     [...scale.options].forEach((option,i)=>{
       option.text=mobile?fullLabels[i].split(' · ')[0]+'间距':fullLabels[i]
     });
     scale.dataset.ready='true'
   }
   gridScale.hidden=!mobile;
   if(!mobile){
     scroll.style.removeProperty('zoom');
     scroll.style.removeProperty('--grid-height');
     return
   }
   if(!board.clientWidth)return;
   const ratio=board.clientWidth/1200*Number(gridScale.value);
   scroll.style.zoom=String(ratio);
   scroll.style.setProperty('--grid-height',(100/ratio)+'dvh')
 }
 fitGrid.addEventListener('change',()=>{hideGuide();fitTimeline();sync();pinDates()});
 fitTimeline();
 const zoomSelect=document.getElementById('pageZoom');
 const pageRatio=()=>scroll.offsetWidth?scroll.getBoundingClientRect().width/scroll.offsetWidth:1;
 function applyZoom(){
   dash.style.setProperty('--page-scale',zoomSelect.value);
   dash.style.setProperty('--view-height',(100/Number(zoomSelect.value))+'dvh')
 }
 try{
   const value=localStorage.getItem('silver-calendar-scale');
   if([...zoomSelect.options].some(o=>o.value===value))zoomSelect.value=value
 }catch{}
 applyZoom();
 zoomSelect.onchange=()=>{
   const center=scroll.scrollLeft+visible()/2;
   hideGuide();applyZoom();
   if(!scroll.hidden&&!wrap.hidden)moveTo(center/px);
   try{localStorage.setItem('silver-calendar-scale',zoomSelect.value)}catch{}
   pinDates()
 };
 const isFull=()=>document.fullscreenElement===wrap||wrap.classList.contains('pageFull');
 function pinDates(){
   const header=track.querySelector('.timeHeader');
   if(!header||scroll.hidden)return;
   const bounds=scroll.getBoundingClientRect(),ratio=pageRatio();
   // Sticky follows the inner scroller. Account for the outer page or fullscreen offset.
   const top=isFull()?wrap.getBoundingClientRect().top:0;
   const inset=Math.min(scroll.clientHeight-header.offsetHeight,(top-bounds.top)/ratio-scroll.clientTop);
   header.style.top=Math.max(0,inset)+'px';
 }
 function setExpanded(on){
   const delta=scroll.scrollTop;
   const edge=isFull()?wrap.getBoundingClientRect().top:0;
   const ratio=pageRatio(),offset=(edge-scroll.getBoundingClientRect().top)/ratio;
   scheduleState.expanded=on;
   wrap.classList.toggle('allRows',on);
   expand.textContent=on?'收起行':'展开全部行';
   expand.setAttribute('aria-pressed',String(on));
   if(!scroll.hidden){
     if(on&&delta){
       scroll.scrollTop=0;
       if(isFull())wrap.scrollBy(0,fitGrid.matches?delta*ratio:delta);else window.scrollBy(0,delta*ratio)
     }else if(!on&&offset>1){
       scroll.scrollIntoView({block:'start'});
       scroll.scrollTop=offset
     }
   }
   sync();pinDates()
 }
 let busy=false;
 function refreshFull(){
   const active=isFull();
   full.textContent=active?'退出全屏':'全屏';
   full.setAttribute('aria-pressed',String(active));
   full.title=active?'Esc 退出全屏':'仅显示活动日历';
   document.body.classList.toggle('calendarOverlay',wrap.classList.contains('pageFull'));
   if(!active)wrap.scrollTop=0;
   mountNav();fitTimeline();sync();pinDates()
 }
 async function toggleFull(){
   if(busy)return;
   busy=true;
   try{
     if(document.fullscreenElement===wrap)await document.exitFullscreen();
     else if(wrap.classList.contains('pageFull'))wrap.classList.remove('pageFull');
     else{
       try{await wrap.requestFullscreen()}
       catch{if(wrap.isConnected)wrap.classList.add('pageFull')}
     }
   }finally{busy=false;refreshFull()}
 }
 function escapeOverlay(e){
   if(e.key==='Escape'&&wrap.classList.contains('pageFull')&&!document.querySelector('dialog[open]'))toggleFull()
 }
 const listeners=new AbortController(),opts={signal:listeners.signal};
 function alignRow(heading){
   const lane=heading.closest('.lane');
   if(!lane)return;
   const from=scroll.scrollLeft/px,to=from+visible()/px;
   const spans=Array.from(lane.querySelectorAll('[data-start]'),band=>{
     const start=pos(band.dataset.start);
     return {start,end:start+Math.max(1,Number(band.dataset.days))}
   });
   if(!spans.length||spans.some(s=>s.start<to&&s.end>from))return;
   const nearest=spans.sort((a,b)=>Math.abs(a.start-from)-Math.abs(b.start-from))[0];
   moveTo(nearest.start+visible()/px*.35)
 }
 const guideNav=createGuide({pages,entries,menu,alignRow,signal:listeners.signal,visit:({page,item})=>{
   if(page!==section){
     history.pushState(null,'','#'+page);
     showSection()
   }
   if(page==='codes'){guideNav.locate(findCard(item));return}
   if(!entryNodes.has(item)){
     const types=scheduleState.types;
     if(types.size&&!types.has(item.type))types.add(item.type);
     if(!matchesFilters(item).length)scheduleState.months.add(item.start.slice(0,7));
     render()
   }
   const card=entryNodes.get(item);
   if(card&&track.contains(card))moveTo(item.left+0.5);
   guideNav.locate(card)
 }});
 const guide=el('div',undefined,'cursorRule'),tip=el('div',undefined,'cursorTip');
 const column=el('div',undefined,'cursorColumn');
 for(const el of [guide,tip,column]){el.setAttribute('aria-hidden','true');el.hidden=true}
 wrap.append(tip);
 let pointer=null,frame=0,activeDay=-1,activeLane=null,drag=null,tap=null;
 function markDay(day,lane){
   if(day===activeDay&&lane===activeLane)return;
   if(activeLane!==lane){
     activeLane?.classList.remove('rowFocus');
     lane?.classList.add('rowFocus')
   }
   if(activeDay!==day){
     const ticks=track.querySelector('.dateTicks')?.children;
     ticks?.[activeDay]?.classList.remove('dayFocus');
     ticks?.[day]?.classList.add('dayFocus')
   }
   for(const event of track.querySelectorAll('.timeBand,.pinEvent')){
     // A pin card may visually extend for many days, but only its anchor counts.
     const start=pos(event.dataset.start),length=Number(event.dataset.days);
     const hit=day>=0&&day>=start&&day<start+Math.max(length,1);
     event.classList.toggle('dateMatch',hit);
     event.classList.toggle('crossMatch',hit&&event.closest('.lane')===lane)
   }
   activeLane=lane;activeDay=day
 }
 function clearGuide(){
   guide.hidden=tip.hidden=column.hidden=true;markDay(-1,null)
 }
 function hideGuide(){pointer=null;tap=null;clearGuide()}
 function updateGuide(){
   frame=0;
   if(!pointer||drag?.moved||scroll.hidden||wrap.hidden||exportDialog.open){clearGuide();return}
   const bounds=scroll.getBoundingClientRect(),axis=track.querySelector('.axis').getBoundingClientRect();
   // Touch selection stays on the original activity and date when the timeline moves.
   const x=pointer.touch?axis.left+axis.width*pointer.fraction:pointer.x;
   const y=pointer.y;
   const zoom=axis.width/(days*px),origin=track.getBoundingClientRect().left;
   const left=track.querySelector('.laneName').getBoundingClientRect().right;
   const n=Math.floor((x-axis.left)/(px*zoom));
   const outsideY=y<Math.max(bounds.top,bar.getBoundingClientRect().bottom)||y>=bounds.top+scroll.clientHeight*zoom;
   if(x<left||x>=bounds.left+scroll.clientWidth*zoom||(!pointer.touch&&outsideY)||n<0||n>=days){
     clearGuide();return
   }
   const target=pointer.touch?pointer.target:document.elementFromPoint(x,y);
   if(!scroll.contains(target)){clearGuide();return}
   const lane=target.closest('.lane');
   markDay(n,lane);
   guide.hidden=tip.hidden=column.hidden=false;
   column.style.left=((axis.left-origin)/zoom+n*px)+'px';
   guide.style.left=(x-origin)/zoom+'px';
   const date=dateAt(n),label=(fitGrid.matches?md(date):date)+'  周'+'日一二三四五六'[new Date(date).getUTCDay()];
   if(tip.textContent!==label)tip.textContent=label;
   if(fitGrid.matches){
     const labelBox=windowLabel.getBoundingClientRect();
     const docked=labelBox.top<0;
     const box=docked?track.querySelector('.period').getBoundingClientRect():labelBox;
     tip.classList.toggle('onPeriod',docked);
     const width=docked?Math.min(90,box.height*5):box.width;
     tip.style.left=(docked?Math.max(left,Math.min(x-width/2,bounds.right-width-2)):box.left)+'px';
     tip.style.top=box.top+'px';
     tip.style.width=width+'px';
     tip.style.setProperty('--tip-height',box.height+'px');
     return
   }
   tip.classList.remove('onPeriod');tip.style.width='';
   const rect=tip.getBoundingClientRect(),tipZoom=rect.width/tip.offsetWidth;
   const period=track.querySelector('.period').getBoundingClientRect();
   tip.style.left=Math.max(left,Math.min(x-rect.width/2,bounds.right-rect.width-6))/tipZoom+'px';
   tip.style.top=(period.top+(period.height-rect.height)/2)/tipZoom+'px'
 }
 function requestGuide(){if(pointer&&!frame)frame=requestAnimationFrame(updateGuide)}
 // A tap pins the same guide as a mouse hover. Never capture a touch or suppress native gestures.
 document.addEventListener('pointerdown',e=>{
   if(e.pointerType!=='touch')return;
   tap=null;
   if(!e.isPrimary)return;
   if(!track.contains(e.target)){if(pointer?.touch)hideGuide();return}
   if(e.target.closest('a,button,input,select'))return;
   tap={id:e.pointerId,x:e.clientX,y:e.clientY}
 },opts);
 scroll.addEventListener('pointercancel',()=>{tap=null},opts);
 scroll.addEventListener('pointerup',e=>{
   if(e.pointerId!==tap?.id)return;
   const x=e.clientX,y=e.clientY;
   const distance=Math.hypot(x-tap.x,y-tap.y);
   tap=null;
   if(distance>10)return;
   const target=document.elementFromPoint(x,y);
   if(!track.contains(target)||target.closest('a,button,input,select'))return;
   const axis=track.querySelector('.axis').getBoundingClientRect();
   pointer={touch:true,target,fraction:(x-axis.left)/axis.width,y};
   requestGuide()
 },opts);
 // Mouse and pen start panning only after a short threshold.
 scroll.addEventListener('pointerdown',e=>{
   if(!e.isPrimary||e.button!==0||e.pointerType==='touch'||e.target.closest('a,button,input,select')||!track.contains(e.target))return;
   scroll.scrollTo({left:scroll.scrollLeft,top:scroll.scrollTop,behavior:'instant'});
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:scroll.scrollLeft,top:scroll.scrollTop,zoom:pageRatio(),moved:false};
   scroll.setPointerCapture(e.pointerId)
 },opts);
 function finishDrag(e){
   if(!drag||(e?.pointerId!=null&&e.pointerId!==drag.id))return;
   const id=drag.id;drag=null;scroll.classList.remove('dragging');
   if(scroll.hasPointerCapture(id))scroll.releasePointerCapture(id);
   if(e?.type==='pointerup'){pointer={x:e.clientX,y:e.clientY};requestGuide()}else hideGuide()
 }
 scroll.addEventListener('pointermove',e=>{
   if(e.pointerType==='touch'){
     if(tap&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>10)tap=null;
     return
   }
   if(drag&&drag.id===e.pointerId){
     if(!(e.buttons&1)){finishDrag(e);return}
     const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
     if(!drag.moved&&Math.hypot(dx,dy)<4)return;
     if(!drag.moved){drag.moved=true;scroll.classList.add('dragging');hideGuide()}
     scroll.scrollLeft=drag.left-dx/drag.zoom;
     if(!scheduleState.expanded)scroll.scrollTop=drag.top-dy/drag.zoom;
     return
   }
   pointer={x:e.clientX,y:e.clientY};requestGuide()
 },opts);
 for(const name of ['pointerup','pointercancel','lostpointercapture'])scroll.addEventListener(name,finishDrag,opts);
 scroll.addEventListener('dragstart',e=>{if(!e.target.closest('a'))e.preventDefault()},opts);
 scroll.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch'&&!pointer?.touch)hideGuide()},opts);
 window.addEventListener('scroll',requestGuide,{...opts,capture:true});
 window.addEventListener('resize',requestGuide,opts);
 window.addEventListener('blur',()=>{finishDrag();hideGuide()},opts);
 document.addEventListener('fullscreenchange',refreshFull,opts);
 document.addEventListener('keydown',escapeOverlay,opts);
 window.addEventListener('scroll',pinDates,{...opts,passive:true});
 wrap.addEventListener('scroll',pinDates,{...opts,passive:true});
 // Export the underlying rows instead of cropping the on-screen scroller.
 const exportDialog=el('dialog',undefined,'calendarExport');
 exportDialog.setAttribute('aria-label','导出日历长图');
 const exportTop=el('div',undefined,'line'),ranges=el('div',undefined,'line'),fields=el('div',undefined,'line');
 const startField=el('input'),endField=el('input'),description=el('p',undefined,'exportInfo');
 const canvas=el('canvas'),ctx=canvas.getContext('2d'),previewBox=el('div',undefined,'exportPreview');
 const savePng=button('下载 PNG',downloadPng,'accent');
 const formHelp=el('small','按当前月份和日程筛选导出全部匹配行，含首尾两天。倒计时为生成时的快照。');
 exportTop.append(el('h3','导出日历长图'),button('关闭',()=>exportDialog.close()));
 for(const [label,input] of [['开始日期',startField],['结束日期',endField]]){
   const name=el('label',label);input.type='date';input.min=first;input.max=last;
   input.setAttribute('aria-label',label);input.oninput=drawExport;name.append(input);fields.append(name)
 }
 const viewDates=()=>{
   if(scroll.hidden)return [first,last];
   const from=Math.max(0,Math.floor(scroll.scrollLeft/px));
   const to=Math.min(days-1,Math.ceil((scroll.scrollLeft+visible())/px)-1);
   return [dateAt(from),dateAt(Math.max(from,to))]
 };
 function setRange(a,b){startField.value=a;endField.value=b;drawExport()}
 const rangeView=button('当前视窗',()=>setRange(...viewDates()));
 const week=button('从今天起 7 天',()=>setRange(today,dateAt(Math.min(days-1,pos(today)+6))));
 ranges.append(rangeView,week,button('全部日期',()=>setRange(first,last)));
 for(const m of months){
   const from=m+'-01',until=new Date(Date.parse(from));until.setUTCMonth(until.getUTCMonth()+1,0);
   const end=until.toISOString().slice(0,10);
   ranges.append(button(m.slice(5)+' 月',()=>setRange(from<first?first:from,end>last?last:end)))
 }
 fields.append(savePng);previewBox.append(canvas);
 exportDialog.append(exportTop,ranges,fields,formHelp,description,previewBox);
 wrap.append(exportDialog);
 const exportButton=button('导出长图',()=>{
   week.disabled=today<first||today>last;rangeView.disabled=scroll.hidden;
   hideGuide();exportDialog.showModal();setRange(first,last);
 },'exportCalendar');
 modes.prepend(exportButton);
 exportDialog.onclose=()=>{canvas.width=canvas.height=1;exportButton.focus({preventScroll:true})};
 function matchesFilters(r,from=first,to=last){
   const {months:chosen,types:included}=scheduleState;
   if(isNote(r.row)!==(section==='reminders')||included.size&&!included.has(r.type))return [];
   const a=r.start>from?r.start:from,end=r.art==='all'?last:r.end||r.start;
   const b=end<to?end:to;
   return a>b?[]:months.filter(m=>(!chosen.size||chosen.has(m))&&m>=a.slice(0,7)&&m<=b.slice(0,7))
 }
 function drawExport(){
   const from=startField.value,to=endField.value;
   const invalid=!from||!to||from>to||from<first||to>last;
   savePng.disabled=true;previewBox.hidden=true;
   if(invalid){description.textContent='请选择 '+first+' 至 '+last+' 内的有效起止日期。';return}
   const n=pos(to)-pos(from)+1,unit=Math.max(29,Math.ceil(1110/n));
   const gutter=140,edge=24,area=n*unit,W=area+gutter+edge;
   const stamp=new Date(Date.now()+8*3600000).toISOString().slice(0,19).replace('T',' ');
   const font=(size,bold=false)=>(bold?'600 ':'')+size+'px "Microsoft YaHei UI",sans-serif';
   function split(str,width,f){
     ctx.font=f;const lines=[];let s='';
     for(const c of str){
       if(s&&ctx.measureText(s+c).width>width){lines.push(s);s=''}
       s+=c
     }
     if(s)lines.push(s);return lines
   }
   const badges=new Map([...clocks].map(([node,r])=>[r,node.textContent]));
   const layout=[];let y=164,count=0;
   for(const [name,items] of byRow){
     const rows=[];
     for(const r of items){
       if(!matchesFilters(r,from,to).length)continue;
       const point=r.left===r.right,begin=Math.max(0,r.left-pos(from)),end=Math.min(n,r.right-pos(from));
       const anchor=(begin+(point?0.5:0))*unit;
       const length=Math.max(0,(end-begin)*unit);
       const width=Math.min(area,Math.max(346,length)),left=Math.min(anchor,area-width);
       const timer=badges.get(r);
       const date=when(r)+(timer?'   ·   '+timer:'');
       const picture=pictures.get(r),icon=picture?.naturalWidth?picture:null;
       const inset=icon?(typeof r.art==='number'?76:103):0;
       const header=split(date,width-32,font(14,true)),title=split(r.title,width-32-inset,font(18,true)),body=split(r.body,width-32-inset,font(16));
       const height=34+header.length*20+Math.max(icon?66:0,title.length*26+body.length*23);
       let row=rows.find(a=>a.every(t=>left>=t.left+t.width||left+width<=t.left));
       if(!row){row=[];rows.push(row)}
       row.push({r,left,width,height,anchor,length,header,title,body,point,icon,inset});count++
     }
     if(rows.length){
       const top=y;
       for(const row of rows){
         const h=Math.max(...row.map(t=>t.height));
         for(const t of row){t.y=y;t.h=h}y+=h
       }
       layout.push({name,top,height:y-top,cards:rows.flat()});y+=6
     }
   }
   if(!count){description.textContent='这个日期范围没有符合筛选的日程，请调整范围或筛选项。';return}
   const H=y+55,ratio=Math.min(2,Math.sqrt(26000000/(W*H)),15000/H);
   canvas.width=Math.floor(W*ratio);canvas.height=Math.floor(H*ratio);ctx.scale(ratio,ratio);
   const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};
   const write=(s,x,y,size,color,bold=false)=>{ctx.font=font(size,bold);ctx.fillStyle=color;ctx.fillText(s,x,y)};
   rect(0,0,W,H,'#111929');
   write('白银之城   /   '+pages[section],edge,42,27,'#f6dfb6',true);
   write(from+'  —  '+to+'     ·     '+count+' 项',edge,74,17,'#cbd8f2');
   write('UTC+8   '+stamp+'  生成   ·   倒计时为生成时快照',W-435,43,15,'#9ec8d6');
   write('横线为日期跨度，圆点为单日节点。卡片宽度仅供阅读。',W-435,73,15,'#afbdd5');
   rect(edge,96,W-edge*2,56,'#213049');
   write('日期',edge+18,130,17,'#dfe9fb',true);
   for(let i=0;i<n;i++){
     const s=dateAt(pos(from)+i),x=gutter+i*unit;
     const color=s===today?'#83edd8':'#d7e3f5';
     rect(x,96,1,H-145,'#2b3b52');
     if(s===today)rect(x,96,unit,56,'#215552');
     ctx.textAlign='center';
     write(Number(s.slice(5,7))+'月',x+unit/2,116,12,color);
     write(s.slice(-2),x+unit/2,139,15,color,true);
     ctx.textAlign='left'
   }
   for(const group of layout){
     rect(edge,group.top,gutter-edge-6,group.height-4,'#23324a');
     ctx.textAlign='center';write(group.name,(gutter+edge)/2-3,group.top+group.height/2+4,16,'#e6edf8',true);ctx.textAlign='left';
     for(const t of group.cards){
       const x=gutter+t.left+13,mark=gutter+t.anchor;
       const accent=t.r.type==='截止'?'#ffabb4':t.r.start<phases[2][0]?'#ffcf90':t.r.start<phases[3][0]?'#ffafbc':'#97dafa';
       rect(gutter+t.left+2,t.y+5,t.width-4,t.h-9,t.r.type==='截止'?'#392638':'#1e2b41');
       if(t.point||!t.length){ctx.beginPath();ctx.arc(mark,t.y+7,5,0,Math.PI*2);ctx.fillStyle=accent;ctx.fill()}
       else rect(mark,t.y+4,t.length,5,accent);
       let baseline=t.y+29;
       for(const s of t.header){write(s,x,baseline,14,accent,true);baseline+=20}
       if(t.icon){
         const icon=t.icon,w=t.inset-12,h=64,scale=Math.max(w/icon.naturalWidth,h/icon.naturalHeight);
         ctx.save();ctx.beginPath();
         if(typeof t.r.art==='number')ctx.arc(x+32,baseline+17,32,0,Math.PI*2);
         else ctx.rect(x,baseline-15,w,h);
         ctx.clip();ctx.drawImage(icon,x+(w-icon.naturalWidth*scale)/2,baseline-15+(h-icon.naturalHeight*scale)/2,icon.naturalWidth*scale,icon.naturalHeight*scale);ctx.restore()
       }
       baseline+=5;
       for(const s of t.title){write(s,x+t.inset,baseline,18,'#fff6e8',true);baseline+=26}
       for(const s of t.body){write(s,x+t.inset,baseline,16,'#d2dcee');baseline+=23}
     }
   }
   write('Silver Palace    /    官方日历整理     ·     日期为月/日，时刻以所在服务器最新公告为准。',edge,H-22,15,'#a6b8d2');
   description.textContent=count+' 项 · '+canvas.width+' × '+canvas.height+' px · PNG';
   previewBox.hidden=false;previewBox.scrollTop=0;savePng.disabled=false
 }
 async function downloadPng(){
   const name='白银之城_日历_'+startField.value+'_'+endField.value+'.png';
   savePng.disabled=true;
   try{
     const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
     if(!blob)throw Error('PNG');
     const url=URL.createObjectURL(blob),a=link('保存',url,name);
     exportDialog.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
   }catch{description.textContent='图片生成失败，请缩短日期范围重试。'}
   finally{savePng.disabled=false}
 }
 function tick(now=Date.now()){
  if(section==='codes'){refreshCodes();return}
  const date=new Date(now+8*3600000).toISOString().slice(0,10);
  if(date!==today||now>=nextChange){today=date;render((scroll.scrollLeft+visible()/2)/px);return}
  nowLabel.textContent='今天 '+today;
  locate.disabled=today<first||today>last;
  const marker=track.querySelector('.nowLine');
  if(marker)marker.style.left=((now-at(first))/day*px)+'px';
  const pad=n=>String(n).padStart(2,'0');
  for(const [badge,r] of clocks){
    const toStart=pos(r.start)-pos(today),toEnd=r.end?pos(r.end)-pos(today):null;
    let state='',text='';
    if(r.begin>now){
     const secs=Math.ceil((r.begin-now)/1000),d=Math.floor(secs/86400);
     text='距开启 '+(d?d+'天 ':'')+pad(Math.floor(secs/3600)%24)+':'+pad(Math.floor(secs/60)%60)+':'+pad(secs%60);
     state='future'
    }else if(toStart>0&&r.type!=='截止'){text='距开启日 '+toStart+' 天';state='future'}
    else if(r.finish!==null){
     const secs=Math.ceil((r.finish-now)/1000);
     if(secs<=0){text='已截止';state='past'}
     else{
      const d=Math.floor(secs/86400);
      text='剩余 '+(d?d+'天 ':'')+pad(Math.floor(secs/3600)%24)+':'+pad(Math.floor(secs/60)%60)+':'+pad(secs%60);
      if(r.cut.length===5)text=secs<60?'不足 1 分钟':'约剩 '+(d?d+'天 ':'')+Math.floor(secs/3600)%24+'小时 '+Math.floor(secs/60)%60+'分';
      state=secs<=86400?'soon':'live'
     }
    }else if(r.type==='截止'){
     text=toStart>0?'距截止日 '+toStart+' 天':toStart===0?'今日截止 · 时刻未公布':'已过截止日';
     state=toStart<0?'past':toStart<=1?'soon':'date'
    }else if(toEnd!==null){
     const boundary=r.type==='版本'?'版本末日':'换期日';
     text=toEnd>0?'距'+boundary+' '+toEnd+' 天':toEnd===0?'今天为'+boundary:'已过'+boundary;
     state=toEnd<0?'past':'date'
    }else{text=toStart===0?'今日开启 · 时刻未定':'截止未公布';state='date'}
    if(badge.textContent!==text)badge.textContent=text;
    if(badge.dataset.state!==state)badge.dataset.state=state
  }
 }
 function makeCard(r){
   const box=el('section',undefined,'slot'),head=el('div',undefined,'slotHead');
   entryNodes.set(r,box);
   box.dataset.type=r.type;box.dataset.day=r.start;box.dataset.end=r.end;
   const permanent=r.art==='all';
   const stamp=when(r);
   const src=sources[r.src],anchor=link('来源 ↗',src.source);
   anchor.title=src.title;
   anchor.setAttribute('aria-label',r.title+' · '+anchor.title);
   head.append(el('time',stamp),anchor);
   if(!permanent&&(['卡池','活动','截止','版本'].includes(r.type)||r.finish!==null)){
     const timer=el('small',undefined,'remaining');clocks.set(timer,r);head.insertBefore(timer,anchor)
   }
   const body=el('div',undefined,'slotBody'),copy=el('div');
   if(r.art!=null&&!permanent){
     const img=el('img'),portrait=typeof r.art==='number';img.alt='';
     img.className=portrait?'portrait':'motive';
     img.src='data:image/webp;base64,'+(portrait?faces[r.art]:thumbs[r.art]);
     pictures.set(r,img);body.append(img)
   }
   copy.append(el('h3',r.title),el('p',r.body));body.append(copy);box.append(head,body);
   return box
 }

 function drawAxis(){
   track.style.setProperty('--day',px+'px');track.style.setProperty('--duration',days*px+'px');
   const head=el('div',undefined,'timeHeader'),axis=el('div',undefined,'axis'),line=el('div',undefined,'dateTicks');
   for(const [i,[left,right,label]] of phases.entries()){
     const span=el('div',undefined,'period');span.dataset.phase=i-1;
     span.style.left=pos(left)*px+'px';span.style.width=(pos(right)-pos(left))*px+'px';
     span.append(el('span',(i===0?'':md(left)+'  ')+label));axis.append(span)
   }
   for(let n=0;n<days;n++){
     const s=dateAt(n),dt=new Date(s),dayCell=el('div',undefined,'tick');
     dayCell.dataset.date=s;dayCell.classList.toggle('weekend',[0,6].includes(dt.getUTCDay()));
     dayCell.classList.toggle('today',s===today);
     dayCell.classList.toggle('muted',!!scheduleState.months.size&&!scheduleState.months.has(s.slice(0,7)));
     dayCell.append(el('small',s.endsWith('-01')||!n?Number(s.slice(5,7))+'月':'日一二三四五六'[dt.getUTCDay()]),el('span',s.slice(-2)));
     line.append(dayCell)
   }
   axis.append(line);head.append(el('div','日程 / 日期','laneName'),axis);track.append(head)
 }
 function render(center){
   const {months:chosen}=scheduleState;
   finishDrag();hideGuide();
   const asList=layout==='list'&&section==='calendar',listRows=[];
   mode.value=layout;
   fitTimeline();
   list.replaceChildren();list.hidden=!asList;
   reminders.hidden=section!=='reminders';
   for(const b of tools.querySelectorAll('.pick')){
     const set=scheduleState[b.dataset.filter],v=b.dataset.value;
     b.setAttribute('aria-pressed',String(v?set.has(v):!set.size))
   }
   const selected=months.filter(m=>!chosen.size||chosen.has(m));
   entryNodes.clear();clocks.clear();pictures.clear();track.replaceChildren();reminders.replaceChildren();drawAxis();
   let count=0,lanes=0,firstHit=days;
   for(const [name,items] of byRow){
     const note=isNote(name);
     const line=el('div',undefined,note?'noteLane':'lane'),slots=el('div',undefined,'timeCells'),tracks=[];
     line.append(el('div',name,'laneName'));
     for(const r of items){
       const matches=matchesFilters(r);
       if(!matches.length)continue;
       count++;
       if(asList){listRows.push(r);continue}
       const card=makeCard(r);
       if(note){line.append(card);continue}
       firstHit=Math.min(firstHit,Math.max(r.left,pos(matches[0]+'-01')));
       const point=r.left===r.right,anchor=(r.left+(point?0.5:0))*px;
       const width=point?Math.min(320,Math.max(240,Math.min(11*px,(fitGrid.matches?1200:board.clientWidth)-78))):(r.right-r.left)*px;
       const left=Math.min(anchor,days*px-width);
       let row=tracks.findIndex(t=>t.every(([a,b])=>left>=b||left+width<=a));
       if(row===-1){row=tracks.length;tracks.push([])}
       tracks[row].push([left,left+width]);
       const band=el('div',undefined,point?'pinEvent':'timeBand');
       band.style.gridRow=String(row+1);band.style.gridColumn='1';
       band.style.marginLeft=left+'px';band.style.width=width+'px';
       band.style.setProperty('--pin',anchor-left+'px');
       band.dataset.start=r.start;band.dataset.end=r.end;band.dataset.days=r.right-r.left;
       band.dataset.phase=r.start<phases[2][0]?0:r.start<phases[3][0]?1:2;
       if(r.art==='all')band.classList.add('permanent');
       band.append(card);slots.append(band)
     }
     if(note&&line.childElementCount>1){line.style.setProperty('--rows',line.childElementCount-1);reminders.append(line)}
     if(!note&&tracks.length){line.append(slots);track.append(line);lanes++}
   }
   if(lanes&&today>=first&&today<=last){
    const overlay=el('div',undefined,'nowLayer');overlay.append(el('div',undefined,'nowLine'));track.append(overlay)
   }
   track.append(column,guide);
   nextChange=Infinity;
   if(asList){
     const now=Date.now();
     for(const r of listRows)for(const t of [r.begin,r.finish])if(t>now)nextChange=Math.min(nextChange,t);
     buildList(listRows)
   }
   nav.hidden=scroll.hidden=expand.hidden=!lanes;empty.hidden=!!count;
   summary.textContent=count+' 项 · 支持多选'+(lanes?(fitGrid.matches?'，滑动浏览，轻点高亮':'，拖动或 Shift + 滚轮浏览'):'');
   const filterCount=chosen.size+scheduleState.types.size;
   menu.textContent='☰ 菜单'+(filterCount?' · '+filterCount:'');
   const headings=asList?list.querySelectorAll('h2'):board.querySelectorAll('.lane>.laneName,.noteLane>.laneName');
   guideNav.update(section,wrap,count,[...headings]);
   const focus=selected.includes(today.slice(0,7))&&today>=first&&today<=last?pos(today)+0.5:firstHit;
   if(lanes){
     const target=center??(focus===firstHit?focus+visible()/px*0.34:focus);
     moveTo(target)
   }
   tick()
 }
 window.addEventListener('hashchange',()=>{showSection();window.scrollTo(0,0)},opts);
 compactNav.addEventListener('change',()=>{mountNav();if(!wrap.hidden)render()},opts);
 mountNav();
 showSection();
 setExpanded(scheduleState.expanded);refreshFull();
 const ro=new ResizeObserver(()=>{sync();pinDates()});ro.observe(scroll);ro.observe(bar);
 const fitObserver=new ResizeObserver(()=>{fitTimeline();requestGuide()});fitObserver.observe(board);
 const id=setInterval(()=>tick(),1000);
 calendarTimer=()=>{clearInterval(id);ro.disconnect();fitObserver.disconnect();listeners.abort();document.body.classList.remove('calendarOverlay')}
}

calendar();
