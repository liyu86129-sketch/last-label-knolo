// Pick a single position to revisit, considering only globally viable units.
export function rescan(expected, observed, result) {
  if (result.status !== 'ambiguous') return null;
  const sku = new Map(expected.map(row => [row.id,row.sku]));
  let best = null;
  for (let i=0; i<result.rows.length; i++) {
    const row = result.rows[i];
    if (row.possible.length < 2) continue;
    const mask = observed[i].mask;
    for (let j=0; j<mask.length; j++) {
      if (mask[j] !== '?') continue;
      const groups = new Map();
      for (const unit of row.possible) {
        const symbol = sku.get(unit)[j];
        groups.set(symbol,(groups.get(symbol) || 0)+1);
      }
      if (groups.size<2) continue;
      const worst = Math.max(...groups.values());
      const reduction = row.possible.length - worst;
      if (!best || reduction>best.reduction || (reduction===best.reduction && worst<best.worst)) {
        best = {id:row.id, position:j+1, symbols:[...groups.keys()].sort(), worst, reduction};
      }
    }
  }
  return best;
}
