// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync,copyFileSync,mkdtempSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createInterface} from 'node:readline';
const base=fileURLToPath(new URL('.',import.meta.url));
const workRoot=join(base,'.work');
mkdirSync(workRoot,{recursive:true});
const temp=mkdtempSync(join(workRoot,'run-'));
const home=join(temp,'publisher-home'), receiverHome=join(temp,'receiver-home');
mkdirSync(home);mkdirSync(receiverHome);
const publishEnv={...process.env,HOME:home,GROK_HOME:join(home,'grok')};
const receiverEnv={...process.env,HOME:receiverHome,GROK_HOME:join(receiverHome,'grok')};
// No inherited Knolo identity, host roots or configuration; all scopes explicit.
for (const env of [publishEnv,receiverEnv])for(const key of Object.keys(env))if(key.startsWith('KNOLO_'))delete env[key];
const binary=name=>join(base,'node_modules','.bin',name);
function run(name,args,env=receiverEnv){
  return execFileSync(binary(name),args,{env,cwd:base,encoding:'utf8',timeout:90000,maxBuffer:4*1024*1024});
}
function mustFail(name,args){try{run(name,args);assert.fail('unexpected success')}catch(err){if(err.code==='ERR_ASSERTION')throw err;assert.ok(typeof err.status==='number'&&err.status!==0,String(err));return String(err.stderr??'').slice(0,1000);}}
const output=join(temp,'build'), cfg=join(temp,'box.json');
const buildConfig=out=>({grokHome:join(home,'grok'),output:out,agents:['inventory'],agentId:'inventory',
 scopes:{files:{roots:[join(base,'rules')]},skills:{roots:[]},memory:{roots:[]},transcripts:{roots:[]}}});
writeFileSync(cfg,JSON.stringify(buildConfig(output),null,2));
run('knolo-box',['build','--config',cfg],publishEnv);
const pins=JSON.parse(readFileSync(join(output,'pins.json'),'utf8'));
const {sha256,stateRoot}=pins.scopes.files;
const image=join(output,'files.v5');
const hash=buffer=>createHash('sha256').update(buffer).digest('hex');
assert.equal(hash(readFileSync(image)),sha256);
const exportDir=join(temp,'export');mkdirSync(exportDir);
const exportReport=run('knolo-box',['export','--config',cfg,'--out',exportDir,'--license','Apache-2.0'],publishEnv);
assert.equal(hash(readFileSync(join(exportDir,'files.v5'))),sha256);
const rebuildOutput=join(temp,'rebuild'),cfg2=join(temp,'box-rebuild.json');
writeFileSync(cfg2,JSON.stringify(buildConfig(rebuildOutput),null,2));
run('knolo-box',['build','--config',cfg2],publishEnv);
assert.equal(hash(readFileSync(join(rebuildOutput,'files.v5'))),sha256,'clean rebuild must be identical');
const copied=join(receiverHome,'files.v5'), policy=join(receiverHome,'policy.json');
copyFileSync(join(exportDir,'files.v5'),copied);copyFileSync(join(output,'policy.json'),policy);
const audit=join(receiverHome,'audit');mkdirSync(audit);
const mount=join(receiverHome,'mcp.json');
run('knolo',['verify',copied]);
run('knolo',['mount','add','sha256:'+sha256,'--path',copied,'--policy',policy,'--config',mount,'--id','inventory-rules','--agent','receiver','--audit-dir',audit]);
function connect(){
  const proc=spawn(binary('knolo-mcp'),['--config',mount],{cwd:receiverHome,env:receiverEnv,stdio:['pipe','pipe','pipe']});
  const rl=createInterface({input:proc.stdout});
  let sequence=0,diagnostics='';
  const pending=new Map();
  proc.stderr.on('data',b=>{diagnostics=(diagnostics+b.toString()).slice(-4000)});
  const rejectAll=err=>{for(const p of pending.values()){clearTimeout(p.timer);p.reject(err)} pending.clear()};
  proc.on('error',rejectAll);proc.on('exit',(c,s)=>rejectAll(new Error('MCP exited '+c+'/'+s+' '+diagnostics)));
  rl.on('line',line=>{
    try {
      const response=JSON.parse(line),p=pending.get(response.id);
      if(!p)return;
      clearTimeout(p.timer); pending.delete(response.id);
      if(response.error)p.reject(new Error(JSON.stringify(response.error)));else p.resolve(response.result);
    }catch(e){rejectAll(e)}
  });
  const send=message=>proc.stdin.write(JSON.stringify({jsonrpc:'2.0',...message})+'\n');
  const request=(method,params)=>new Promise((resolve,reject)=>{
    const id=++sequence;
    const timer=setTimeout(()=>{pending.delete(id);reject(new Error('MCP timeout '+method+' '+diagnostics))},30000);
    pending.set(id,{resolve,reject,timer});send({id,method,params});
  });
  return {request,notify:(method,params={})=>send({method,params}),close:()=>{proc.stdin.end();proc.kill();rl.close()}};
}
const topics=[
 ['IR-1','inventory-unit-boundary','unit-boundary.md'],
 ['IR-2','inventory-duplicate-identity','duplicate-id.md'],
 ['IR-3','inventory-correction-chain','correction-chain.md'],
 ['IR-4','inventory-balance-gate','balance-gate.md']
];
const evidenceDir=process.argv[2]?resolve(process.argv[2]):join(base,'proof');
mkdirSync(evidenceDir,{recursive:true});
copyFileSync(copied,join(evidenceDir,'files.v5'));
copyFileSync(policy,join(evidenceDir,'policy.json'));
const results=[];
const mcp=connect();
try {
  await mcp.request('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'inventory-receipt-demo',version:'1.0.0'}});
  mcp.notify('notifications/initialized');
  for(const [rule,query,file] of topics){
    const response=await mcp.request('tools/call',{name:'knolo_search',arguments:{query,imageIds:['inventory-rules'],limit:1}});
    assert.equal(response.isError??false,false,JSON.stringify(response));
    const hit=response.structuredContent.hits[0];
    assert.ok(hit?.excerpt.includes(file),JSON.stringify(response));
    assert.ok(hit.excerpt.includes(rule),JSON.stringify(response));
    assert.equal(hit.stateRoot,stateRoot);
    const bundlePath=join(temp,rule+'.receipt.json');
    run('knolo',['receipt','export',hit.receiptId,'--config',mount,'--redact','--out',bundlePath]);
    const verified=JSON.parse(run('knolo',['receipt','verify',bundlePath,'--pack',copied]));
    const cited=JSON.parse(run('knolo',['receipt','cite',bundlePath,'--pack',copied]));
    assert.equal(verified.ok,true);assert.equal(verified.byteSha256,sha256);assert.equal(verified.stateRoot,stateRoot);
    assert.equal(verified.integrity,'record-and-replay');
    assert.equal(cited.pack.byteSha256,sha256);
    const bundleFile=rule+'.receipt.json';
    copyFileSync(bundlePath,join(evidenceDir,bundleFile));
    writeFileSync(join(evidenceDir,rule+'.verify.json'),JSON.stringify(verified,null,2)+'\n');
    writeFileSync(join(evidenceDir,rule+'.cite.json'),JSON.stringify(cited,null,2)+'\n');
    results.push({rule,query,file,receipt:bundleFile,receiptId:hit.receiptId,excerpt:hit.excerpt,verify:verified,cite:cited});
  }
}finally{mcp.close()}
const tamper=join(temp,'tampered.v5');const bytes=readFileSync(copied);bytes[bytes.length-1]^=1;writeFileSync(tamper,bytes);
const denied=mustFail('knolo',['receipt','verify',join(temp,'IR-1.receipt.json'),'--pack',tamper]);
const altered=JSON.parse(readFileSync(join(temp,'IR-1.receipt.json'),'utf8'));altered.pack.byteSha256='0'.repeat(64);
const tamperedBundle=join(temp,'tampered.receipt.json');writeFileSync(tamperedBundle,JSON.stringify(altered));
const deniedBundle=mustFail('knolo',['receipt','verify',tamperedBundle,'--pack',copied]);
const report={sha256,stateRoot,cleanRebuildIdentical:true,exportMatchesPin:true,
  negativeControls:{oneBytePackMutationRejected:true,changedBundlePinRejected:true},
  rules:results};
writeFileSync(join(evidenceDir,'report.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({sha256,stateRoot,rules:results.map(r=>({rule:r.rule,receiptId:r.receiptId,bundleSha256:r.cite.bundleSha256})),cleanRebuildIdentical:true,negativeControls:report.negativeControls},null,2));
