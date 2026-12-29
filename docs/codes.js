// 公告起止时间与玩家反馈日期分开保存，日期均为 UTC+8。
const codeSources={
  official:['官方前瞻回顾','https://www.bilibili.com/video/BV1A1kpzFEUC/'],
  hub:['前瞻码存档','https://x.com/silverpalacehub/status/2129188723992703183'],
  hq:['Silver Palace HQ','https://silverpalacehq.com/silver-palace-codes/'],
  owl:['GachaOwl','https://gachaowl.com/zh/games/silver-palace/codes/'],
  wiki:['二游资料库','https://www.eryou-wiki.com/baiyin/duihuan.html']
};
const giftCodes=[
  {code:'SHIBUYA',region:'国际服',status:'reported',seen:'2026-12-26',refs:['hq','owl']},
  ...['SP1214','SP777','SP888','SILVERGIFT'].map(code=>({
    code,region:'国际服',status:'reported',seen:'2026-12-14',refs:['hq','owl']
  })),
  {code:'SILVERPALACE1217',region:'适用服待确认',status:'unknown',seen:'2026-12-14',refs:['wiki']},
  ...['JPOOH','SILVERPALACESPB'].map(code=>({
    code,region:'国际服',status:'expired',seen:'2026-12-20',refs:['hq']
  })),
  {code:'SILVERPALACE1214',region:'公测前瞻',status:'official',
   from:'2026-12-14 11:00',until:'2026-12-21 23:59',refs:['official','hub']}
];
const codeReview='2026-12-29';
function codeStatus(item,now=Date.now()){
  const time=v=>Date.parse(v.replace(' ','T')+':00+08:00');
  if(item.until&&now>=time(item.until)+60000)return 'expired';
  if(item.from&&now<time(item.from))return 'upcoming';
  if(item.status==='official')return item.from&&item.until?'active':'unknown';
  // Don't keep showing an unverified positive report as current indefinitely.
  if(item.status==='reported'&&now>=time(codeReview+' 00:00')+7*86400000)return 'unknown';
  return item.status
}
function buildCodes(section){
  const note=el('p','游戏内「设置 → 账号 → 兑换码」。时间为 UTC+8。玩家反馈截至 '+codeReview+'，未实测；国际服反馈不保证国服可用。','low');
  const filter=el('div',undefined,'chipline'),cards=el('div',undefined,'giftGrid');
  const statuses={active:'生效中',upcoming:'未生效',reported:'玩家反馈可用',unknown:'待核实',expired:'已失效'};
  let selected='',signature='';
  function refresh(){
    const rows=giftCodes.map(item=>[item,codeStatus(item)]);
    const key=selected+rows.map(([,state])=>state).join();
    if(signature===key)return;
    signature=key;cards.replaceChildren();filter.replaceChildren();
    for(const key of ['',...Object.keys(statuses)]){
      const count=rows.filter(([,state])=>!key||key===state).length;
      if(!count&&selected!==key)continue;
      const btn=button((statuses[key]||'全部')+' '+count,()=>{selected=key;refresh()},'pick');
      btn.setAttribute('aria-pressed',String(selected===key));filter.append(btn)
    }
    for(const [item,state] of rows){
      if(selected&&selected!==state)continue;
      const card=el('section',undefined,'giftCard'),header=el('div',undefined,'line');
      const tag=state==='expired'&&!item.until?'社区反馈已失效':statuses[state];
      header.append(el('strong',tag),el('small',item.region));
      card.dataset.state=state;
      const c=el('code',item.code),line=el('div',undefined,'giftLine');line.append(c);
      if(!['expired','upcoming'].includes(state)){
        const copy=button('复制',async()=>{
          try{await navigator.clipboard.writeText(item.code);copy.textContent='已复制'}
          catch{const range=document.createRange();range.selectNodeContents(c);const s=getSelection();s.removeAllRanges();s.addRange(range);copy.textContent='请手动复制'}
          setTimeout(()=>copy.textContent='复制',2300)
        });
        copy.setAttribute('aria-label','复制 '+item.code);line.append(copy)
      }
      const timing=item.from?'生效：'+item.from+'　截止：'+(item.until||'未公布'):'生效与截止时间未公布';
      card.append(header,line,el('p',timing));
      if(item.seen)card.append(el('small',item.seen+' 已有社区记录，不等同于生效日'));
      const refs=el('div',undefined,'line giftSources');
      for(const id of item.refs)refs.append(link(codeSources[id][0]+' ↗',codeSources[id][1]));
      card.append(refs);cards.append(card)
    }
  }
  section.append(el('h2','兑换码'),note,filter,cards);refresh();
  return refresh
}
