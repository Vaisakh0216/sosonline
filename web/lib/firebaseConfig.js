// Firebase web app config. These values are public identifiers that ship in
// every Firebase web app; access is protected by Firebase Auth rules and the
// authorized-domains list, not by keeping them secret.
// Env vars override them for local testing against another project.
export const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || '',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || '',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '',
};
