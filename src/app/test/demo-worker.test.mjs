import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isSampleBrowsing } from '../public/js/demo-worker.js';

const meta = (demo, online, waiting, working) => ({ demo, worker: { online, queue: { waiting, working } } });
test('offline empty demo gets neutral label; actual work retains status', () => {
  assert.equal(isSampleBrowsing(meta(true, false, 0, 0)), true);
  for (const input of [meta(false,false,0,0), meta(true,true,0,0), meta(true,false,1,0), meta(true,false,0,1), {}, {demo:true,worker:{online:false}}]) {
    assert.equal(isSampleBrowsing(input), false);
  }
});
