import assert from 'node:assert/strict';
import {after,test} from 'node:test';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {Readable} from 'node:stream';

const dir=mkdtempSync(path.join(tmpdir(),'operations-test-'));
process.env.DATA_DIR=dir;
const {withWorkspace,db}=await import('../lib/db.mjs');
const {Router}=await import('../lib/http.mjs');
const {register}=await import('../routes/operations.mjs');
const {collectCardTerms}=await import('../lib/knowledge.mjs');
const router=new Router();
register(router);
after(()=>rmSync(dir,{recursive:true,force:true}));
const owner={workspace:{id:'ws_aaaaaaaaaaaaaaaaaaa'},user:{id:'u_test'},role:'admin'};
const guest={...owner,workspace:{id:'ws_bbbbbbbbbbbbbbbbbbb'},role:'viewer'};

function request(access,method,url,body,query={}) {
  return withWorkspace(access,()=>{
    const match=router.match(method,url);
    const req=Readable.from([Buffer.from(JSON.stringify(body??{}))]);
    req.headers={'content-type':'application/json'};
    return match.route.handler({req,params:match.params,query,ip:'test'});
  });
}

test('할일은 작업공간별로 보존하고 용어팩은 승인된 표기만 공유한다',async()=>{
  const {id}=await request(owner,'POST','/api/tasks',{title:'재고 확인'});
  await request(owner,'PATCH','/api/tasks/'+id,{done:true});
  assert.equal((await request(owner,'GET','/api/tasks')).tasks[0].done,1);
  assert.deepEqual((await request(guest,'GET','/api/tasks')).tasks,[]);
  await assert.rejects(async()=>request(guest,'POST','/api/tasks',{title:'추가'}));
  const {packs}=await request(owner,'GET','/api/knowledge-packs');
  const partsCount=packs.find(({id})=>id==='parts').count;
  const pack='/api/knowledge-packs/parts/install';
  assert.equal((await request(owner,'POST',pack)).added,partsCount);
  assert.equal((await request(owner,'POST',pack)).added,0);
  const market=await request(owner,'GET','/api/knowledge-packs');
  const selection={title:'정비 용어',description:'부품 명칭',category:'자동차',ids:market.shareableIds};
  const published=await request(owner,'POST','/api/knowledge-packs',selection);
  const guestMarket=await request(guest,'GET','/api/knowledge-packs');
  assert.equal(guestMarket.packs.find(({id})=>id===published.id).count,partsCount);
  await assert.rejects(()=>request(owner,'POST','/api/knowledge-packs',{...selection,ids:['unknown']}));
});

test('기본 용어팩 열 개는 한 줄 설명과 공유할 수 있는 고유 용어를 갖는다',async()=>{
  const {packs}=await request({...owner,demo:true},'GET','/api/knowledge-packs');
  assert.equal(packs.length,10);
  const ids=new Set(packs.map(pack=>pack.id));
  assert.equal(ids.size,packs.length);
  for(const id of ['parts','import','dental','construction','property','shipping']) assert.ok(ids.has(id),id);

  for(const [index,pack] of packs.entries()){
    assert.ok(pack.desc?.trim(),`${pack.id} 설명`);
    assert.doesNotMatch(pack.desc,/[\r\n]/,`${pack.id} 설명은 한 줄이어야 한다`);
    assert.ok(pack.count>=14 && pack.count<=18,`${pack.id} 용어 수: ${pack.count}`);

    const access={...owner,demo:true,workspace:{id:`ws_${String(index).padStart(19,'0')}`}};
    const {added}=await request(access,'POST',`/api/knowledge-packs/${pack.id}/install`);
    assert.equal(added,pack.count,`${pack.id}에 중복 용어가 없어야 한다`);
    const {shareableIds}=await request(access,'GET','/api/knowledge-packs');
    assert.equal(shareableIds.length,pack.count,`${pack.id}의 모든 용어와 표준 표기를 공유할 수 있어야 한다`);
    await request(access,'POST','/api/knowledge-packs',{
      title:pack.title,description:pack.desc,category:pack.category,ids:shareableIds,
    });
  }
});

test('AI가 출처와 함께 제안한 부품 표기는 멱등하며 개인정보는 제외한다',()=>{
  withWorkspace(owner,()=>{
    const d=db(),call={id:'c_fake',segments:JSON.stringify([{text:'오일필타'}])};
    d.prepare("INSERT INTO calls(id,source,status,created_at,recorded_at,segments) VALUES(?,'seed','ready','2026-10-01','2026-10-01',?)").run(call.id,call.segments);
    const values={items:[{part:'오일필터'}],fixes:[{heard:'오일필타',fixed:'오일필터'},{heard:'이름',fixed:'담당자'}]};
    collectCardTerms(d,call,values);collectCardTerms(d,call,values);
    assert.deepEqual({...d.prepare('SELECT count(*) AS n,status,source_seg_index FROM glossary WHERE source_call_id=?').get(call.id)},{n:1,status:'pending',source_seg_index:0});
  });
});

test('달력은 한국 날짜의 납기와 통화를 표시하고 카드 확인 질문은 체크 상태를 유지한다',async()=>{
  const call='c_fake_schedule';
  withWorkspace(owner,()=>{
    const d=db(),now='2026-12-01T17:05:00Z';
    d.prepare("INSERT INTO calls(id,created_at,recorded_at,source,status,title,caller_number) VALUES(?,?,?,'seed','ready','가짜 정비 문의','01000000000')").run(call,now,now);
    d.prepare("INSERT INTO cards(call_id,created_at,updated_at,due,ask_back,quote_amount) VALUES(?,?,?,'내일 10:15',?,12000)").run(call,now,now,JSON.stringify(['재고 재확인']));
  });
  const {events}=await request(owner,'GET','/api/calendar',null,{from:'2026-12-02',to:'2026-12-03'});
  assert.deepEqual(events.map(e=>[e.type,e.date,e.time]),[['call','2026-12-02','02:05'],['parts','2026-12-03','10:15']]);
  const order=(await request(owner,'GET','/api/operations/orders')).orders.find(o=>o.id===call);
  assert.equal(order.price,12000);
  assert.equal(order.phone,'010-****-0000');
  const {tasks}=await request(owner,'GET','/api/tasks',null,{callId:call});
  assert.equal(tasks[0].title,'재고 재확인');
  await request(owner,'PATCH','/api/tasks/'+tasks[0].id,{done:true});
  assert.equal((await request(owner,'GET','/api/tasks',null,{callId:call})).tasks[0].done,1);
});
