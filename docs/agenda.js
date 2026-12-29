'use strict';
// A continuous Monday-first timeline. Use the Thursday of each row for ISO week numbering.
function weekNumber(monday){
 const thursday=new Date(monday);
 thursday.setUTCDate(thursday.getUTCDate()+3);
 return 1+Math.floor((thursday-Date.UTC(thursday.getUTCFullYear(),0,1))/604800000)
}
function createAgenda({first,last,dateAt,pos,makeCard}){
 const root=el('section',undefined,'phoneTimeline');
 const controls=el('div',undefined,'phoneControls'),monthLabel=el('h2');
 const weeks=el('div',undefined,'weekStream'),names=el('div',undefined,'weekLabels');
 const sheet=el('dialog',undefined,'daySheet'),head=el('div',undefined,'sheetHead');
 const title=el('h2'),details=el('div',undefined,'mobileAgenda');
 const todayButton=button('今天',()=>jump(today,true),'jumpToday');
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
   const row=top.getBoundingClientRect().bottom-weeks.getBoundingClientRect().top<top.getBoundingClientRect().height*.45&&rows.length>1?rows[1]:top;
   anchor=row.dataset.from;
   // Use the middle of the leading week, and the final month at the end of the stream.
   const end=weeks.scrollHeight>weeks.clientHeight&&weeks.scrollTop+weeks.clientHeight>=weeks.scrollHeight-2;
   const d=end?rows.at(-1).dataset.to:dateAt(Math.floor((pos(anchor)+pos(row.dataset.to))/2));
   monthLabel.textContent=d.slice(0,4)+'年 '+Number(d.slice(5,7))+'月'
 }
 function queueSync(){if(!frame)frame=requestAnimationFrame(sync)}
 weeks.addEventListener('scroll',queueSync,{passive:true});
 function jump(d,smooth=false){
   const row=[...weeks.children].find(n=>n.dataset.from<=d&&n.dataset.to>=d)||weeks.firstElementChild;
   if(!row)return;
   const behavior=smooth&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'instant';
   weeks.scrollTo({top:row.offsetTop,behavior});sync();queueSync()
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
   for(let start=monday(first);start<=pos(last);start+=7){
     const dates=Array.from({length:7},(_,i)=>dateAt(start+i)),enabled=dates.filter(valid);
     if(!enabled.length)continue;
     const line=el('div',undefined,'phoneWeek');
     line.dataset.from=enabled[0];line.dataset.to=enabled.at(-1);
     line.append(el('span',weekNumber(dates[0]),'isoWeek'));
     for(const d of dates){
       const items=valid(d)?daily(rows,d):[];
       const cell=button('',()=>openDay(d,items),'phoneDay');
       cell.disabled=!valid(d);cell.dataset.date=d;
       if(today===d)cell.setAttribute('aria-current','date');
       cell.setAttribute('aria-label',d+'，'+items.length+' 项日程');
       const firstDay=d.endsWith('-01');
       cell.append(el('span',firstDay?Number(d.slice(5,7))+'月 1':Number(d.slice(8)),firstDay?'monthStart':'dateNo'));
       const limit=items.length>4?3:4;
       for(const r of items.slice(0,limit)){
         const chip=el('span',compact(r),'eventChip');
         chip.dataset.tone=tone[r.type]||'blue';chip.title=r.title;
         if(r.start===d)chip.classList.add('opening');
         cell.append(chip)
       }
       if(items.length>limit)cell.append(el('span','还有'+(items.length-limit)+'项','moreItems'));
       line.append(cell)
     }
     fragment.append(line)
   }
   const focus=valid(anchor)?anchor:valid(today)?today:first;
   weeks.replaceChildren(fragment);jump(focus)
 }
 return {root,controls,draw,range,queueSync,sheet}
}
