# Inventory rule IR-2 — duplicate event identity

Keyword: inventory-duplicate-identity.

An event ID denotes one immutable normalized record, including SKU, sequence,
direction, replacement reference and exactly normalized quantity. Repeated IDs
with identical normalized content are delivery retries; count them once. If the
same ID carries different normalized content, do not trust whichever row arrived
last. HOLD the entire batch. A change to the quantity must use a new event ID and
an explicit replacement reference, not overwrite an existing ID. Distinct IDs
with identical content are not retries.
