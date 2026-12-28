// Firebase web app config. These values are public identifiers that ship in
// every Firebase web app; access is protected by Firebase Auth rules and the
// authorized-domains list, not by keeping them secret.
// Env vars override them for local testing against another project.
export const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyBEoeR9DuCefl5P9SM2MadN2v7N3WEtRFw',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'sosonline-f76c8.firebaseapp.com',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'sosonline-f76c8',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '1:1072713456072:web:4e61a3d9a8a13dfa9a48fd',
};
