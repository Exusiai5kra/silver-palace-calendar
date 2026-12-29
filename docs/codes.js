// 公告起止时间与玩家反馈日期分开保存，日期均为 UTC+8。
const codeSources={
  bwiki:['BWIKI · 限时兑换码','https://wiki.biligame.com/byzc/%E9%A6%96%E9%A1%B5'],
  forum:['TapTap · 玩家清单','https://www.taptap.cn/moment/886905381148692409'],
  official:['官方前瞻回顾','https://www.bilibili.com/video/BV1A1kpzFEUC/'],
  hub:['前瞻码存档','https://x.com/silverpalacehub/status/2129188723992703183'],
  hq:['Silver Palace HQ','https://silverpalacehq.com/silver-palace-codes/'],
  owl:['GachaOwl','https://gachaowl.com/zh/games/silver-palace/codes/'],
  wiki:['二游资料库','https://www.eryou-wiki.com/baiyin/duihuan.html']
};
const launchCode={code:'SILVERPALACE1214',status:'official',
  from:'2026-12-14 11:00',until:'2026-12-21 23:59',refs:['official','hub']};
const giftCodes=[
  // The same string can have different evidence and deadlines in each region.
  ...['SP1214','SP777','SP888'].map(code=>({
    code,region:'国服',status:'unknown',refs:['bwiki','forum'],
    note:'BWIKI 标注 12/21 23:59 截止；后续玩家清单仍有收录，未确认国服续期。'
  })),
  {code:'SILVERPALACE1217',region:'国服',status:'expired',until:'2026-12-21 23:59',
    refs:['bwiki','wiki'],note:'截止时间来自 BWIKI，非官方公告。'},
  {...launchCode,region:'国服'},
  {code:'SHIBUYA',region:'国际服',status:'reported',seen:'2026-12-26',refs:['hq','owl']},
  ...['SP1214','SP777','SP888','SILVERGIFT'].map(code=>({
    code,region:'国际服',status:'reported',seen:'2026-12-14',refs:['hq','owl']
  })),
  ...['JPOOH','SILVERPALACESPB'].map(code=>({
    code,region:'国际服',status:'expired',seen:'2026-12-20',refs:['hq']
  })),
  {...launchCode,region:'国际服'}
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
  const sections=['国服','国际服'].map(region=>{
    const group=el('section',undefined,'regionGroup');
    group.dataset.region=region;
    const heading=el('div',undefined,'regionHeading'),info=el('p',undefined,'low');
    heading.append(el('h2',region+'兑换码'),el('small',region==='国服'?'优先显示':'单独收录'));
    info.textContent=region==='国服'
      ?'游戏内「设置 → 账号 → 兑换码」。国服按 UTC+8 标注，来源有分歧的码单列为待核实。'
      :'国际服反馈不代表国服可用。社区状态截至 '+codeReview+'，未实测。';
    const filter=el('div',undefined,'chipline'),cards=el('div',undefined,'giftGrid');
    filter.setAttribute('role','group');filter.setAttribute('aria-label',region+'兑换码筛选');
    group.append(heading,info,filter,cards);section.append(group);
    return {region,filter,cards,selected:'',signature:''}
  });
  const statuses={active:'生效中',upcoming:'未生效',reported:'玩家反馈可用',unknown:'待核实',expired:'已失效'};
  function refresh(group){
    const {region,filter,cards,selected}=group;
    const rows=giftCodes.filter(item=>item.region===region).map(item=>[item,codeStatus(item)]);
    const key=selected+rows.map(([,state])=>state).join();
    if(group.signature===key)return;
    group.signature=key;cards.replaceChildren();filter.replaceChildren();
    for(const key of ['',...Object.keys(statuses)]){
      const count=rows.filter(([,state])=>!key||key===state).length;
      if(!count&&selected!==key)continue;
      const btn=button((statuses[key]||'全部')+' '+count,()=>{group.selected=key;refresh(group)},'pick');
      btn.setAttribute('aria-pressed',String(selected===key));filter.append(btn)
    }
    for(const [item,state] of rows){
      if(selected&&selected!==state)continue;
      const card=el('section',undefined,'giftCard'),header=el('div',undefined,'line');
      const tag=state==='expired'&&item.status!=='official'?'社区标注已失效':statuses[state];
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
      const timing=item.from||item.until?'生效：'+(item.from||'未公布')+'　截止：'+(item.until||'未公布'):item.note?'生效未公布 · 截止有争议':'生效与截止时间未公布';
      card.append(header,line,el('p',timing));
      if(item.note)card.append(el('small',item.note));
      if(item.seen)card.append(el('small',item.seen+' 已有社区记录，不等同于生效日'));
      const refs=el('div',undefined,'line giftSources');
      for(const id of item.refs)refs.append(link(codeSources[id][0]+' ↗',codeSources[id][1]));
      card.append(refs);cards.append(card)
    }
  }
  const refreshAll=()=>sections.forEach(refresh);
  function findCard(item){
    const group=sections.find(s=>s.region===item.region);
    const find=()=>Array.from(group.cards.children).find(card=>card.querySelector('code').textContent===item.code);
    if(!find()){group.selected='';refresh(group)}
    return find()
  }
  refreshAll();return {refreshAll,findCard}
}
