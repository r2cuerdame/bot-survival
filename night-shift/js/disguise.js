export const DISGUISE = {
  hall: { as: 'pot', spots: [[0.1, 0.35, -1], [0.54, 0.64, 1], [0.66, 1, 1]] },
  vent: { as: 'bucket', size: 0.8, spots: [[0.6, 0.75, 1]] },
  door: { as: 'washer', spots: [[0.59, 0.84, 1]] },
  kitchen: { as: 'hamper', spots: [[0, 0.09, 1], [0.17, 0.37, -1]] },
  laundry: { as: 'gas', spots: [[0.11, 0.42, -1], [0.43, 0.59, -1], [0.76, 0.92, -1]] }
};
export const spotAt = (id, p) => DISGUISE[id]?.spots.find(([from, to]) => p >= from && p <= to) || null;
