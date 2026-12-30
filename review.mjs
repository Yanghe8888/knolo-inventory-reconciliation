// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const base=fileURLToPath(new URL('.',import.meta.url));
const dir=resolve(process.argv[2]??join(base,'proof'));
const home=mkdtempSync(join(tmpdir(),'knolo-inventory-review-'));
const env={...process.env,HOME:home,GROK_HOME:join(home,'grok')};
for(const k of Object.keys(env))if(k.startsWith('KNOLO_'))delete env[k];
const binary=join(base,'node_modules','.bin','knolo');
const pack=join(dir,'files.v5');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const expectedPin={byteSha256:'dc64e6af95fe65cacbc75f980af7123a7a3587e61702f09fa04f2eaf2c468513',stateRoot:'sha256-e516563f4d3bd464012abd9a6695d5e0b0fb76874d8ae5fb3cf4b7b824bc318e'};
const topics=[
 ['IR-1','inventory-unit-boundary'],['IR-2','inventory-duplicate-identity'],
 ['IR-3','inventory-correction-chain'],['IR-4','inventory-balance-gate']
];
const verify=(command,file)=>JSON.parse(execFileSync(binary,['receipt',command,file,'--pack',pack],{env,cwd:base,encoding:'utf8',timeout:90000}));
function checkBinding(bundle,expectedQuery){
  assert.deepEqual(bundle.pack,expectedPin);
  assert.equal(bundle.receipt.query,expectedQuery);
  assert.deepEqual(bundle.receipt.queryResult.plan.textQuery.terms,[{text:expectedQuery,phrase:false}]);
  assert.equal(bundle.receipt.queryResult.plan.textQuery.mode,'all');
  assert.equal(bundle.receipt.hitCount,1);
  assert.equal(bundle.receipt.authorization.decision,'allow');
  assert.equal(bundle.receipt.authorization.allowedHits.length,1);
  assert.equal(bundle.receipt.returned.length,1);
  assert.equal(bundle.receipt.returned[0].objectId,bundle.receipt.authorization.allowedHits[0].objectId);
}
try{
  assert.equal(hash(readFileSync(pack)),expectedPin.byteSha256);
  const receipts=[];
  for(const [id,query] of topics){
    const file=join(dir,id+'.receipt.json');
    const bundle=JSON.parse(readFileSync(file,'utf8'));
    const v=verify('verify',file), c=verify('cite',file);
    assert.equal(v.ok,true);assert.equal(v.integrity,'record-and-replay');
    assert.equal(v.redactedCaller,true);
    assert.equal(v.receiptId,bundle.receipt.receiptId);
    assert.equal(v.byteSha256,expectedPin.byteSha256);
    assert.equal(v.stateRoot,expectedPin.stateRoot);
    assert.deepEqual(c.pack,expectedPin);
    assert.equal(c.bundleSha256,'sha256-'+hash(readFileSync(file)));
    checkBinding(bundle,query);
    // Verify that a valid receipt from the same pack for a different rule is not
    // mistaken for the expected proof merely because Knolo says integrity OK.
    const other=topics.find(([otherId])=>otherId!==id)[1];
    assert.throws(()=>checkBinding(bundle,other),{name:'AssertionError'});
    receipts.push({rule:id,query,receiptId:v.receiptId,bundleSha256:c.bundleSha256});
  }
  console.log(JSON.stringify({verified:receipts,wrongRuleSubstitutionRejected:4},null,2));
}finally{rmSync(home,{recursive:true,force:true})}
