// SPDX-License-Identifier: Apache-2.0
// No runtime dependencies. Only synthetic inventory inputs are supplied.
const catalogue = new Map([['BOLT', 12n], ['WASHER', 8n]]);
const MAX_RECORDS = 10000;
const MAX_QUANTITY = 1000000000n;
const ID = /^[A-Z][A-Z0-9_-]{0,31}$/;
const qtyPattern = /^(?:0|[1-9][0-9]{0,9})(?:\.[0-9]{1,3})?$/;
class Hold extends Error {
  constructor(rule, reason) { super(reason); this.rule=rule; }
}
function fail(rule, reason) { throw new Hold(rule, reason); }
function normalize(row, index) {
  const err = (rule, message) => fail(rule, 'row '+index+': '+message);
  if (!row || Object.getPrototypeOf(row) !== Object.prototype)
    err('IR-1', 'expected a plain record');
  const keys = Object.keys(row).sort().join(',');
  if (keys !== 'direction,id,quantity,replaces,sequence,sku,unit')
    err('IR-1','unexpected or missing fields');
  const {id,sku,sequence,direction,quantity,unit,replaces}=row;
  if (typeof id !== 'string' || !ID.test(id) || (!Number.isSafeInteger(sequence) || sequence<1 || sequence>MAX_RECORDS)
       || (replaces !== null && (typeof replaces!=='string'||!ID.test(replaces)))) err('IR-1','invalid event identity or sequence');
  if (!catalogue.has(sku) || !['receipt','issue'].includes(direction) || !['each','case'].includes(unit)
      || typeof quantity!=='string' || !qtyPattern.test(quantity)) err('IR-1','invalid SKU, direction, unit or decimal quantity');
  const [whole,fraction='']=quantity.split('.');
  const thousandths=BigInt(whole)*1000n+BigInt(fraction.padEnd(3,'0'));
  const converted=thousandths*(unit==='case'?catalogue.get(sku):1n);
  if (converted===0n || converted%1000n!==0n || converted/1000n>MAX_QUANTITY)
    err('IR-1','quantity is not a positive integral item count within the supported bound');
  return {id,sku,sequence,direction,each:String(converted/1000n),replaces};
}
export function reconcile(input) {
  try {
    if(!Array.isArray(input)||input.length>MAX_RECORDS) fail('IR-1','invalid batch length');
    const events=new Map();
    let retries=0;
    for (let i=0;i<input.length;i++) {
      const e=normalize(input[i],i+1);
      if(events.has(e.id)){
        if(JSON.stringify(events.get(e.id))!==JSON.stringify(e))fail('IR-2','conflicting event ID '+e.id);
        retries++;
      } else events.set(e.id,e);
    }
    const successor=new Map(), roots=[], sequenceKeys=new Set();
    for(const e of events.values()) {
      if(e.replaces===null) {
        const key=e.sku+'/'+e.sequence;
        if(sequenceKeys.has(key)) fail('IR-3','duplicate effective sequence '+key);
        sequenceKeys.add(key); roots.push(e); continue;
      }
      const previous=events.get(e.replaces);
      if(!previous||e.id===e.replaces) fail('IR-3','missing or self replacement '+e.id);
      if(e.sku!==previous.sku||e.sequence!==previous.sequence||e.direction!==previous.direction)
        fail('IR-3','replacement crosses movement identity '+e.id);
      if(successor.has(previous.id)) fail('IR-3','forked replacement '+previous.id);
      successor.set(previous.id,e);
    }
    const active=[], seen=new Set();
    for(const root of roots){
      let current=root;
      while(current){
        if(seen.has(current.id)) fail('IR-3','cyclic or overlapping chain '+current.id);
        seen.add(current.id);
        if(!successor.has(current.id)){active.push(current);break;}
        current=successor.get(current.id);
      }
    }
    if(seen.size!==events.size) fail('IR-3','rootless correction cycle');
    active.sort((a,b)=>a.sku<b.sku?-1:a.sku>b.sku?1:a.sequence-b.sequence);
    const balances=new Map([...catalogue.keys()].map(sku=>[sku,0n]));
    const journal=[];
    for(const e of active){
      const next=balances.get(e.sku)+(e.direction==='receipt'?1n:-1n)*BigInt(e.each);
      if(next<0n)fail('IR-4','negative chronological balance after '+e.id);
      balances.set(e.sku,next); journal.push({...e,balance:String(next)});
    }
    return {decision:'READY',retries,corrections:events.size-active.length,
      balances:Object.fromEntries([...balances].map(([k,v])=>[k,String(v)])),journal};
  } catch(e){
    if(e instanceof Hold)return {decision:'HOLD',rule:e.rule,reason:e.message};
    throw e;
  }
}
