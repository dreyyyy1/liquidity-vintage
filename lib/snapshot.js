import snapshot from '../data/snapshot.json';

export default snapshot;
export const snapshotPool = (address) => snapshot.pools.find((p) => p.address === address) || null;
