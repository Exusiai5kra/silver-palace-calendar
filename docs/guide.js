'use strict';
// Navigation uses the same event objects as the timeline, not a separate index file.
function createGuide({pages,entries,menu,visit,alignRow,signal}){
 const bar=el('div',undefined,'docBar'),crumb=el('div',undefined,'breadcrumb');
 const title=el('h1'),meta=el('span',undefined,'docCount');
 crumb.append(el('span','白银之城'),el('span','版本资料库'),title,meta);
 const search=button('搜索',()=>open(false),'docSearch');
 search.setAttribute('aria-label','搜索全站');
 search.append(el('kbd','Ctrl K'));
 const outline=button('本页目录',()=>open(true),'docOutline');
 bar.append(menu,crumb,outline,search);

 const dialog=el('dialog',undefined,'docFinder');
 const top=el('div',undefined,'finderHead'),input=el('input'),caption=el('strong');
 const results=el('div',undefined,'finderResults'),status=el('small',undefined,'finderStatus');
 input.type='search';input.placeholder='搜索活动、角色、日期或兑换码';
 input.setAttribute('aria-label','搜索全站');input.autocomplete='off';
 dialog.setAttribute('aria-label','站内检索与目录');
 status.setAttribute('aria-live','polite');
 top.append(caption,input,button('关闭',()=>dialog.close()));
 dialog.append(top,status,results);
 let contents=[],toc=false;
 function open(onlyPage){
   if(dialog.open)return;
   toc=onlyPage;input.hidden=toc;caption.hidden=!toc;
   input.value='';caption.textContent=title.textContent+' · 本页目录';
   bar.parentNode.append(dialog);
   dialog.showModal();populate();
   if(!toc)input.focus()
 }
 function populate(){
   const words=input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
   const matches=toc?contents:entries.filter(item=>words.every(w=>item.text.includes(w)));
   results.replaceChildren();
   status.textContent=toc?'选择章节，跳到对应位置':words.length?'找到 '+matches.length+' 条 · 点击定位原条目':'全站索引 · '+matches.length+' 条';
   let last='';
   for(const item of matches){
     if(!toc&&last!==item.page){
       results.append(el('div',pages[item.page],'finderGroup'));last=item.page
     }
     const row=button('',()=>{
       dialog.close();
       if(toc){alignRow(item.node);locate(item.node)}else visit(item)
     },'finderItem');
     row.append(el('span',item.name),el('small',item.info));results.append(row)
   }
   if(!matches.length)results.append(el('p',toc?'没有符合筛选条件的章节。':'没有匹配项，请换个关键词。','low'));
   results.scrollTop=0
 }
 function locate(node){
   if(!node?.isConnected)return;
   const target=node.closest('.timeBand,.pinEvent')||node;
   target.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
   target.setAttribute('tabindex','-1');
   target.focus({preventScroll:true});
   target.classList.add('docTarget');
   setTimeout(()=>{target.classList.remove('docTarget');target.removeAttribute('tabindex')},1900)
 }
 input.oninput=populate;
 dialog.onkeydown=e=>{
   if(e.isComposing)return;
   if(e.key==='Enter'&&e.target===input){e.preventDefault();results.querySelector('button')?.click()}
   if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
   const choices=[...results.children].filter(n=>n.tagName==='BUTTON');
   if(!choices.length)return;
   e.preventDefault();
   const i=choices.indexOf(document.activeElement);
   choices[i<0?(e.key==='ArrowDown'?0:choices.length-1):(i+(e.key==='ArrowDown'?1:-1)+choices.length)%choices.length].focus()
 };
 dialog.onclick=e=>{
   if(e.target!==dialog)return;
   const r=dialog.getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
 };
 document.addEventListener('keydown',e=>{
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]')){
     e.preventDefault();open(false)
   }
 },{signal});
 function update(page,host,count,sections){
   if(bar.parentElement!==host)host.prepend(bar);
   title.textContent=pages[page];meta.textContent=count+' 项';
   contents=sections.map(node=>({node,name:node.textContent,info:'→'}));
   outline.disabled=!contents.length
 }
 return {update,locate}
}
