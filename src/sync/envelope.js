// Sync envelope: payload, kind, attempt and kdfVersion wrapped with salt/iv/ciphertext.
// The passphrase and bearer token never appear in the serialized envelope.
export function envelopeShape() {
  return {
    workspaceId: null,
    operationId: null,
    kind: null,
    payload: null,
    kdfVersion: 1
  };
}

export function validateEnvelope(envelope) {
  const errors = [];
  if (!envelope || typeof envelope !== 'object') return ['envelope is not an object'];
  if (typeof envelope.operationId !== 'string' || !/^[a-f0-9-]{36}$/.test(envelope.operationId)) errors.push('operationId must be a lowercase UUID');
  if (typeof envelope.workspaceId !== 'string' || !/^[a-f0-9-]{36}$/.test(envelope.workspaceId)) errors.push('workspaceId must be a UUID');
  if (!['projects', 'papers', 'signatures', 'revisions'].includes(envelope.resource)) errors.push('resource not allowed');
  if (typeof envelope.payload !== 'string') errors.push('payload must be a string');
  if (Number(envelope.payload && envelope.payload.length) > 262144) errors.push('payload too large');
  if (typeof envelope.saltB64 !== 'string' || envelope.saltB64.length === 0) errors.push('saltB64 missing');
  if (typeof envelope.ivB64 !== 'string' || envelope.ivB64.length === 0) errors.push('ivB64 missing');
  if (typeof envelope.ciphertextB64 !== 'string' || envelope.ciphertextB64.length === 0) errors.push('ciphertextB64 missing');
  if (envelope.kdfVersion !== 1) errors.push('kdfVersion must be 1');
  return errors;
}

export function assertNoSecrets(envelope) {
  const serialized = JSON.stringify(envelope);
  const forbidden = ['passphrase', 'bearer', 'token', 'password', 'secret'];
  const leaked = [];
  for (const key of Object.keys(envelope || {})) {
    if (forbidden.includes(key)) leaked.push(key);
  }
  if (typeof serialized === 'string' && /Bearer\s/i.test(serialized)) leaked.push('bearer phrase');
  return leaked;
}
