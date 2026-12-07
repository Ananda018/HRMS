const crypto = require('crypto');

const TRANSFER_ENCRYPTION_PREFIX = 'enc:tx:v1:';
const TRANSFER_ENCRYPTION_AADS = [
  Buffer.from('KORAHR:screenshot:transport:v1', 'utf8'),
  Buffer.from('effortrak:screenshot:transport:v1', 'utf8'),
];

function deriveCompanyTransportKey(projectKey, companyId) {
  return crypto
    .createHmac('sha256', String(projectKey || ''))
    .update(`company:${String(companyId || 0)}`)
    .digest();
}

/**
 * Decrypts AES-256-GCM transport values sent by the desktop agent (`enc:tx:v1:<base64(nonce+tag+ct)>`).
 * Plaintext values without the prefix are returned unchanged.
 */
function decryptTransportValue(value, companyId, projectKey) {
  if (value === undefined || value === null || value === '') {
    return value;
  }

  const raw = String(value);
  if (!raw.startsWith(TRANSFER_ENCRYPTION_PREFIX)) {
    return raw;
  }

  const packed = Buffer.from(raw.slice(TRANSFER_ENCRYPTION_PREFIX.length), 'base64');
  if (packed.length <= 28) {
    return raw;
  }

  const nonce = packed.subarray(0, 12);
  const tag = packed.subarray(12, 28);
  const ciphertext = packed.subarray(28);
  const key = deriveCompanyTransportKey(projectKey, companyId);

  for (const aad of TRANSFER_ENCRYPTION_AADS) {
    try {
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, nonce);
      decipher.setAAD(aad);
      decipher.setAuthTag(tag);
      const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
      return decrypted.toString('utf8');
    } catch {
      // Try next supported AAD
    }
  }

  return null;
}

module.exports = {
  TRANSFER_ENCRYPTION_PREFIX,
  decryptTransportValue,
};
