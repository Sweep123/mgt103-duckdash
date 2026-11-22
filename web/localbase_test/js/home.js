/* Home: the Group Finder "screenshot" in the hero shows the real splits from this session. */

const open = DB.state.splits
  .filter(s => spotsLeft(s) > 0 && s.pickupAt > Date.now())
  .sort((a, b) => a.pickupAt - b.pickupAt);

document.getElementById("shotCount").textContent = `${open.length} open`;
document.getElementById("shotRows").innerHTML = open.slice(0, 3).map(s => {
  const left = spotsLeft(s);
  return `<a class="shot-row" href="groups.html">
    <span class="food ${s.tint}">${icon(s.icon)}</span>
    <div><b>${escapeHTML(s.item.replace(/ family pack| bag/, ""))}</b><small>${shortStore(s.store)} · ${USERS[s.organizer].short} · ${ago(s.postedAt)}</small></div>
    <div class="p">${money(perPerson(s))}<small class="${left === 1 ? "hot" : "muted"}">${left === 1 ? "1 spot left" : `${left} spots`}</small></div>
  </a>`;
}).join("");

refreshIcons();
