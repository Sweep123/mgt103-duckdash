/* admin.js: admin.html, a table of every split with Delete buttons. Admins only. */
import { fb, userReady } from "./firebase.js";

const body = document.getElementById("adminBody");
const msg = text => { body.innerHTML = `<p class="admin-msg">${text}</p>`; };
const names = {}; // uid -> name

const user = await userReady;
if (DEMO) msg("The admin page isn't part of the demo.");
else if (!fb) msg("Firebase isn't set up yet (see README).");
else if (!user) location.href = "login.html?next=admin.html";
else if (!currentUser.admin) msg("This page is only for admins.");
else start();

function start() {
  const { F, db } = fb;
  F.onSnapshot(F.collection(db, "splits"), async snap => {
    const splits = snap.docs.map(d => {
      const x = d.data({ serverTimestamps: "estimate" });
      return { id: d.id, item: x.item, createdBy: x.createdBy, members: x.members || [],
        createdAt: x.createdAt?.toMillis?.() || 0, reportedCount: x.reportedCount || 0 };
    });
    // Reported first (most reports on top), then newest
    splits.sort((a, b) => b.reportedCount - a.reportedCount || b.createdAt - a.createdAt);
    await loadNames(splits.flatMap(s => [s.createdBy, ...s.members]));
    draw(splits);
  }, err => msg(`Couldn't load splits (${err.code || err.message}).`));
}

// Real users' names come from "users"; the sample splits use the made-up students in db.js
async function loadNames(ids) {
  const missing = [...new Set(ids)].filter(id => !names[id] && !USERS[id]);
  await Promise.all(missing.map(async id => {
    const snap = await fb.F.getDoc(fb.F.doc(fb.db, "users", id));
    names[id] = snap.exists() ? snap.data().name : "(deleted user)";
  }));
}
const nameOf = id => escapeHTML(USERS[id]?.name || names[id] || "?");

// Sample splits are "created by" one of the made-up students in db.js
const isSample = s => !!USERS[s.createdBy];
let sampleIds = [];

function draw(splits) {
  const flagged = splits.filter(s => s.reportedCount > 0).length;
  sampleIds = splits.filter(isSample).map(s => s.id);
  document.getElementById("adminSub").textContent =
    `${splits.length} splits · ${flagged ? `${flagged} reported, shown first` : "nothing reported"}.`;
  if (!splits.length) return msg("No splits yet.");
  const cleanup = sampleIds.length ? `<div class="admin-cleanup card">
    <span>${icon("info", "ic-sm")} ${sampleIds.length} of these are sample splits from made-up students.</span>
    <button class="btn sm danger" data-delete-samples>${icon("trash-2", "ic-sm")} Delete sample splits</button>
  </div>` : "";
  body.innerHTML = cleanup + `<div class="admin-table-wrap card"><table class="admin-table">
    <thead><tr><th>Item</th><th>Creator</th><th>Members</th><th>Created</th><th>Reports</th><th></th></tr></thead>
    <tbody>${splits.map(s => `
      <tr class="${s.reportedCount ? "flagged" : ""}">
        <td><b>${escapeHTML(s.item)}</b></td>
        <td>${nameOf(s.createdBy)}</td>
        <td>${s.members.map(nameOf).join(", ")} <small class="muted">(${s.members.length})</small></td>
        <td class="num">${s.createdAt ? `${shortDate(s.createdAt)}, ${clock(s.createdAt)}` : "—"}</td>
        <td class="num">${s.reportedCount ? `<span class="report-count">${icon("flag", "ic-sm")} ${s.reportedCount}</span>` : "0"}</td>
        <td><button class="btn sm danger-ghost" data-delete="${s.id}">${icon("trash-2", "ic-sm")} Delete</button></td>
      </tr>`).join("")}</tbody>
  </table></div>`;
  refreshIcons();
}

body.addEventListener("click", async e => {
  if (e.target.closest("[data-delete-samples]")) {
    if (!(await confirmBox(`Delete ${sampleIds.length} sample splits?`, "Only the made-up ones. Real people's splits stay. This can't be undone.", "Delete them"))) return;
    try {
      const batch = fb.F.writeBatch(fb.db);
      sampleIds.forEach(id => batch.delete(fb.F.doc(fb.db, "splits", id)));
      await batch.commit();
      toast("Sample splits deleted.");
    } catch (err) {
      toast(`Couldn't delete them (${err.code || err.message}).`);
    }
    return;
  }
  const b = e.target.closest("[data-delete]");
  if (!b) return;
  if (!(await confirmBox("Delete this split?", "This can't be undone.", "Delete"))) return;
  try {
    await fb.F.deleteDoc(fb.F.doc(fb.db, "splits", b.dataset.delete));
    toast("Split deleted.");
  } catch (err) {
    toast(`Couldn't delete it (${err.code || err.message}).`);
  }
});
