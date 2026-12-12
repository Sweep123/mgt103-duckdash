/*
 * firebase.js: loads Firebase from the CDN and keeps the nav in sync with who's logged in.
 *
 * - In demo mode (DEMO, set in common.js) nothing is loaded: `fb` stays null.
 * - If js/firebase-config.js still has placeholder values, `fb` is also null
 *   and the site behaves as logged out.
 *
 * Other modules: import { fb, userReady } from "./firebase.js";
 */
import { firebaseConfig } from "./firebase-config.js";
import { ADMIN_UIDS } from "./admin-config.js";

const CDN = "https://www.gstatic.com/firebasejs/10.12.2";
export const configured = !String(firebaseConfig.apiKey).startsWith("YOUR_");

export let fb = null; // { auth, db, A: auth functions, F: firestore functions }

if (!DEMO && configured) {
  const [{ initializeApp }, A, F] = await Promise.all([
    import(`${CDN}/firebase-app.js`),
    import(`${CDN}/firebase-auth.js`),
    import(`${CDN}/firebase-firestore.js`),
  ]);
  const app = initializeApp(firebaseConfig);
  fb = { auth: A.getAuth(app), db: F.getFirestore(app), A, F };
}

// Resolves once with the logged-in user (or null) after Firebase has checked.
export const userReady = new Promise(resolve => {
  if (!fb) { setUser(null); return resolve(null); }
  fb.A.onAuthStateChanged(fb.auth, user => {
    setUser(user ? {
      uid: user.uid, name: user.displayName || user.email, email: user.email,
      admin: ADMIN_UIDS.includes(user.uid),
    } : null);
    resolve(user);
  });
});

// "Log out" in the profile menu. Listen on the menu itself: its contents are redrawn
// by setUser, and it stops clicks from reaching the rest of the page.
document.getElementById("profileMenu").addEventListener("click", async e => {
  if (!e.target.closest("#logoutBtn")) return;
  e.preventDefault();
  if (fb) await fb.A.signOut(fb.auth);
  location.href = "index.html";
});
