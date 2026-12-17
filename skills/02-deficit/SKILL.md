# LL02 • Explain a deficit with a witness

For each tray list every compatible expected unit, including separate units with the same SKU. Seek a complete assignment using each tray and unit once. If none exists, return IMPOSSIBLE and hold every row. A degree check alone misses conflicts.

Show a subset of trays S with fewer distinct neighboring units N(S) than trays. Recompute N(S) by comparing the original masks to the full manifest. Check that all and only these neighbors are listed and that |N(S)| < |S|. Three trays marked 010? trying to use 0100 and 0101 provide a deficit of one even when every tray and every unit has at least one candidate.

Ask for a new reading of the subset and a recount. A deficit identifies a conflict. It cannot identify the guilty label or authorize an inventory change.
