# Inventory rule IR-3 — correction graph

Keyword: inventory-correction-chain.

A correction is a full replacement record, not a delta. It names one existing
event as replaces and must share that event's SKU, direction and effective
sequence. Forward references may arrive in any order; resolve after loading the
whole batch. Each event has at most one direct successor. A missing reference,
fork, self-reference, cycle, or change to scope/direction/sequence is HOLD.
Only the terminal leaf in each valid chain contributes its quantity. Never add
the replacement to its predecessor. Different root movements for the same item
must not share an effective sequence.
