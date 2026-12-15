import { initializeApp, getApps, cert, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

function loadServiceAccount() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    return JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
  }
  if (process.env.FIREBASE_SERVICE_ACCOUNT_BASE64) {
    return JSON.parse(
      Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT_BASE64, 'base64').toString('utf8'),
    );
  }
  return null; // fall back to GOOGLE_APPLICATION_CREDENTIALS
}

if (!getApps().length) {
  const sa = loadServiceAccount();
  initializeApp({ credential: sa ? cert(sa) : applicationDefault() });
}

export const firebaseAuth = getAuth();
