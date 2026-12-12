// Switches the Group Finder to real Firestore data once a logged-in user is known.
// (Kept separate so groups.js still works without Firebase, e.g. in the demo.)
import { fb, userReady } from "./firebase.js";

userReady.then(user => {
  if (user && fb) startLiveGroups(fb);
  else render();
});
