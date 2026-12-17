# LL01 • Manifest intake for damaged return labels

Use this rule only for one closed batch. The operator must confirm that every expected unit is present exactly once, nothing extra is present, and each legible character was transcribed correctly. If any assumption is uncertain, request a rescan and keep the batch on hold regardless of the matching result.

Input is a list of expected (unit ID, SKU) pairs and a list of observed (tray ID, label mask) pairs. Use opaque unit IDs, never customer information. Treat codes as strings. A question mark replaces exactly one unreadable character. Preserve leading zeroes, dashes and length. For example, 0?01 fits 0301. It cannot fit 301. Keep duplicate SKUs as different units.

Reject invalid syntax or repeated IDs within a list. On unequal counts report COUNT and stop, even if some masks look exact. Do not fabricate a missing row. For equal counts ask whether the candidates can cover the whole manifest.
