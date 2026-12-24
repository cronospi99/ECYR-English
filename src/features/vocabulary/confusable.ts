/**
 * Connectors and idioms so close in meaning that two of them could both be right: never offered in the
 * same question (audit list, linking words and idioms). Pure: the browser test imports it too.
 */
const LINKING = [
  'apart from|besides|as well as|except|except for|aside from|other than|bar|save for|excluding|with the exception of',
  "on top of that|what's more|besides|to make matters worse",
  'and then|then|next|after that|afterwards',
  'not to mention|let alone|not least|especially|including',
  'only|except that|but|yet|though|although',
  'even if|whether you like it or not|even though|no matter how|whatever',
  'still|even so|however|then again|that said|all the same|mind you|anyway',
  'on the contrary|instead of|as opposed to|if anything|rather|instead',
  'on the other hand|then again|alternatively|as an alternative',
  'like|much like|similar to|just as',
  'while|whilst|whereas|when|as',
  'because of|due to|owing to|on account of|in view of|thanks to|as a result of',
  'given that|seeing as|since|now that|if|assuming|provided that|as long as',
  'since|as|now that|when|once|as soon as|the moment',
  'in that|inasmuch as|insofar as',
  'if|only if|only when|particularly when|when|once|every time',
  'unless|until',
  'otherwise|failing that|or else|failing which',
  'eventually|ultimately|to conclude|in conclusion|to finish|in closing|in the end|finally|lastly|at last',
  'in brief|to sum up|in summary|overall|on the whole|all in all|in short|in a nutshell|basically|in general|by and large|for the most part',
  'on balance|overall|all things considered|in my opinion|in my view|to my mind|personally|if you ask me',
  'in general|generally speaking|as a rule|broadly speaking|to some extent|more or less',
  'in fact|actually|indeed|as a matter of fact|to tell you the truth|quite frankly|funnily enough',
  'i mean|what i mean is|you see|you know|well',
  'as revealed by|according to|as reported by|as stated in',
  'to illustrate|as an example|as you can see|as the figures show',
  'in view of|based on|on the basis of|with regard to|regarding|as regards|with reference to|further to',
  'luckily|luckily for us|to my surprise',
  'as it turned out|apparently',
  'exactly|fair enough|right|ok then',
  'first of all|to begin with|right|now|well|ok then',
  'both and|not only but also|not just but|either or|neither nor',
  'in case of|in case|in the event of',
];
const IDIOMS = [
  'over the moon|on cloud nine|on top of the world|in high spirits',
  'let the cat out of the bag|spill the beans|give the game away',
  'just in time|in the nick of time|at the eleventh hour',
  'in no time|in the blink of an eye',
  'cost a fortune|cost an arm and a leg',
  'rip-off|daylight robbery',
  'made of money|rolling in money|money to burn',
  'in hot water|in deep water',
  'in over your head|out of your depth',
  'back to the drawing board|back to square one',
  'drive you crazy|drive you up the wall|get on your nerves|rub you up the wrong way',
  'see red|hit the roof|lose your temper',
  'every cloud has a silver lining|a blessing in disguise',
  'have your hands full|snowed under|busy as a bee',
  'a piece of cake|plain sailing',
];

/** Comparable form: no case, "…" or end punctuation ("Both…and" → "both and"). */
export const bare = (w: string) => w.toLowerCase().replace(/[’‘]/g, "'").replace(/…|\.\.\./g, ' ').replace(/[,.;:!?]/g, '').replace(/\s+/g, ' ').trim();

export const GROUPS = [...LINKING, ...IDIOMS].map((g) => new Set(g.split('|')));

/** The two are the same expression or belong to one group. */
export function clash(a: string, b: string) {
  const x = bare(a);
  const y = bare(b);
  return x === y || GROUPS.some((g) => g.has(x) && g.has(y));
}

/** Up to `count` of the candidates, none clashing with the answer or with each other. */
export function distinct(answer: string, candidates: string[], count = 3) {
  const chosen = [answer];
  for (const c of candidates) {
    if (chosen.length > count) break;
    if (chosen.every((o) => !clash(o, c))) chosen.push(c);
  }
  return chosen.slice(1);
}
