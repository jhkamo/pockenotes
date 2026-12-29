// letters only, without links, pictures and box marks: enough to tell that two versions are the same answer
export const gist = (md, n = 150) => md.replace(/!\[[^\]]*\]\([^)]*\)|\[![^\]]*\]|\]\([^)]*\)/g, '').replace(/[^\p{L}\p{N}]/gu, '').slice(0, n);
export const validTime = (t) => (Number.isFinite(t) && t > Date.UTC(2022, 9, 1) && t < Date.now() + 864e5 ? Math.round(t) : null);
