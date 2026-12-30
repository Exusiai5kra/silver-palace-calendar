// No cookies, no login. Compare numeric IDs as BigInt: Bilibili IDs exceed 2^53.
import { pathToFileURL } from 'node:url';
const owner = '3546879304403742';
const baseline = '1287480014714961920'; // Reviewed through 2026-12-30 12:00 UTC+8 (短途旅行指南).
const marker = '<!-- silver-palace-official:';
const initialTime = 1798544358; // 2026-12-29 official website snapshot.
const announce = process.argv.includes('--notify');

export function newer(items, since) {
  const result = new Set();
  for (const item of items) {
    const id = item.id_str;
    if (!/^\d{15,22}$/.test(id) || item.type === 'DYNAMIC_TYPE_FORWARD') continue;
    if (String(item.modules?.module_author?.mid) !== owner) continue;
    if (BigInt(id) > BigInt(since)) result.add(id);
  }
  return [...result].sort();
}

async function json(url, options = {}) {
  const res = await fetch(url, {signal: AbortSignal.timeout(20000), ...options});
  if (!res.ok) throw Error(new URL(url).hostname + ' HTTP ' + res.status);
  return res.json();
}

async function github(path, data) {
  const repo = process.env.GITHUB_REPOSITORY;
  if (!repo || !process.env.GITHUB_TOKEN || process.env.GITHUB_ACTIONS !== 'true')
    throw Error('Notification mode is only available in GitHub Actions');
  return json('https://api.github.com/repos/' + repo + path, {
    headers: {
      Authorization: 'Bearer ' + process.env.GITHUB_TOKEN,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
    },
    ...(data && {method:'POST',body:JSON.stringify(data)})
  });
}

async function lastNotice() {
  // Closed alerts also count. Only trust markers authored by the workflow bot.
  const issues = await github('/issues?state=all&creator=github-actions%5Bbot%5D&per_page=100');
  let since = initialTime;
  for (const issue of issues) {
    const time = Number(issue.body?.match(/<!-- silver-palace-official:(\d{10}) -->/)?.[1]);
    if (issue.user?.login === 'github-actions[bot]' && time > since) since = time;
  }
  return since;
}

async function checkBili() {
  const since = baseline;
  const ids = new Set();
  let offset = '';
  for (let page=0;page<5;page++) {
    const url = new URL('https://api.bilibili.com/x/polymer/web-dynamic/v1/feed/space');
    url.searchParams.set('host_mid',owner);
    if (offset) url.searchParams.set('offset',offset);
    const feed = await json(url);
    const list = feed.data?.items;
    if (feed.code !== 0 || !Array.isArray(list) || !list.length)
      throw Error('Official feed unavailable; API code ' + feed.code);
    if (!list.some(i=>String(i.modules?.module_author?.mid) === owner))
      throw Error('Unexpected account in official feed');
    for (const id of newer(list,since)) ids.add(id);
    // Ignore the first record when deciding where to stop: it may be pinned.
    if (!feed.data.has_more || list.slice(1).some(i=>/^\d+$/.test(i.id_str) && BigInt(i.id_str)<=BigInt(since))) break;
    if (page===4 || !feed.data.offset || offset===feed.data.offset)
      throw Error('Feed pagination incomplete; review recent posts manually.');
    offset = feed.data.offset;
  }
  const posts = [...ids].sort();
  console.log('Bilibili official account: '+owner+'; new original posts: '+posts.length);
  const lines = posts.map(id=>'- https://t.bilibili.com/'+id);
  if (!posts.length) return;
  console.log(lines.join('\n'));
}

export function freshNotices(items, since) {
  return items.filter(post=>/^\d+$/.test(post.id) && Number(post.show_time)>since);
}

async function main() {
  if (process.argv.includes('--bili')) return checkBili();
  const since = announce ? await lastNotice() : initialTime;
  const notices = new Map();
  for (let page=1;page<=5;page++){
    const url = 'https://silverpalace.elementagames.com/server/index.php/home/news_list?lang=zh-cn&page='+page+'&size=6';
    const news = await json(url);
    const list = news.data?.list;
    if(news.code!==0 || !Array.isArray(list) || !list.length ||
       !list.every(t=>/^\d{10}$/.test(t.show_time)&&/^\d+$/.test(t.id)))
      throw Error('Invalid official news feed');
    for(const t of freshNotices(list,since)) notices.set(t.id,t);
    if(list.some(t=>Number(t.show_time)<=since)||page>=Number(news.data.total_page))break;
    if(page===5)throw Error('Too many updates; check official website manually.');
  }
  const posts = [...notices.values()].sort((a,b)=>a.show_time-b.show_time);
  console.log('Official website (zh-cn); new notices: '+posts.length);
  if(!posts.length)return;
  const lines = posts.map(p=>'- https://silverpalace.elementagames.com/zh-cn/newsDetail?id='+p.id);
  if(!announce)return console.log(lines.join('\n'));
  // Only numeric links are copied from the public feed. Never publish third-party text.
  const alert = await github('/issues',{
    title:'官网新公告待复核 · '+posts.at(-1).id,
    body:['发现以下简中官网新发布，请核对是否涉及活动、卡池或时间调整。','',
      ...lines,'','确认后更新 docs/schedule.js；与排期无关则直接关闭。此提醒没有自动改动网页。','',
      marker+posts.at(-1).show_time+' -->'].join('\n')
  });
  console.log(alert.html_url);
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  await main();
