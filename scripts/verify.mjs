import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {newer,freshNotices} from './check-notices.mjs';
const read=name=>fs.readFileSync(new URL('../docs/'+name,import.meta.url),'utf8');
const {events,phases,sources,thumbs,calendarFaces}=vm.runInNewContext(
  read('images.js')+'\n'+read('schedule.js')+'\n({events,phases,sources,thumbs,calendarFaces})');
new vm.Script(read('calendar.js'));
const {weekNumber,packWeek}=vm.runInNewContext(read('agenda.js')+'\n({weekNumber,packWeek})');
const a={title:'复刻',type:'活动'},b={title:'复刻',type:'活动'},c={type:'卡池'};
const packed=packWeek([[a],[a],[a,b],[b],[c],[c],[c]]);
assert.equal(packed.runs.length,3);
assert.deepEqual(Array.from(packed.runs,r=>[r.from,r.to]),[[0,2],[2,3],[4,6]]);
assert.notEqual(packed.runs[0].lane,packed.runs[1].lane);
assert.equal(packWeek([[c],[c],[],[],[],[],[]],packed.next).runs[0].lane,packed.next.get(c));
for(const [monday,week] of [['2026-12-28',53],['2027-01-04',1],['2027-02-01',5]]){
  assert.equal(weekNumber(monday),week);
}
const {giftCodes,codeSources,codeStatus}=vm.runInNewContext(
  read('codes.js')+'\n({giftCodes,codeSources,codeStatus})');
assert.equal(new Set(giftCodes.map(g=>g.region+':'+g.code)).size,giftCodes.length);
assert.equal(giftCodes[0].region,'国服');
assert(giftCodes.every(g=>['国服','国际服'].includes(g.region)));
const sp777=giftCodes.filter(g=>g.code==='SP777');
assert.equal(sp777.length,2);
assert.equal(codeStatus(sp777.find(g=>g.region==='国服'),Date.parse('2026-12-30')),'unknown');
assert.equal(codeStatus(sp777.find(g=>g.region==='国际服'),Date.parse('2026-12-30')),'reported');
for(const g of giftCodes){
  assert(/^[A-Z0-9]+$/.test(g.code) && g.region && g.refs.length);
  assert(g.refs.every(k=>codeSources[k][1].startsWith('https://')));
  assert(['official','reported','expired','unknown'].includes(g.status));
}
const launch=giftCodes.find(g=>g.code==='SILVERPALACE1214');
for(const [s,state] of [['14T10:59','upcoming'],['14T11:00','active'],['21T23:59','active'],['22T00:00','expired']]){
  assert.equal(codeStatus(launch, Date.parse('2026-12-'+s+':00+08:00')),state);
}
assert.equal(codeStatus(giftCodes.find(g=>g.code==='SHIBUYA'),Date.parse('2027-01-12')),'unknown');
console.log(giftCodes.length+' regional code entries, expiry transitions OK');
const date=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&new Date(s).toISOString().startsWith(s);
for(const [i,[a,b,label]] of phases.entries()){
  assert(date(a)&&date(b)&&a<b&&label,label);
  if(i)assert.equal(phases[i-1][1],a,'Non-contiguous phase '+label);
}
for(const [a,b,row,type,title,body,src,img,time,...extra] of events){
  assert(date(a)&&a>=phases[0][0]&&a<phases.at(-1)[1],title);
  assert(!b||(date(b)&&b>=a&&b<phases.at(-1)[1]),title);
  assert(row&&type&&title&&body&&!extra.length,title);
  assert(sources[src]?.source.startsWith('https://'),title);
  assert(img==null||img==='all'||(typeof img==='number'?calendarFaces[img]:thumbs[img]),title);
  assert(!time||/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(time),title);
}
const make=(id,type='DYNAMIC_TYPE_DRAW')=>({id_str:String(id),type,modules:{module_author:{mid:3546879304403742}}});
const id=1287139872626180115n;
assert.deepEqual(freshNotices([{id:'7',show_time:10},{id:'2',show_time:12},{id:'bad',show_time:15}],10),[{id:'2',show_time:12}]);
assert.deepEqual(newer([make(id),make(id+1n),make(id+1n),make(id+2n,'DYNAMIC_TYPE_FORWARD'),make('invalid')],String(id)),[String(id+1n)]);
console.log(events.length+' events, '+Object.keys(sources).length+' references, schedule & notice checks passed.');
