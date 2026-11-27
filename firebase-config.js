/* Student login settings. Fill these in (see Login-Setup-Guide.md), then upload this file to GitHub.
   While KM_FIREBASE_CONFIG is null the app runs without login. */

// Paste the firebaseConfig object from Firebase console → Project settings → Your apps → Web app.
// These values are not secret; your Firestore rules keep the data safe.
window.KM_FIREBASE_CONFIG = null;
/* Example of what it looks like:
window.KM_FIREBASE_CONFIG = {
  apiKey: "AIza....",
  authDomain: "kumar-math-hsc.firebaseapp.com",
  projectId: "kumar-math-hsc",
  storageBucket: "kumar-math-hsc.appspot.com",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef"
};
*/

// Gmail address(es) that see the teacher dashboard. Must match firestore.rules.
window.KM_TEACHER_EMAILS = ["YOUR.TEACHER.GMAIL@gmail.com"];
