# DuckDash: localbase_test

The `visuals_test` prototype, but the features actually work. There's no real
database: your changes are kept in the browser's **sessionStorage**, so they
last while the tab is open (across pages and refreshes) and are wiped when you
close the tab. Profile menu → "Start over" resets it any time.

## Open it

Double-click `index.html`, or serve the folder:

```bash
python -m http.server 5175 --directory web/localbase_test
```

## What works

- **Group Finder**: filter, search, sort, join / leave, cancel your own split,
  and post a new one (price per person is worked out for you). "Mine" shows your splits.
- **Meal Planner**: click an empty slot to add a recipe, click a meal to swap,
  X to remove. Missing ingredients go on the shopping list. Check off and clear
  groceries. "Use these soon" comes from your pantry's expiry dates.
- **Recipes**: matched to your pantry / recent buys / saved recipes. Save, filter,
  search, and "Add to my planner" (next free dinner).
- **Home**: the Group Finder screenshot shows the live splits.
- **Store Rankings**: same as the prototype (read-only data).

## Files

```
js/db.js       the session "database": seed data, DB.state / DB.update / DB.reset,
               shared helpers (money, dates) and setMeal()
js/common.js   nav, footer, profile menu, toast, icons
js/*.js        one script per page
```

Every page loads: Lucide icons → `db.js` → `common.js` → its own script.
All names, prices and ratings are made up.
