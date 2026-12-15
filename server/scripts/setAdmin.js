// Usage: npm run set-admin -- someone@example.com
// Gives a Firebase user the `admin` custom claim. They must sign in again for it to apply.
import '../src/config/env.js';
import { firebaseAuth } from '../src/config/firebase.js';

const email = process.argv[2];
if (!email) {
  console.error('Usage: npm run set-admin -- <email>');
  process.exit(1);
}
const user = await firebaseAuth.getUserByEmail(email);
await firebaseAuth.setCustomUserClaims(user.uid, { ...(user.customClaims || {}), admin: true });
console.log(`${email} is now an admin. Ask them to sign out and back in.`);
