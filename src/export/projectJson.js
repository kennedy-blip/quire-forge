// Deterministic project JSON export. Sorted keys, two-space indent, LF, single trailing newline.

function sortValue(v) {
  if (Array.isArray(v)) return v.map(sortValue);
  if (v && typeof v === 'object') {
    const out = {};
    for (const key of Object.keys(v).sort()) out[key] = sortValue(v[key]);
    return out;
  }
  return v;
}

export function buildProjectJson(input) {
  const doc = {
    app: 'quire-forge',
    schemaVersion: 2,
    project: sortValue(input.project),
    signatures: Array.isArray(input.signatures) ? input.signatures.map((s) => sortValue(s)) : []
  };
  return JSON.stringify(sortValue(doc), null, 2) + '\n';
}

export function projectJsonBytes(input) {
  return new TextEncoder().encode(buildProjectJson(input));
}
