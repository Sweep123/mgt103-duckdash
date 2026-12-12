/* auth.js: the login and sign-up forms (login.html, signup.html). */
import { fb, configured, userReady } from "./firebase.js";

// The demo never talks to Firebase, so leave it before logging in or signing up.
if (DEMO) location.replace(`${location.pathname}?demo=0`);

const form = document.getElementById("authForm");
const isSignup = form.dataset.mode === "signup";
const $ = id => document.getElementById(id);

// Where to go afterwards: ?next=groups.html, only ever a page on this site.
const nextParam = new URLSearchParams(location.search).get("next") || "";
const next = /^[a-z]+\.html(\?[\w=&]*)?$/.test(nextParam) ? nextParam : "index.html";
if (nextParam && !isSignup) {
  $("authReason").textContent = "Log in first to join or start a split.";
  $("toSignup").href = `signup.html?next=${encodeURIComponent(next)}`;
}

// Readable versions of Firebase's error codes
const MESSAGES = {
  "auth/email-already-in-use": "There's already an account with that email. Try logging in.",
  "auth/weak-password": "That password is too weak. Use at least 6 characters.",
  "auth/invalid-email": "That doesn't look like an email address.",
  "auth/missing-password": "Enter a password.",
  "auth/invalid-credential": "Wrong email or password.",
  "auth/wrong-password": "Wrong password.",
  "auth/user-not-found": "No account with that email. Want to sign up?",
  "auth/too-many-requests": "Too many tries. Wait a minute and try again.",
  "auth/network-request-failed": "Couldn't reach the server. Check your internet.",
  "auth/operation-not-allowed": "Email/password sign-in isn't turned on in Firebase yet (see README).",
};
function showError(msg) {
  $("authError").textContent = msg;
  $("authError").hidden = !msg;
}

if (!configured) {
  $("setupNote").textContent = "Firebase isn't set up yet. Paste your config into js/firebase-config.js (see README). Until then, try the demo.";
  $("setupNote").hidden = false;
  $("authSubmit").disabled = true;
}

// Already logged in? Skip the form. (Not while we're in the middle of submitting.)
let submitting = false;
userReady.then(user => { if (user && !submitting) location.replace(next); });

form.addEventListener("submit", async e => {
  e.preventDefault();
  if (!fb) return;
  const email = $("email").value.trim();
  const password = $("password").value;
  const name = isSignup ? $("name").value.trim() : "";

  if (isSignup && !name) return showError("Add your name so people know who they're splitting with.");
  if (!email) return showError("Enter your email.");
  if (!password) return showError("Enter a password.");

  showError("");
  submitting = true;
  $("authSubmit").disabled = true;
  const { A, F, auth, db } = fb;
  try {
    if (isSignup) {
      const { user } = await A.createUserWithEmailAndPassword(auth, email, password);
      await A.updateProfile(user, { displayName: name });
      await F.setDoc(F.doc(db, "users", user.uid), { name, email, createdAt: F.serverTimestamp() });
    } else {
      await A.signInWithEmailAndPassword(auth, email, password);
    }
    location.href = next;
  } catch (err) {
    showError(MESSAGES[err.code] || `Something went wrong (${err.code || err.message}).`);
    submitting = false;
    $("authSubmit").disabled = false;
  }
});
