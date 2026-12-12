/*
 * kitchen-live.js: on the real site, loads your meal plan, shopping list, kitchen and
 * saved recipes from your account (users/{uid}/kitchen/main) and saves every change back.
 * Used on the Meal Planner and Recipes pages. Does nothing in the demo.
 *
 * Tells the page what happened with an event:
 *   "kitchen-ready"  your data is loaded: redraw
 *   "kitchen-guest"  nobody's logged in: show a log-in message
 */
import { fb, userReady } from "./firebase.js";

if (!DEMO) {
  const user = await userReady;
  if (!user || !fb) {
    dispatchEvent(new Event("kitchen-guest"));
  } else {
    const ref = fb.F.doc(fb.db, "users", user.uid, "kitchen", "main");
    try {
      const snap = await fb.F.getDoc(ref);
      if (snap.exists()) DB.load(snap.data());
    } catch (err) {
      toast(`Couldn't load your kitchen (${err.code || err.message}).`);
    }
    // Save straight away after every change, so leaving the page never loses anything
    DB.onChange = state => {
      const { plan, groceries, pantry, saved } = state;
      fb.F.setDoc(ref, { plan, groceries, pantry, saved, updatedAt: fb.F.serverTimestamp() })
        .catch(err => toast(`Couldn't save that (${err.code || err.message}).`));
    };
    dispatchEvent(new Event("kitchen-ready"));
  }
}
