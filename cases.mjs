// One character erased between the first two cases. No customer data.
const list = pairs => pairs.map(([id, sku]) => ({id, sku}));
const manifest = list([['R1','0100'],['R2','0101'],['R3','0201'],['R4','0301']]);
const trays = (...masks) => masks.map((mask, i) => ({id: 'T'+(i+1), mask}));
export const cases = {
  unique: {expected:manifest, observed:trays('0100','010?','0201','0?01')},
  ambiguous: {expected:manifest, observed:trays('010?','010?','0201','0?01')},
  impossible: {expected:manifest, observed:trays('010?','010?','010?','0?01')},
  twins: {expected:list([['U1','011A'],['U2','011A']]), observed:trays('011A','011A')},
  count: {expected:manifest, observed:trays('0100','010?','0201')}
};
export const rules = [
  ['LL01','manifest intake damaged'],
  ['LL02','deficit witness'],
  ['LL03','forced pairing global'],
  ['LL04','ambiguity explanations'],
  ['LL05','receipt boundary']
];
