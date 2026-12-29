'use strict';
// A continuous Monday-first timeline. Use the Thursday of each row for ISO week numbering.
function weekNumber(monday){
 const thursday=new Date(monday);
 thursday.setUTCDate(thursday.getUTCDate()+3);
 return 1+Math.floor((thursday-Date.UTC(thursday.getUTCFullYear(),0,1))/604800000)
}
// Group by the event object, not the caption: two reruns can have the same name.
function packWeek(days,previous=new Map()){
 const spans=new Map();
 days.forEach((items,i)=>{
   for(const event of items){
     if(!spans.has(event))spans.set(event,{event,from:i,to:i});
     spans.get(event).to=i
   }
 });
 const lanes=[],runs=[...spans.values()],next=new Map();
 const free=(index,run)=>!lanes[index]?.some(r=>r.from<=run.to&&r.to>=run.from);
 function place(run,index){
   run.lane=index;
   (lanes[index]??=[]).push(run);
   if(run.to===6)next.set(run.event,index)
 }
 // Keep visible continuations on their old line, reserving one line for new events.
 for(const r of runs){
   const old=previous.get(r.event);
   if(r.from===0&&old<2&&free(old,r))place(r,old)
 }
 const types=new Set(runs.filter(r=>r.lane!=null).map(r=>r.event.type));
 const remaining=runs.filter(r=>r.lane==null);
 while(remaining.length){
   // Keep two lines of spanning items before giving single-day milestones priority.
   const priority=r=>(r.event.art==='all'?10:0)+(r.from===r.to?(lanes.length<2?4:-3):0)+(types.has(r.event.type)?2:0);
   remaining.sort((a,b)=>priority(a)-priority(b)||a.from-b.from);
   const r=remaining.shift();
   let index=0;
   while(!free(index,r))index++;
   place(r,index);types.add(r.event.type)
 }
 return {runs,next,count:lanes.length}
}
function createAgenda({first,last,dateAt,pos,makeCard}){
 const root=el('section',undefined,'phoneTimeline');
 const controls=el('div',undefined,'phoneControls'),monthLabel=el('h2');
 const weeks=el('div',undefined,'weekStream'),names=el('div',undefined,'weekLabels');
 const sheet=el('dialog',undefined,'daySheet'),head=el('div',undefined,'sheetHead');
 const title=el('h2'),details=el('div',undefined,'mobileAgenda');
 const todayButton=button('今天',()=>jump(today,true),'jumpToday');
 const expanded=new Set(),toggles=[];
 const allWeeks=button('全部展开',()=>{
   const open=allWeeks.getAttribute('aria-expanded')!=='true';
   resizeRows(visible()[0],()=>toggles.forEach(t=>t.setOpen(open)))
 },'expandWeeks');
 function syncToggle(){
   const open=toggles.length>0&&toggles.every(t=>t.line.classList.contains('isOpen'));
   allWeeks.hidden=!toggles.length;
   allWeeks.textContent=open?'全部收起':'全部展开';
   allWeeks.setAttribute('aria-expanded',String(open))
 }
 function resizeRows(line,update){
   update();syncToggle();
   // Keep the selected week at the top, even near the end of the data.
   pinWeek(line);
   alignHeader()
 }
 const weekday='一二三四五六日';
 const monday=d=>pos(d)-(new Date(d).getUTCDay()+6)%7;
 const month=d=>d.slice(0,7);
 const caption=d=>Number(d.slice(5,7))+'月'+Number(d.slice(8))+'日';
 const tone={卡池:'blue',活动:'green',玩法:'teal',剧情:'violet',版本:'gold',公测:'gold'};
 let today='',cards=new Map(),anchor='',frame=0;
 controls.append(monthLabel,todayButton);
 names.append(el('small','周'));
 for(const name of weekday)names.append(el('span',name));
 weeks.tabIndex=0;
 weeks.setAttribute('role','region');weeks.setAttribute('aria-label','日程时间轴，上下滑动浏览，点日期查看全部日程');
 sheet.setAttribute('aria-labelledby','daySheetTitle');title.id='daySheetTitle';
 head.append(title,button('关闭',()=>sheet.close()));
 sheet.append(head,details);
 sheet.addEventListener('click',e=>{
   if(e.target!==sheet)return;
   const b=sheet.getBoundingClientRect();
   if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)sheet.close()
 });
 root.append(names,weeks,sheet);
 function visible(){
   const b=weeks.getBoundingClientRect();
   const shown=[...weeks.children].filter(row=>{
     const rect=row.getBoundingClientRect();
     return rect.bottom>b.top+2&&rect.top<b.bottom-2
   });
   return shown.length?shown:[weeks.firstElementChild].filter(Boolean)
 }
 function sync(){
   frame=0;
   if(root.hidden||!weeks.clientHeight)return;
   const rows=visible(),top=rows[0];
   if(!top)return;
   const row=top.getBoundingClientRect().bottom-weeks.getBoundingClientRect().top<22&&rows.length>1?rows[1]:top;
   anchor=row.dataset.from;
   // Use the middle of the leading week, and the final month at the end of the stream.
   const end=top===weeks.lastElementChild;
   const d=end?rows.at(-1).dataset.to:dateAt(Math.floor((pos(anchor)+pos(row.dataset.to))/2));
   monthLabel.textContent=d.slice(0,4)+'年 '+Number(d.slice(5,7))+'月'
 }
 function pinWeek(row,behavior='instant'){
   const tail=weeks.lastElementChild;
   const extra=Math.max(0,weeks.clientHeight-(tail.offsetTop+tail.offsetHeight-row.offsetTop));
   weeks.style.setProperty('--tail',extra+'px');
   weeks.scrollTo({top:row.offsetTop,behavior});queueSync()
 }
 function alignHeader(){
   const board=root.closest('.scheduleBoard');
   if(board.getBoundingClientRect().top>1)board.scrollIntoView({block:'start',behavior:'instant'})
 }
 // Don't pull the page up on initial render or while returning to the filter controls.
 let startY=null;
 weeks.addEventListener('touchstart',e=>{startY=e.touches.length===1?e.touches[0].clientY:null},{passive:true});
 weeks.addEventListener('touchmove',e=>{
   if(startY!==null&&e.touches.length===1&&startY-e.touches[0].clientY>10){
     startY=null;alignHeader()
   }
 },{passive:true});
 weeks.addEventListener('wheel',e=>{if(e.deltaY>0&&!e.ctrlKey)alignHeader()},{passive:true});
 function queueSync(){if(!frame)frame=requestAnimationFrame(sync)}
 weeks.addEventListener('scroll',queueSync,{passive:true});
 function jump(d,smooth=false){
   const row=[...weeks.children].find(n=>n.dataset.from<=d&&n.dataset.to>=d)||weeks.firstElementChild;
   if(!row)return;
   const behavior=smooth&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'instant';
   pinWeek(row,behavior);sync()
 }
 function range(){
   const rows=visible();
   return rows.length?[rows[0].dataset.from,rows.at(-1).dataset.to]:[first,last]
 }
 function openDay(d,items){
   title.textContent=caption(d)+' 周'+weekday[pos(d)-monday(d)]+' · '+items.length+' 项';
   details.replaceChildren();
   for(const r of items)details.append(cards.get(r));
   if(!items.length)details.append(el('p','当天暂无符合筛选的日程。','low'));
   sheet.showModal();sheet.scrollTop=0
 }
 function compact(r){
   if(r.row==='搭档首演')return '搭档首演';
   if(r.title==='短途旅行指南')return '短途旅行';
   if(r.title==='旧愿与新雪')return '旧愿新雪';
   if(r.title.startsWith('焚尽灰姑娘'))return '焚尽之谜';
   if(r.title==='预下载开放')return '预下载';
   if(r.row==='头脑风暴')return '头脑'+r.title.slice(1,3);
   if(r.row==='常驻破幕')return '常驻破幕';
   if(r.row==='常驻玩法')return '常驻玩法';
   if(r.title.startsWith('1.0 ·'))return '1.0 版本';
   if(r.title.startsWith('纸上的消消乐'))return '消消乐';
   return r.title.split(' · ')[0].replace('、','').slice(0,4)
 }
 function daily(rows,d){
   // Show opening and closing items first, then a mix of categories, not four banners.
   const priority=r=>r.start===d?0:r.end===d?1:r.art==='all'?3:2;
   const items=rows.filter(r=>r.start<=d&&(r.art==='all'||d<=(r.end||r.start)))
     .sort((a,b)=>priority(a)-priority(b));
   const result=[],used=new Set();
   for(let level=0;level<4;level++){
     const group=items.filter(r=>priority(r)===level);
     for(const r of group){
       if(!used.has(r.type)){result.push(r);used.add(r.type)}
     }
     for(const r of group)if(!result.includes(r))result.push(r)
   }
   return result
 }
 function draw(state){
   if(sheet.open)sheet.close();
   const {rows,selected}=state;today=state.today;
   const valid=d=>d>=first&&d<=last&&selected.includes(month(d));
   todayButton.disabled=!valid(today);
   cards=new Map(rows.map(r=>{
     const card=makeCard(r);
     card.prepend(el('small',r.row,'rowLabel'));
     return [r,card]
   }));
   const fragment=document.createDocumentFragment();
   let previous=new Map();
   toggles.length=0;
   for(let start=monday(first);start<=pos(last);start+=7){
     const dates=Array.from({length:7},(_,i)=>dateAt(start+i)),enabled=dates.filter(valid);
     if(!enabled.length)continue;
     const line=el('div',undefined,'phoneWeek');
     line.dataset.from=enabled[0];line.dataset.to=enabled.at(-1);
     const number=el('span',undefined,'isoWeek');
     number.append(el('span',weekNumber(dates[0])));line.append(number);
     const dayItems=dates.map(d=>valid(d)?daily(rows,d):[]);
     const {runs,next,count}=packWeek(dayItems,previous);
     previous=next;
     const hidden=runs.filter(r=>r.lane>=3).length;
     line.classList.toggle('foldable',hidden>0);
     const total=Math.max(3,count);
     line.style.setProperty('--lanes',total);
     dates.forEach((d,i)=>{
       const items=dayItems[i],cell=button('',()=>openDay(d,items),'phoneDay');
       cell.style.gridColumn=String(i+2);
       cell.disabled=!valid(d);cell.dataset.date=d;
       if(today===d)cell.setAttribute('aria-current','date');
       cell.setAttribute('aria-label',d+'，'+items.length+' 项日程');
       const firstDay=d.endsWith('-01');
       cell.append(el('span',firstDay?Number(d.slice(5,7))+'月 1':Number(d.slice(8)),firstDay?'monthStart':'dateNo'));
       const area=button('',()=>openDay(d,items),'dayArea');
       area.tabIndex=-1;area.setAttribute('aria-hidden','true');
       area.disabled=cell.disabled;area.style.gridColumn=cell.style.gridColumn;
       if(d===today)area.classList.add('todayArea');
       line.append(cell,area)
     });
     for(const {event:r,from,to,lane} of runs){
       const span=to-from+1,chip=el('span',span===1?compact(r):r.title,'eventChip');
       chip.style.gridColumn=(from+2)+' / span '+span;
       chip.style.gridRow=String(lane+2);
       chip.dataset.tone=tone[r.type]||'blue';
       chip.setAttribute('aria-hidden','true');
       chip.classList.toggle('opening',r.start===dates[from]);
       chip.classList.toggle('continued',r.start<dates[from]);
       chip.classList.toggle('continues',r.art==='all'?dates[to]<last:r.end>dates[to]);
       if(span===1)chip.classList.add('singleDay');
       if(lane>=3)chip.classList.add('extraRun');
       line.append(chip)
     }
     if(hidden){
       const toggle=button('',()=>resizeRows(line,()=>setOpen(!expanded.has(dates[0]))),'weekMore');
       const setOpen=open=>{
         if(open)expanded.add(dates[0]);else expanded.delete(dates[0]);
         line.classList.toggle('isOpen',open);
         toggle.textContent=open?'收起本周 ︿':'展开剩余 '+hidden+' 项 ﹀';
         toggle.setAttribute('aria-expanded',String(open))
       };
       setOpen(expanded.has(dates[0]));toggles.push({line,setOpen});
       line.append(toggle)
     }
     fragment.append(line)
   }
   const focus=valid(anchor)?anchor:valid(today)?today:first;
   weeks.replaceChildren(fragment);syncToggle();jump(focus)
 }
 return {root,controls,draw,range,queueSync,sheet,allWeeks}
}
