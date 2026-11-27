/* Student login settings (Firebase project: kumar-math-hsc).
   These values are not secret; the Firestore security rules keep student data safe.
   Set KM_FIREBASE_CONFIG to null to switch login off. */
window.KM_FIREBASE_CONFIG = {
  apiKey: "AIzaSyBxEhlJtwS05ll_OlJFRlimII-YrCQwOPI",
  authDomain: "kumar-math-hsc.firebaseapp.com",
  projectId: "kumar-math-hsc",
  storageBucket: "kumar-math-hsc.firebasestorage.app",
  messagingSenderId: "583067036975",
  appId: "1:583067036975:web:0a8fcf8d82bfc41b5a05da"
};

// Teacher accounts that see the teacher dashboard, stored as SHA-256 of the lower-case Gmail
// so the address isn't readable here. The real access check is in the Firestore rules.
// To add a teacher: ask Claude, or compute sha256("their.gmail@gmail.com") and add it below,
// and add the plain address to the rules in Firebase.
window.KM_TEACHER_HASHES = [
  "640584083a192407c9a4f68c0826973ab7a9119767fbd8c131a163b3e8d09a9a"
];
window.KM_TEACHER_EMAILS = [];
