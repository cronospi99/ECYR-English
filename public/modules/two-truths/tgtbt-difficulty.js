/* Too Good To Be True — difficulty banks (STUB: the content agent overwrites this file).

   Loaded with a plain <script src> before the game script. Optional: if the file is missing the game plays Easy.
   "easy" is the built-in bank (window.TGTBT_BANK); this file only adds the harder tiers.

   DATA SHAPE (same as one level of window.TGTBT_BANK):

     window.TGTBT_DIFF = {
       A1: {                       // A1 A2 B1 B2 C1 C2
         medium:  { real: [...], alike: [...], fake: [...] },
         hard:    { real: [...], alike: [...], fake: [...] },
         extreme: { real: [...], alike: [...], fake: [...] }
       }, ...
     };

   Entry formats (plain strings):
     real:  "word|español|synonym, synonym"   real English word; Spanish meaning; synonyms at the same level or
                                              lower (may be empty, but keep both pipes: "head|cabeza|")
     alike: "slip|real word it imitates"      impostor that looks like a real word, e.g. "choosed|chose"
     fake:  "blorp"                           invented word that sounds English (not in the dictionary)

   Rules: no pipes inside fields; a word that is real anywhere must never be a fake/alike; avoid repeating a word
   already in the easy bank. A level/tier may omit any of real/alike/fake (the game then falls back to the other tiers).
   Tolerated alternative: a flat array per tier mixing the three kinds; the game classifies each string by the number
   of "|" (2 = real, 1 = alike, 0 = fake).
   Board = 16 cards, real = 16 - impostors, impostors = 3..7 (rising), ~50-95% of them "alike".
   Mix: medium 60% medium + 40% easy; hard 70% hard + 30% medium; extreme 100% extreme (hard as fallback). */
window.TGTBT_DIFF = {
  A1: {
    medium: {
      real: ['bakery|panadería|', 'umbrella|paraguas|', 'neighbour|vecino|', 'ticket|boleto|', 'scarf|bufanda|', 'kitchen|cocina|', 'fridge|nevera|', 'pillow|almohada|'],
      alike: ['umbrela|umbrella', 'nayborh|neighbour', 'kitchin|kitchen'],
      fake: ['blenky', 'trumple', 'sniffet', 'dorvish']
    },
    hard: {
      real: ['ladder|escalera de mano|', 'wallet|cartera|purse', 'pavement|acera|sidewalk', 'drawer|cajón|', 'cushion|cojín|', 'shelf|estante|', 'towel|toalla|', 'bucket|cubeta|pail'],
      alike: ['walet|wallet', 'cushon|cushion', 'sheld|shelf'],
      fake: ['glarbet', 'quimple', 'frosnet', 'wibbock']
    },
    extreme: {
      real: ['doorknob|perilla|handle', 'doormat|felpudo|', 'teaspoon|cucharilla|', 'saucepan|cacerola|pot', 'duvet|edredón|quilt', 'plug|enchufe|', 'tap|grifo|faucet', 'bin|papelera|trash can'],
      alike: ['dorknob|doorknob', 'duvay|duvet', 'saucpan|saucepan'],
      fake: ['skrumble', 'vorpley', 'thundick', 'nibbrel']
    }
  }
};
