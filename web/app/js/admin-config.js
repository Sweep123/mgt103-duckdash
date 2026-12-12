// Firebase user IDs (UIDs) of the people who can delete any split and see admin.html.
// Find a UID in the Firebase console: Authentication → Users → "User UID" column.
// IMPORTANT: paste the same UIDs into isAdmin() in firestore.rules and publish the rules,
// otherwise the website will show admin buttons but the database will refuse them.
export const ADMIN_UIDS = ["8YJSoHxhxfW3nPnhJ6gOInfJ2cA3"];
