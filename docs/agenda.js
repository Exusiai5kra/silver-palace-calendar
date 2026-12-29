'use strict';
// UTC date-only arithmetic keeps weekdays stable in every device timezone.
function createAgenda({first,last,dateAt,pos,makeCard,setLayout}){
 const root=el('section',undefined,'pocketCalendar'),picker=el('div',undefined,'monthPicker');
 const nav=el('div',undefined,'monthControls'),title=el('h2'),grid=el('div',undefined,'monthGrid');
 const dayList=el('div',undefined,'daySchedule'),caption=el('div',undefined,'dayCaption');
 const back=button('‹',()=>step(-1)),forward=button('›',()=>step(1));
 const goToday=button('今天',()=>select(today),'goToday');
 const toggle=button('',()=>setLayout(week?'month':'week'),'weekToggle');
 const names='一二三四五六日',month=d=>d.slice(0,7),weekday=d=>(new Date(d).getUTCDay()+6)%7;
 const fmt=d=>Number(d.slice(5,7))+'月'+Number(d.slice(-2))+'日';
 const palette={'卡池':'#ffb88c','活动':'#7cdfc2','剧情':'#c7acff','版本':'#98caff','玩法':'#8bd5ff','社区':'#f3a8bf'};
 const color=r=>palette[r.type]||'#e7cf9a';
 let current='',today='',week=false,rows=[],dates=[],cards=new Map(),period=[];
 const weekdays=el('div',undefined,'weekNames');
 for(const n of names)weekdays.append(el('span',n));
 const legend=el('div',undefined,'monthLegend');
 legend.append(el('span','● 开启 / 换期'),el('span','― 持续中'),toggle);
 nav.append(title,goToday,back,forward);picker.append(nav,weekdays,grid,legend);
 caption.setAttribute('aria-live','polite');
 root.append(picker,caption,dayList);
 function available(d){return d>=first&&d<=last&&dates.includes(month(d))}
 function overlaps(r,d){return r.start<=d&&(r.art==='all'||d<=(r.end||r.start))}
 function neighbor(dir){
   if(week){
     const monday=pos(current)-weekday(current);
     for(let start=monday+7*dir;start<=pos(last)&&start+6>=0;start+=7*dir){
       const choices=Array.from({length:7},(_,i)=>dateAt(start+i)).filter(available);
       if(choices.length)return choices.find(d=>weekday(d)===weekday(current))||choices[0]
     }
   }else{
     const m=dates[dates.indexOf(month(current))+dir];
     if(!m)return;
     const d=m+'-01';
     return d<first?first:d
   }
 }
 function step(dir){
   const d=neighbor(dir);
   if(!d)return;
   select(d);
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
     grid.animate([{opacity:.4,transform:'translateX('+dir*14+'px)'},{opacity:1,transform:'none'}],{duration:160,easing:'ease-out'})
   }
 }
 function select(d){
   if(!available(d))return;
   current=d;paint()
 }
 function paint(){
   const m=month(current),monthStart=m+'-01';
   const n=new Date(Date.UTC(+m.slice(0,4),+m.slice(5),0)).getUTCDate();
   const start=week?pos(current)-weekday(current):pos(monthStart)-weekday(monthStart);
   const size=week?7:Math.ceil((weekday(monthStart)+n)/7)*7;
   const from=week?dateAt(start):monthStart,to=week?dateAt(start+6):dateAt(pos(monthStart)+n-1);
   period=[from<first?first:from,to>last?last:to];
   title.textContent=week?fmt(from)+' – '+fmt(to):m.slice(0,4)+'年 '+Number(m.slice(5))+'月';
   back.disabled=!neighbor(-1);forward.disabled=!neighbor(1);
   back.setAttribute('aria-label',week?'上一周':'上个月');
   forward.setAttribute('aria-label',week?'下一周':'下个月');
   toggle.textContent=week?'展开月历 ﹀':'收为一周 ︿';
   goToday.disabled=!available(today);grid.replaceChildren();
   for(let i=0;i<size;i++){
     const d=dateAt(start+i),enabled=available(d),day=button('',()=>select(d),'monthDate');
     const items=enabled?rows.filter(r=>overlaps(r,d)):[];
     const milestones=items.filter(r=>r.start===d||r.end===d);
     day.dataset.date=d;day.disabled=!enabled;
     day.setAttribute('aria-pressed',String(d===current));
     day.setAttribute('aria-label',d+' 周'+names[i%7]+'，'+items.length+' 项日程');
     if(d===today)day.setAttribute('aria-current','date');
     if(month(d)!==m&&!week)day.classList.add('outside');
     const marks=el('span',undefined,'dayMarks');
     for(const tint of [...new Set(milestones.map(color))].slice(0,3)){
       const dot=el('i');dot.style.background=tint;marks.append(dot)
     }
     if(items.length&&!milestones.length)marks.classList.add('continuing');
     day.append(el('span',Number(d.slice(-2)),'dayNumber'),marks);grid.append(day)
   }
   const kind=r=>r.end===current?0:r.start===current?1:r.art==='all'?3:2;
   const items=rows.filter(r=>overlaps(r,current)).sort((a,b)=>
     kind(a)-kind(b)||(a.end||a.start).localeCompare(b.end||b.start)||(a.cut||'99').localeCompare(b.cut||'99')
   );
   caption.replaceChildren(el('h3',(current===today?'今天 · ':'')+fmt(current)+'　周'+names[weekday(current)]),el('small',items.length+' 项日程'));
   dayList.replaceChildren();
   for(const r of items){
     const line=el('article',undefined,'agendaLine'),label=el('div',undefined,'dayKind');
     line.style.setProperty('--category',color(r));
     label.append(el('strong',['截止日','开启','跨日','常驻'][kind(r)]),el('small',r.row));
     if(r.end===current&&r.cut)label.prepend(el('time',r.cut.slice(0,5)));
     line.append(label,cards.get(r));dayList.append(line)
   }
   if(!items.length)dayList.append(el('p','这一天没有符合筛选的日程。','noneHere'))
 }
 let touch=null;
 grid.addEventListener('touchstart',e=>{
   touch=e.touches.length===1?e.touches[0]:null
 },{passive:true});
 grid.addEventListener('touchcancel',()=>touch=null);
 grid.addEventListener('touchend',e=>{
   if(!touch)return;
   const dx=e.changedTouches[0].clientX-touch.clientX,dy=e.changedTouches[0].clientY-touch.clientY;
   touch=null;
   if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)*1.4){
     if(e.cancelable)e.preventDefault();
     step(dx<0?1:-1)
   }
 },{passive:false});
 function draw(state){
   const follow=today===current;
   ({today,rows}=state);dates=state.selected;week=state.layout==='week';
   if((follow&&available(today))||!available(current)){
     const firstSelected=dates[0]+'-01';
     current=available(today)?today:firstSelected<first?first:firstSelected
   }
   // Retain the same cards, countdown nodes and source images for range export.
   cards=new Map(rows.map(r=>[r,makeCard(r)]));paint()
 }
 return {root,draw,range:()=>period}
}
