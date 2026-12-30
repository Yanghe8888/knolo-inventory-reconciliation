// SPDX-License-Identifier: Apache-2.0
import {reconcile} from './reconcile.mjs';
import {scenarios} from './fixtures/scenarios.mjs';
import assert from 'node:assert/strict';
const results=scenarios.map(s=>{const got=reconcile(s.rows); for(const [k,v] of Object.entries(s.expected))assert.deepEqual(got[k],v);return {scenario:s.name,result:got}});
console.log(JSON.stringify(results,null,2));
