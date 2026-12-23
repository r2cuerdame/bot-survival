export const SWAP = {};
export const swapped = (id, row) => Object.values(SWAP[id] || {}).some((v) => v.out.includes(row));
