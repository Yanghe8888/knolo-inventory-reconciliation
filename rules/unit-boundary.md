# Inventory rule IR-1 — unit boundary

Keyword: inventory-unit-boundary.

The canonical ledger quantity is an integral count of individual items. A receipt
or issue quantity is a positive decimal string with at most three fractional
digits, not a floating-point number. A case has an item-specific integer pack
size in the fixed catalogue: BOLT has 12 each per case; WASHER has 8 each per case.
For a count of cases, multiply exactly in thousandths and divide only if the
result is an integer. For counts of each, require an integer. Never round away a
fractional item. Unknown SKU, unknown unit, zero/negative, out-of-range or
nonintegral normalized quantity is HOLD. A case of one item is not necessarily the
same size as a case of another. Thus 0.5 case BOLT is 6 each; 0.1 case BOLT is HOLD.
This is a fictional demonstration catalogue, not a universal packaging rule.
