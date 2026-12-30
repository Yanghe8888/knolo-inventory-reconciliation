// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {reconcile} from './reconcile.mjs';
import {scenarios,e} from './fixtures/scenarios.mjs';
for(const s of scenarios){
  test(s.name,()=>{
    for(const rows of [s.rows,[...s.rows].reverse()]){
      const result=reconcile(rows);
      for(const [key,value] of Object.entries(s.expected))assert.deepEqual(result[key],value);
      if(result.decision==='HOLD')assert.equal('balances' in result,false);
    }
  });
}
test('all permutations of a chain preserve complete READY result',()=>{
  const rows=[e('A',1,'12'),e('B',2,'8','each','issue'),e('C',2,'6','each','issue','B')];
  const expected=reconcile(rows);
  for(const a of rows)for(const b of rows.filter(x=>x!==a)){
    const c=rows.find(x=>x!==a&&x!==b);
    assert.deepEqual(reconcile([a,b,c]),expected);
  }
});
test('independent integer oracle for 0.001..1.000 cases',()=>{
  for(const [sku,size] of [['BOLT',12],['WASHER',8]]){
    for(let k=1;k<=1000;k++){
      const decimal=k===1000?'1':'0.'+String(k).padStart(3,'0');
      const got=reconcile([e('A',1,decimal,'case','receipt',null,sku)]);
      const q=k*size;
      assert.equal(got.decision,q%1000?'HOLD':'READY');
      if(q%1000===0)assert.equal(got.balances[sku],String(q/1000));
    }
  }
});
test('very long correction chain does not recurse',()=>{
  const rows=[e('A0',1,'1')];
  for(let i=1;i<2500;i++)rows.push(e('A'+i,1,String(i+1),'each','receipt','A'+(i-1)));
  assert.equal(reconcile(rows).balances.BOLT,'2500');
});
