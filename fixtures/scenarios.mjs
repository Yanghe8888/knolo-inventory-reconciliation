// SPDX-License-Identifier: Apache-2.0
export const e=(id,sequence,quantity,unit='each',direction='receipt',replaces=null,sku='BOLT')=>({id,sku,sequence,direction,quantity,unit,replaces});
const open=e('A',1,'1','case');
const issue=e('B',2,'8','each','issue');
export const scenarios=[
 {name:'mixed units + equivalent retry + correction',rows:[open,e('A',1,'12'),issue,e('C',2,'0.5','case','issue','B')],expected:{decision:'READY',balances:{BOLT:'6',WASHER:'0'},retries:1,corrections:1}},
 {name:'per-SKU case sizes',rows:[e('A',1,'0.5','case'),e('B',1,'0.5','case','receipt',null,'WASHER')],expected:{decision:'READY',balances:{BOLT:'6',WASHER:'4'}}},
 {name:'fractional individual count',rows:[e('A',1,'0.1','case')],expected:{decision:'HOLD',rule:'IR-1'}},
 {name:'floating number forbidden',rows:[e('A',1,1.2)],expected:{decision:'HOLD',rule:'IR-1'}},
 {name:'conflicting same ID',rows:[open,e('A',1,'13')],expected:{decision:'HOLD',rule:'IR-2'}},
 {name:'same quantity new identity counts twice',rows:[open,e('D',2,'12')],expected:{decision:'READY',balances:{BOLT:'24',WASHER:'0'}}},
 {name:'forward references and chained correction',rows:[e('D',2,'5','each','issue','C'),e('C',2,'6','each','issue','B'),issue,open],expected:{decision:'READY',balances:{BOLT:'7',WASHER:'0'},corrections:2}},
 {name:'forked correction',rows:[open,issue,e('C',2,'6','each','issue','B'),e('D',2,'7','each','issue','B')],expected:{decision:'HOLD',rule:'IR-3'}},
 {name:'missing predecessor',rows:[e('A',1,'1','each','receipt','Z')],expected:{decision:'HOLD',rule:'IR-3'}},
 {name:'rootless cycle',rows:[e('A',1,'1','each','receipt','B'),e('B',1,'2','each','receipt','A')],expected:{decision:'HOLD',rule:'IR-3'}},
 {name:'correction cross-SKU contamination',rows:[open,e('B',1,'2','each','receipt','A','WASHER')],expected:{decision:'HOLD',rule:'IR-3'}},
 {name:'ambiguous effective sequence',rows:[open,e('B',1,'1')],expected:{decision:'HOLD',rule:'IR-3'}},
 {name:'temporal negative despite final surplus',rows:[e('A',1,'8','each','issue'),e('B',2,'9')],expected:{decision:'HOLD',rule:'IR-4'}},
 {name:'quarantine entire batch',rows:[e('A',1,'8','each','issue'),e('B',1,'9','each','receipt',null,'WASHER')],expected:{decision:'HOLD',rule:'IR-4'}},
 {name:'exact boundary',rows:[e('A',1,'0.125','case','receipt',null,'WASHER')],expected:{decision:'READY',balances:{BOLT:'0',WASHER:'1'}}},
 {name:'unknown unit',rows:[e('A',1,'1','box')],expected:{decision:'HOLD',rule:'IR-1'}},
 {name:'noncanonical numeric string',rows:[e('A',1,'1e1')],expected:{decision:'HOLD',rule:'IR-1'}},
 {name:'quantity overflow',rows:[e('A',1,'1000000000','case')],expected:{decision:'HOLD',rule:'IR-1'}},
 {name:'correction changes direction',rows:[open,e('B',1,'12','each','issue','A')],expected:{decision:'HOLD',rule:'IR-3'}},
 {name:'empty valid ledger',rows:[],expected:{decision:'READY',balances:{BOLT:'0',WASHER:'0'}}}
];
