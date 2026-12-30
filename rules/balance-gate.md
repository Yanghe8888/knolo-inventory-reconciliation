# Inventory rule IR-4 — balance gate

Keyword: inventory-balance-gate.

Start each known SKU at zero in this synthetic ledger. Order the active terminal
records by effective sequence, independently by SKU. A receipt increases stock;
an issue decreases stock. If a chronological balance is ever below zero, HOLD
even if the final balance would be nonnegative. A valid batch returns READY and
exact nonnegative balances. On HOLD, withhold all balances rather than publishing
partial quantities from unaffected items. Receipt verification certifies the
retrieval of a pinned rule, not that the input ledger is truthful, complete or
authorized, and not that the independent evaluator is correct.
