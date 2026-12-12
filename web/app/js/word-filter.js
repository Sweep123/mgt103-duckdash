/*
 * word-filter.js: blocks inappropriate words in split names.
 *
 * To change what's blocked, edit BLOCKED_WORDS (lowercase, one word each).
 * Only whole words are blocked, so normal words that contain one are fine
 * ("class", "Scunthorpe", "cocktail" pass; "ass" and "cock" on their own don't).
 * The most important words are also checked by the database rules (firestore.rules),
 * so keep that short list in sync if you add a really bad word.
 */
const BLOCKED_WORDS = [
  // swearing
  "fuck", "fucker", "fucking", "fucked", "motherfucker", "shit", "shitty", "bullshit", "shithead",
  "bitch", "bitches", "ass", "asshole", "jackass", "dumbass", "bastard", "cunt", "twat", "wanker",
  "prick", "piss", "dick", "dickhead", "cock", "pussy",
  // sexual
  "porn", "porno", "dildo", "cum", "jizz", "whore", "slut", "rape", "rapist",
  // slurs and hate
  "nigger", "nigga", "faggot", "fag", "retard", "retarded", "tranny", "spic", "chink", "kike",
  "wetback", "dyke", "nazi",
];

// Common look-alike swaps people use to sneak words past a filter
const LOOKALIKES = { "@": "a", "4": "a", "3": "e", "1": "i", "!": "i", "0": "o", "5": "s", "$": "s" };

// Each word becomes a pattern that also matches stretched spellings:
// "fuck" → /^f+u+c+k+$/ (catches "fuuuck"), "ass" → /^a+s{2,}$/ (but not "as").
const BLOCKED_PATTERNS = BLOCKED_WORDS.map(word => new RegExp(
  "^" + word.replace(/(.)\1*/g, run => run[0] + (run.length > 1 ? `{${run.length},}` : "+")) + "$"
));

function isClean(text) {
  const swapped = String(text).toLowerCase().replace(/[@431!05$]/g, c => LOOKALIKES[c]); // sh1t → shit
  const joined = swapped.replace(/([a-z])[^a-z\s]+(?=[a-z])/g, "$1");                      // f.u.c.k → fuck
  // Check both versions, so "bad_word" (symbol used as a space) is caught too
  const words = `${joined} ${swapped}`.split(/[^a-z]+/).filter(Boolean);
  return !words.some(w => BLOCKED_PATTERNS.some(p => p.test(w)));
}
