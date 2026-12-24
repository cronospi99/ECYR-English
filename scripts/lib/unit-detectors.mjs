/**
 * One detector per grammar point of the six level books (206), used by
 * scripts/classify-units.mjs. Each entry: [regex list, focus regex, flags].
 *  - regex list: what shows the structure in a text ({PP}, {ING}… are macros);
 *  - focus regex: recognises the old free-text `focus` of a library text;
 *  - flags: "r" = rare structure (two clear uses are enough), "c" = the first regex must match;
 * Evidence is quoted from the matches of the first regex (the core pattern) before the others.
 * The position in each unit's array is the index in units[n].grammar.
 */
const IRR_PP = 'been|become|begun|bitten|blown|broken|brought|built|burnt|bought|caught|chosen|come|cost|cut|done|drawn|dreamt|drunk|driven|eaten|fallen|fed|felt|fought|found|flown|forgotten|forgiven|frozen|got|gotten|given|gone|grown|hung|had|heard|hidden|hit|held|hurt|kept|known|laid|led|learnt|left|lent|let|lain|lit|lost|made|meant|met|paid|put|read|ridden|rung|risen|run|said|seen|sold|sent|set|shaken|shone|shot|shown|shut|sung|sunk|sat|slept|spoken|spent|spread|stood|stolen|stuck|swept|swum|taken|taught|torn|told|thought|thrown|understood|woken|worn|won|written|sought|bound|dealt|drawn|overcome|undertaken|withdrawn';
const IRR_PAST = 'was|were|went|came|saw|got|took|made|had|did|said|found|gave|told|felt|left|put|brought|began|kept|held|wrote|stood|heard|let|meant|met|ran|paid|sat|spoke|lay|led|grew|lost|fell|sent|built|understood|drew|broke|spent|rose|drove|bought|wore|chose|ate|drank|sang|swam|slept|woke|won|taught|caught|thought|knew|flew|forgot|threw|read|became|sold';
const NOT_ED = '(?!(?:red|bed|need|feed|speed|seed|weed|shed|indeed|hundred|sacred|naked|wicked|bred|fred|ted|ned|wed)\\b)';
export const MACROS = {
  PP: `(?:${NOT_ED}[a-z]{2,}ed|${IRR_PP})`,
  PAST: `(?:${NOT_ED}[a-z]{2,}ed|${IRR_PAST})`,
  ING: `(?!(?:thing|something|anything|nothing|everything|morning|evening|king|ring|spring|string|sing|bring|during|ceiling|building|wedding)\\b)[a-z]{2,}ing`,
  BE: `(?:am|is|are|was|were|be|been|being|'m|'re|'s)`,
  PRES_BE: `(?:am|is|are|'m|'re|'s|isn't|aren't)`,
  HAVE: `(?:have|has|'ve|haven't|hasn't)`,
  SUBJ: `(?:I|you|he|she|it|we|they)`,
  W: `[a-z'-]+`,
  ADV: `(?:(?:also|just|already|never|ever|always|still|recently|finally|really|actually|simply|now|even|long|since|not|only|quite|all|probably|certainly|often|[a-z]{3,}ly) )?`,
  BASE: `(?:be|have|do|go|get|make|take|see|come|know|give|find|think|tell|become|leave|feel|put|bring|begin|keep|hold|write|stand|hear|let|mean|set|meet|run|pay|sit|speak|lie|lead|read|grow|lose|fall|send|build|draw|break|spend|cut|rise|drive|buy|wear|choose|play|work|study|live|like|love|want|need|help|try|ask|use|look|call|start|visit|eat|drink|sleep|watch|walk|talk|open|close|cook|clean|learn|teach|travel|stay|arrive|finish|wait|move|turn|show|change|follow|add|stop|win|sing|swim|dance|listen|wake|catch|sell|fly|answer|remember|forget|enjoy|plan|decide|check|book|phone|join|carry|wash)`,
  CMP: `(?:better|worse|bigger|smaller|older|younger|cheaper|easier|harder|faster|slower|taller|shorter|longer|nicer|larger|hotter|colder|newer|warmer|quieter|busier|happier|safer|closer|higher|lower|heavier|lighter|later|earlier|simpler|stronger|fresher|healthier|noisier|friendlier|cleaner|richer|poorer|smarter|brighter|darker|deeper|wider|fewer)`,
};

/**
 * `skip`: sentences where the point must not be counted. `reject`: matches to drop, tested with their capitals.
 * Flags "t": every regex must match (past, present and future) and each one is quoted;
 * "c": without a match of the first (core) regex there is no point; "d": it takes two core uses,
 * or one next to a use of the other pattern in the same sentence.
 */
const D = (list, focus, flags = '', skip = null, reject = null) => ({ list, focus, flags, skip, reject });
// "I'm going to Oaxaca" is a journey, not a plan.
const TO_A_PLACE = /going to (?:[A-Z]|school\b|work\b|bed\b)/;

export const DETECTORS = {
  // ---------------------------------------------------------------- A1 --
  'A1-1': [
    D([`\\b(?:I am|I'm|you are|you're|he is|he's|she is|she's|we are|we're|they are|they're|my name is|(?:my|your|his|her|our|their) {W} (?:is|are)|{SUBJ} (?:am|is|are))\\b(?! {ING}\\b)`, `\\b(?:my|your|his|her|our|their) {W}`], /verb to be|possessive|introduc|personal info/i),
    D([`(?:^|[.!?"] )(?:where|what|who|how old) (?:is|are|'s|am)\\b[^.!?]{0,60}\\?`, `(?:^|[.!?"] )(?:is|are|am) (?:you|he|she|it|they|this|that|your|there)\\b[^.!?]{0,60}\\?`, `\\b(?:what's|where's|who's)\\b[^.!?]{0,50}\\?`], /where are you from|question forms|^questions/i),
  ],
  'A1-2': [
    D([`\\b(?:what|where|when|who|why|how|which)(?: {W}){0,3}? (?:do|does) (?!not\\b){W}[^.!?]*\\?`, `(?:^|[.!?,"] )(?:do|does) (?:you|he|she|it|we|they|your)\\b[^.!?]*\\?`], /questions with do|present simple.*question/i),
    D([`\\b(?:every (?:day|morning|evening|night|week|weekend|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|in the (?:morning|afternoon|evening)|at (?:night|noon|midnight|the weekend)|on (?:weekdays|weekends)|once a (?:day|week)|twice a week|before (?:breakfast|work|class|bed)|after (?:breakfast|lunch|dinner|school|work|class)|early|late)\\b`], /time expressions|routine|daily|household|days and times|present simple$|present simple;/i),
    D([`\\bat (?:\\d|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|half|quarter|noon|midnight|night)\\b`, `\\bon (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|weekdays|weekends)s?\\b`, `\\bin (?:january|february|march|april|may|june|july|august|september|october|november|december|the morning|the afternoon|the evening|spring|summer|autumn|winter)\\b`, `\\bon (?:the )?\\d{1,2}(?:st|nd|rd|th)\\b`], /^times|times;|days|dates/i),
  ],
  'A1-3': [
    D([`\\b(?:this|these|those)\\b`, `\\bthat (?:one|is|'s|{W}(?= (?:is|are)))\\b`, `\\bthat's\\b`], /demonstratives|this \/ these|this \/ it|sizes/i),
    D([`\\b(?:{CMP}|more {W}|less {W}) than\\b`, `\\b{CMP}\\b`], /comparative/i),
    D([`\\b(?:a|an) {W}`, `\\bthe {W}`], /articles/i),
  ],
  'A1-4': [
    D([`\\b(?:can|could|do|does|are|is|what|where) [^.!?]{0,40}\\b(?:me|him|her|us|them|it)\\b[^.!?]*\\?`, `\\b(?:give|help|call|tell|show|send|ask|see|meet|phone|bring|take|buy|visit|love|like) (?:me|him|her|us|them)\\b`, `\\b(?:for|with|to) (?:me|him|her|us|them)\\b`], /object pronoun/i),
    D([`\\bwould you like\\b[^.!?]*\\?`, `\\bwould (?:you|he|she|they)\\b[^.!?]*\\?`, `\\b(?:I'd|I would|we'd) like\\b`, `\\bcan I have\\b`], /would like|polite requests|offers|I want/i),
  ],
  'A1-5': [
    D([`\\b(?:am|is|are|'m|'re|'s|isn't|aren't) (?:not )?(?:{ADV})?(?!going to\\b){ING}\\b`, `\\b(?:am|is|are) (?:you|he|she|they|we|the {W}) {ING}\\b`], /present continuous|wearing/i),
    D([`\\b(?:a lot of|lots of|nearly all|all (?:the|of|my|our)|many|not many|a few|few|no one|nobody|some of|most (?:of|people))\\b`], /quantifier|quantities/i),
  ],
  'A1-6': [
    D([`\\b(?:always|usually|(?<!how )often|sometimes|hardly ever|never|normally|rarely)\\b`], /adverbs of frequency|frequency/i),
    D([`\\bhow (?:often|long|well|good|much|many|far|old)\\b[^.!?]*\\?`, `\\b(?:yes|no), (?:{SUBJ}) (?:do|does|am|is|are|can|don't|doesn't|can't|isn't|aren't)\\b`, `\\b(?:once|twice|three times) (?:a|every) (?:day|week|month|year)\\b`], /questions with how|short answers/i),
    D([`\\b(?:can|can't|cannot) (?:not )?(?!I\\b){W}`], /\bcan\b|can't|ability/i),
  ],
  'A1-7': [
    D([`\\b(?!(?:was|were)\\b){PAST}\\b(?<!\\b(?:is|are|'s|be|been|being|have|has|'ve) (?:${'\\w+ '})?\\w+)`, `\\bdid(?:n't| not)? (?:you |he |she |they |we |I )?{W}`], /past simple(?!.*\bbe\b)|regular verbs|simple past/i),
    D([`\\b(?:was|were|wasn't|weren't)\\b(?! {ING}\\b| {PP}\\b)`], /past simple of be|was \/ were/i),
  ],
  'A1-8': [
    D([`\\bthere(?:'s| is| are| isn't| aren't)\\b`, `\\b(?:is|are|'s|am|'m) (?:{ADV})(?:next to|opposite|behind|in front of|between|near|under|on the (?:left|right|corner)|across from|above)\\b`], /there is|there are|prepositions of place|directions|there isn't|rooms/i),
    D([`\\bhow (?:much|many)\\b`, `\\b(?:some|any|a lot of|much|many|a few|a little) {W}`], /how much|some \/ any|countable|quantities|some \/ any/i),
  ],
  'A1-9': [
    D([`\\b(?:what does (?:he|she|your {W}) look like|what do they look like|what colou?r|how tall|how old|what is (?:he|she) like|who(?:'s| is) (?:the|that|she|he))\\b[^.!?]*\\?`, `\\b(?:tall|short|long|blond|curly|straight|dark|brown|black|red|grey) (?:hair|eyes|beard)\\b`, `\\b(?:he|she)(?:'s| is| has| has got) (?:a )?(?:tall|short|slim|young|beard|glasses|moustache|long|curly)`], /describing people|have \/ has|wearing|clothes/i, 'r'),
    D([`\\b(?:the )?(?:man|woman|boy|girl|one|guy|lady|person|people|children|kids) (?:{ING}|in the|with the)\\b`, `\\b(?:is|are) the (?:man|woman|boy|girl) {ING}`], /participle|wearing/i, 'r'),
  ],
  'A1-10': [
    D([`\\b{HAVE} [^.!?]{0,40}\\b(?:already|yet)\\b`, `\\b{HAVE} (?:already )?{PP}\\b`, `\\b(?:already|yet)\\b`], /already|present perfect/i, 'r'),
    D([`\\b{HAVE} (?:not )?(?:ever |never |just )?{PP}\\b`, `\\b(?:yesterday|last (?:week|night|month|year)|ago)\\b`], /present perfect vs/i, 'r'),
  ],
  'A1-11': [
    D([`\\b(?:really|very|pretty|quite|too|so|extremely) (?:{W})\\b`, `\\b(?:but|because|and|although|so) (?:it|he|she|they|I|we|the)\\b`], /adverbs before|conjunction/i),
    D([`\\byou (?:can|should|shouldn't|can't)\\b`, `\\b(?:should|shouldn't) {W}`], /should|recommend|health/i),
  ],
  'A1-12': [
    D([`\\b(?:it's|it is) (?:a good idea|important|useful|helpful|better|sensible) (?:not )?to\\b`, `\\b(?:important|useful|good|best|sensible) (?:idea )?(?:not )?to {W}`, `\\b(?:don't forget to|remember to|try to|make sure (?:you|to))\\b`], /recommendation|health|advice/i, 'r'),
    D([`\\b(?:can|could|should|shall) (?:I|we|you)\\b[^.!?]*\\?`, `\\byou (?:could|should)\\b`, `\\b(?:why don't we|why don't you|let's|how about)\\b`], /suggestion|let's|requests|can I/i),
  ],
  'A1-13': [
    D([`\\b(?:so|neither|nor) (?:do|does|am|is|are|can|did) (?:I|he|she|we|they)\\b`, `\\b(?:me too|me neither|(?:I|we|he|she) (?:do|am|don't|can't) (?:too|either))\\b`, `\\b(?:too|either)[.!]`], /agree|so, too/i, 'r'),
    D([`\\bwould you (?:like|mind|pass|help|open|bring|give)\\b[^.!?]*\\?`, `\\b(?:I would like|I'd like|would like)\\b`], /would|polite requests|requests/i, 'r'),
    D([`\\b(?:like|likes|love|loves|hate|hates|enjoy|enjoys|don't like|doesn't like) (?:not )?{ING}\\b`], /like .*-ing|love \+ -ing|like \/ love|like \/ don't|free time/i),
  ],
  'A1-14': [
    D([`\\bthe (?:{W}est|best|worst|most {W}|least {W}|farthest|furthest)\\b(?<!\\b(?:rest|test|west|forest|interest|guest|nest|chest|request|the east))`, `\\b(?:{CMP}|more {W}) than\\b`], /superlative/i),
    D([`\\bhow (?:big|far|high|long|tall|deep|wide|heavy|cold|hot|old|fast)\\b[^.!?]*\\?`, `\\b\\d[\\d,.]* (?:metres|meters|kilometres|kilometers|km|degrees|kilos|years) (?:high|long|tall|deep|wide|old)?`], /measure|how far/i, 'r'),
  ],
  'A1-15': [
    D([`\\b(?:am|is|are|'m|'re|'s|isn't|aren't) (?:not )?going to (?!the\\b|a\\b|my\\b){W}`, `\\b(?:am|is|are|'m|'re|'s) {ING}\\b[^.!?]{0,40}\\b(?:tomorrow|tonight|next (?:week|month|year|monday|friday|saturday|sunday)|this (?:weekend|evening|afternoon)|on (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\\b`], /going to|plans/i, '', null, TO_A_PLACE),
    D([`\\b(?:tell|say|ask) (?:me|him|her|us|them|to|that|hello)\\b`, `\\b(?:can|could|would) you (?:please )?(?:tell|ask|say|give)\\b[^.!?]*\\?`, `\\bplease (?:tell|ask|call)\\b`], /message/i, 'r'),
  ],
  'A1-16': [
    D([`\\b{HAVE} (?:{ADV}){PP}\\b`, `\\b(?:used to|now|these days|in \\d{4}|ago|last year|before|but now)\\b`], /comparing tenses|past simple.*present perfect|past simple; present perfect/i),
    D([`\\b(?:want|wants|plan|plans|hope|hopes|need|needs|would like|'d like|decided|going|hoping|planning) to {W}`], /plans|want/i),
  ],
  // ---------------------------------------------------------------- A2 --
  'A2-1': [
    D([`\\b(?!(?:was|were|called|named|made|based)\\b){PAST}\\b(?<!\\b(?:is|are|'s|be|been|being|have|has|'ve|had) (?:${'\\w+ '})?\\w+)`, `\\b(?:was|were|wasn't|weren't)\\b(?! {ING}\\b)`, `\\bdid(?:n't| not)?\\b`], /past simple|simple past(?!.*(continuous|perfect))/i),
    D([`\\b(?:used to|use to) {W}`], /used to/i, 'r'),
  ],
  'A2-2': [
    D([`\\b(?:some|any|much|many|a few|a little|a lot of|lots of|enough|how much|how many|a (?:bottle|cup|glass|kilo|packet|slice|piece|loaf|box|can|bag|carton) of)\\b(?!thing|one|body|where)`], /quantifier|quantities|countable|much, many/i),
    D([`\\b(?:do you know|can you tell me|could you tell me|I wonder|I'd like to know|do you remember|have you any idea) (?:{W} )?(?:what|where|when|who|how|why|if|whether)\\b`], /indirect question/i, 'r'),
    D([`\\b(?:something|anything|nothing|everything|someone|anyone|no one|everyone|somebody|anybody|nobody|everybody|somewhere|anywhere|nowhere|everywhere)\\b`], /indefinite/i),
  ],
  'A2-3': [
    D([`\\b(?:too {W}|not {W} enough|{W} enough to|enough {W}|(?:{CMP}|more {W}|less {W}|fewer {W}) than|(?:the )?(?:best|worst|most {W}))\\b`], /evaluation|too|enough|comparative|superlative|comparing/i),
    D([`\\b(?:I|he|she|we|they)(?: really)? wish(?:es)?\\b`, `\\bwish(?:es)? (?:I|he|she|we|they|it|there|my)\\b`, `\\bif only\\b`], /wish/i, 'r'),
    D([`\\b(?:not )?(?:as|so) {W} as\\b(?! (?:soon|long|well as))`, `\\bthe same {W} as\\b`, `\\bsimilar to\\b`], /as \.\.\. as|as … as/i, 'r'),
  ],
  'A2-4': [
    D([`\\b{HAVE} (?:{ADV}){PP}\\b`, `\\b(?:ever|never|yesterday|ago|last (?:week|month|year|night|summer))\\b`], /present perfect(?!.*continuous)/i),
    D([`(?:(?<!\\b(?:the|a|an|my|your|his|her|our|their) )(?<!'s )\\bfirst\\b|\\b(?:then|after that|finally|later|in the end|at first)\\b|\\bnext\\b(?! (?:week|month|year|time|morning|evening|night|weekend|summer|winter|spring|autumn|monday|tuesday|wednesday|thursday|friday|saturday|sunday|to|door)\\b)),?`], /sequence|sequencing/i),
  ],
  'A2-5': [
    D([`\\b(?:going to (?!the\\b|a\\b){W}|will (?:not )?{W}|'ll {W}|won't {W})`], /going to|will\b|future(?!.*(perfect|continuous))/i, '', null, TO_A_PLACE),
    D([`\\b(?:must|mustn't|have to|has to|need to|needs to|should|shouldn't|ought to|don't have to|doesn't have to|had better) {W}`], /must|should|need|obligation/i),
  ],
  'A2-6': [
    D([`\\b(?:turn|switch|put|try) (?:it |them |the {W} )?(?:on|off|up|down|out|away|back)\\b`, `\\b(?:pick (?:it|them|the {W}) up|pick up|take off|take (?:it|them) (?:out|off)|take out|throw (?:it |them )?(?:away|out)|hand (?:it |them )?in|fill (?:it |them )?(?:in|out)|clean (?:it |them )?up|look (?:it |them )?up|give (?:it |them )?back|bring (?:it |them )?back|hang (?:it |them )?up|wake (?:me |him |her )?up|write (?:it |them )?down|call (?:me |them |him |her )?back|set (?:it )?up|tidy (?:it |them )?up|look after)\\b`, `\\b(?:I'll|we'll) {W}`, `\\b(?:sure|no problem|of course)[,!.]`], /two-part|will for decisions|let's|phrasal/i),
    D([`\\b(?:can|could) you\\b[^.!?]*\\?`, `\\bwould you (?!like\\b)[^.!?]*\\?`, `\\bwould you mind\\b`, `\\b(?:could|can|may) I\\b(?! (?:help|do for you)\\b)[^.!?]*\\?`], /polite request|would you mind|requests|would like/i),
    D([`\\b(?:myself|yourself|himself|herself|itself|ourselves|yourselves|themselves|each other|one another)\\b`], /reflexive/i, 'r'),
  ],
  'A2-7': [
    D([`\\b(?:used|use it|good|great|useful|need it|perfect) (?:for {ING}|to {BASE})\\b`, `\\bto (?:{BASE}) (?:the|your|a|an) `, `\\bfor {ING}\\b`, `\\byou can use (?:it|this|them) (?:to|for)\\b`], /infinitive|gerund|uses|purpose/i),
    D([`(?:^|[.!?:] |"|, )(?:(?:first|then|next|finally|also|now|after that),? )?(?:always |never |just |please )?(?:don't )?(?:{BASE}|choose|make sure|remember|bring|avoid|keep|put|mix|press|cut|add)(?= (?:the|a|an|your|it|them|some|in|on|to|at|up|down|out|off|with|for)\\b)`, `\\b(?:it's (?:a good idea|best|important) to|try {ING}|you should)\\b`], /imperative|suggestion|instruction/i),
    D([`\\b(?:go|walk|run|drive|cycle|ride|turn|fly|swim|climb|move|jump|come|carry on|continue|head) (?:{W} )?(?:up|down|into|out of|onto|off|across|through|past|towards|along|over|around)\\b`, `\\b(?:along|across|through|towards|past) the\\b`], /movement|directions/i, 'r'),
  ],
  'A2-8': [
    D([`\\b(?:the (?:day|time|year|month|moment|week|night|summer|season|hour)|a (?:day|time)) (?:when|that)\\b`, `\\b(?:is|was) when\\b`, `\\b(?:new year|birthday|holiday|festival)[^.!?]{0,30}\\bwhen\\b`], /relative clauses of time/i, 'r'),
    D([`(?<!\\b(?:moment|time|day|year|night|summer|week|month|afternoon|morning|evening) )\\b(?:when|after|before|while|as soon as|until) (?:I|you|he|she|it|we|they|the|my|your|a)\\b`], /adverbial clauses|time clauses|sequence|when|after/i),
  ],
  'A2-9': [
    D([`\\b(?:was|were|had|used to|didn't|years ago|in the past)\\b`, `\\b(?:now|nowadays|these days|today)\\b`, `(?:\\b(?:will|won't|going to (?!the\\b|a\\b)|in the future|years from now)\\b|'ll\\b)`], /time contrast/i, 'rt'),
    D([`\\bif [^.!?,]{2,60},? (?:{SUBJ}|the {W}) (?:will|'ll|won't|can|may|might)\\b`, `\\b(?:will|'ll|won't|can)\\b[^.!?]{0,50}\\bif\\b`], /first conditional/i, 'r'),
    D([`\\bif (?:you|it|we|they|I|he|she|the {W}) (?!{PAST}\\b){W}[^.!?,]{0,40}, (?!(?:I|you|he|she|it|we|they) (?:will|'ll|would|'d))`, `\\b(?:if|when) you (?:heat|press|mix|add|drink|eat|touch|leave|put)\\b`], /zero conditional/i, 'r'),
  ],
  'A2-10': [
    D([`\\b(?:enjoy|enjoys|like|likes|love|loves|hate|hates|don't mind|prefer|can't stand|interested in|good at|fond of) (?:not )?{ING}\\b`, `\\b(?:so|neither) (?:do|am) I\\b`], /gerund|like \/ love|enjoy/i),
    D([`\\bbecause\\b(?! of)`], /because/i),
  ],
  'A2-11': [
    D([`\\b(?:was|were) (?:{ADV}){PP} (?:{W} ){0,2}by\\b`, `\\b(?:was|were) (?:{ADV}){PP}\\b`], /passive.*(by|simple past)|passive \(present and past/i, 'r'),
    D([`\\b(?:is|are|isn't|aren't) (?:{ADV})(?!(?:included|convinced|hurt|interested|tired|excited|worried|bored|surprised|married|closed|open|pleased|scared|supposed|used|called)\\b){PP}\\b(?! (?:to see|about))`], /simple present|present and past simple|passive$|passive;/i),
  ],
  'A2-12': [
    D([`\\b(?:was|were|wasn't|weren't) (?:{ADV}){ING}\\b`, `\\b(?:while|when) (?:I|you|he|she|it|we|they) (?:was|were)\\b`], /past continuous/i),
    D([`\\b(?:{HAVE}) (?:{ADV})been (?:{ADV}){ING}\\b`], /perfect continuous/i, 'r'),
  ],
  'A2-13': [
    D([`\\b(?:bor|interest|excit|tir|amaz|surpris|annoy|relax|frighten|confus|disappoint|embarrass|exhaust|terrify|shock|fascinat|worr|pleas|thrill|depress|amus)(?:ed|ing)\\b`], /participle|-ed \/ -ing|adjectives/i),
    D([`\\b(?:a|an|the|my|one|some|two) (?:{W} )?(?:{W}) (?:who|which|that) {W}`, `\\b(?:people|someone|person|thing|something|anyone) (?:who|which|that)\\b`], /relative pronoun|who, which/i),
  ],
  'A2-14': [
    D([`\\b(?:might|may|could be|must be|can't be|probably|maybe|perhaps|definitely|certainly|possibly|I'm sure|sure that)\\b(?! I\\b)`], /certainty|might|probab/i),
    D([`\\b(?:mustn't|must not|can't|cannot|don't have to|doesn't have to|have to|has to|allowed to|you may|must|is not permitted|are not permitted)\\b`], /obligation|permission|rules|must\b/i),
  ],
  'A2-15': [
    D([`\\bif [^.!?,]{0,60}\\b(?:were|had|could|{W}ed|went|got|found|won|knew|did)\\b[^.!?]{0,60}\\b(?:would|'d|wouldn't|might|could)\\b`, `\\b(?:would|'d|wouldn't)\\b[^.!?]{0,60}\\bif (?:I|you|he|she|we|they|it|there) (?:were|had|could|{W}ed|went|got|won|knew|did)\\b`, `\\bwhat would you\\b`], /second conditional|unreal conditional/i, 'r'),
    D([`\\b(?:should|shouldn't|would|wouldn't) (?:not )?(?:have|'ve) (?:{ADV}){PP}\\b`], /should have|would have/i, 'r'),
  ],
  'A2-16': [
    D([`\\b(?:said|says) (?:that |(?:he|she|they|it|we|I|the)\\b)`, `\\btold (?:me|him|her|us|them|the {W}) that\\b`, `\\btold (?:me|him|her|us|them) (?:he|she|they|it|the|I|we)\\b`], /reported speech/i, 'r'),
    D([`\\b(?:asked|told|ordered|begged|reminded|warned) (?:me|him|her|us|them|everyone|the {W}|[A-Z]{W}) (?:not )?to {W}`], /requests and commands/i, 'r'),
  ],
  // ---------------------------------------------------------------- B1 --
  'B1-1': [
    D([`\\b(?:the|a|an|this|that|these|those|some|one|any|people|someone|anyone|everyone|a few|two|three) (?!(?:{W} )?(?:fact|idea|news|claim|feeling|thought|problem|truth|point|reason)\\b)(?:{W} )?{W}(?: (?<!\\b(?:of|about|on|at|for|from|by|to) )who| whom| which| that) (?!is why){W}`, `\\b(?:the|a|an) {W}(?: {W})? (?:I|you|he|she|we|they) (?:{PAST}|{BASE}|have|'ve)\\b`], /relative (pronoun|clause)/i),
    D([`\\bit(?:'s| is| was) (?:{W} ){0,2}(?:when|that)\\b`, `\\bwhen (?:I|you|he|she|it|we|they)\\b`], /it-clause|when/i),
  ],
  'B1-2': [
    D([`(?:^|[.!?] )(?!(?:According|During|Nothing|Something|Everything|Morning|Evening|Looking|Following)\\b){ING}(?: {W}){0,8}? (?:is|are|was|can|takes|makes|helps|means|has)\\b`, `\\b(?:enjoy|avoid|suggest|recommend|miss|finish|consider|mind|without|before|after|by|of|about|instead of) {ING}\\b`], /gerund(?! vs)/i),
    D([`\\b(?:(?:{CMP}|more {W}|less|fewer {W}) than|(?:as|so) (?:much|many|{W}) as|the most {W}|not as {W})\\b`], /comparative|superlative|comparing|comparison/i),
    D([`\\b(?:both|either|neither|all of|none of|neither of|either of|both of)\\b`], /both|either/i, 'r'),
  ],
  'B1-3': [
    D([`\\b(?:could|can|would) you\\b[^.!?]*\\?`, `\\bwould you mind (?:{ING}|if)\\b`, `\\bdo you mind\\b`, `\\bif you could\\b`], /request/i, 'r'),
    D([`\\b(?:could you tell me|do you know|I wonder|I was wondering|can you tell me|would you mind telling)\\b[^.!?]{0,20}\\b(?:if|whether|what|where|when|how|why)\\b`, `\\bask (?:him|her|them) (?:if|to|whether)\\b`], /indirect/i, 'r'),
    D([`\\b(?:asked|wanted to know|wondered) (?:me |him |her |us |them )?(?:if|whether|what|where|when|how|why|who)\\b`], /reported (question|speech)/i, 'r'),
  ],
  'B1-4': [
    D([`\\b(?:was|were|wasn't|weren't) (?:{ADV}){ING}\\b`], /past continuous|narrative/i),
    D([`\\b(?:had|hadn't|'d) (?:{ADV})(?!(?:better|to|rather)\\b){PP}\\b`], /past perfect|narrative/i),
  ],
  'B1-5': [
    D([`\\b(?:the|a|an) (?:{W} ){0,2}(?:who|which|that|where|whose) {W}`], /relative/i),
    D([`\\b(?:supposed to|expected to|it's the custom|custom to|(?:not )?acceptable to|you're not meant to|it is usual to|it's polite|it's rude|it's normal to)\\b`], /custom|expectation|requirements|formal/i, 'r'),
    D([`\\b(?:(?:am|is|are|was|were|be|been|'m|'re|'s) used to|(?:get|got|getting|gets) used to)\\b`], /used to/i, 'r'),
  ],
  'B1-6': [
    D([`\\b(?:broken|cracked|torn|stained|damaged|scratched|leaking|dented|chipped|stuck|jammed|burnt|faulty|missing|frozen)\\b`, `\\b(?:there's|it has|it's got) (?:a )?(?:crack|hole|stain|scratch|dent|leak|problem|fault)\\b`], /problem|complaint|damage/i, 'r'),
    D([`\\b(?:need|needs|needed) (?:{ING}|to be {PP})\\b`, `\\b(?:keep|keeps|kept) (?:on )?{ING}\\b`], /need .*ing|keep/i, 'r'),
  ],
  'B1-7': [
    D([`\\b(?:is|are|has|have|'s|'ve) (?:{ADV})(?:being|been) (?:{ADV}){PP}\\b`, `\\b(?:because of|due to|as a result of|thanks to|caused by)\\b`], /passive|cause|consequence/i),
    D([`\\b(?:one (?:way|thing) to {W}|the (?:best|first|only) (?:way|thing|step) (?:\\w+ )?to {W}|to {BASE}[^.!?]{0,30}, (?:we|you)|in order to)\\b`], /infinitive (clause|of purpose)|purpose/i),
  ],
  'B1-8': [
    D([`\\b(?:would rather|'d rather|would prefer|'d prefer|prefer(?:s)? (?:not )?to|rather than)\\b`], /rather|prefer/i, 'r'),
    D([`\\bby {ING}\\b`], /by \+ -?ing|how to/i, 'r'),
  ],
  'B1-9': [
    D([`\\b(?:get|got|have|had|has|getting|having|gets) (?:my|your|his|her|their|our|the|a|an|it|them) (?:{W} ){0,2}(?!(?:and|the)\\b){PP}\\b`], /get \/ have|have \/ get|something done|causative/i, 'r'),
    D([`\\b(?:why don't (?:you|we)|how about {ING}|what about {ING}|you (?:could|might|should)|have you (?:thought about|considered|tried)|maybe you (?:could|should)|let's|it might be a good idea|I suggest)\\b`], /suggestion|advice/i),
  ],
  'B1-10': [
    D([`\\b(?:will|'ll|won't) (?:{ADV})be {ING}\\b`, `\\b(?:will|'ll|won't) (?:{ADV})have (?:{ADV}){PP}\\b`, `\\b(?:will|'ll|won't) (?!be {ING}\\b|have {PP}\\b){W}`], /future(?!.*passive)|predict|will\b/i),
    D([`\\b(?:during|since|for (?:\\d+|a|an|two|three|four|five|six|ten|many|several) (?:years?|months?|weeks?|days?|hours?|minutes?)|\\w+ (?:years|months|weeks) ago|from \\d+ to \\d+|in the \\d{4}s|in \\d{4})\\b`], /for and since|since/i, '', /\bwill\b|'ll\b|going to/i),
  ],
  'B1-11': [
    D([`\\b(?:before|after|once|the moment|as soon as|until|by the time) (?:I|you|he|she|it|we|they|the|my|your|a)\\b`], /time clauses|sequenc|as soon as/i),
    D([`\\b(?:should|shouldn't|wish I had) (?:not )?(?:have )?(?:{ADV}){PP}\\b`, `\\bif (?:{SUBJ}|the {W}) (?:had|hadn't) (?:{ADV}){PP}\\b`, `\\b(?:would|'d|might|could|wouldn't) (?:not )?(?:have|'ve) (?:{ADV}){PP}\\b`], /third conditional|regret|wish \+ past perfect/i, 'r'),
  ],
  'B1-12': [
    D([`\\b(?:in order to|so as to|to (?:save|get|help|make|avoid|find|learn|keep|raise|reduce|improve|buy|earn|meet|see|protect|collect|pay) )`, `\\bfor (?:{ING}|the purpose)\\b`], /purpose/i),
    D([`\\b(?:because(?: of)?|since (?:I|you|he|she|it|we|they|the)|due to|the reason (?:why |that |for )?|for this reason|that's why)\\b`], /reason|because|cause/i),
  ],
  'B1-13': [
    D([`\\b(?:must|might|may|could|can't|couldn't) (?:not )?have (?:{ADV}){PP}\\b`, `\\b(?:must|might|can't) (?:{ADV})be\\b`], /deduction|certainty/i, 'r'),
    D([`\\b(?:should|shouldn't|ought to|could|would) (?:not )?(?:have|'ve) (?:{ADV}){PP}\\b`], /should have|past modal/i, 'r'),
  ],
  'B1-14': [
    D([`\\b(?:is|are|isn't|aren't) (?:{ADV}){PP}\\b(?! (?:to (?:see|know|hear)|about|in\\b))`, `\\b(?:can|can't|cannot|could|will|won't|would|should|must|may|might|has to|have to) (?:{ADV})be (?:{ADV}){PP}\\b`], /passive|process/i),
    D([`, (?:which|who|where|whose) [^,.!?]+[,.]`, `\\b(?:the|a) {W}(?: {W})? (?:who|which|that|where) {W}`], /relative/i),
  ],
  'B1-15': [
    D([`\\b(?:should|shouldn't|must|ought to|could|can|might|has to|have to|needs to|need to) (?:not )?be (?:{ADV}){PP}\\b`], /passive modal|passive.*(advice|rules)|rules/i, 'r'),
    D([`, (?:isn't|aren't|wasn't|weren't|don't|doesn't|didn't|can't|couldn't|won't|wouldn't|shouldn't|haven't|hasn't|is|are|was|do|does|did|can|could|will|would|have|has) (?:you|he|she|it|we|they|there|I)\\?`, `, (?:right|no)\\?`], /tag question|opinion/i, 'r'),
  ],
  'B1-16': [
    D([`\\b{HAVE} (?:{ADV})(?!been {ING}){PP}\\b`, `\\b(?:since|so far|this (?:year|month)|in (?:the )?(?:first|last) year)\\b`], /present perfect(?!.*(continuous|for and since))|accomplish/i),
    D([`\\b(?:will|'ll) have (?:{ADV}){PP}\\b`, `\\b(?:would|'d) like to have (?:{ADV}){PP}\\b`, `\\b(?:hope to|by (?:the end of|next|then|\\d{4}))\\b`], /goal|future perfect|future plans/i, 'r'),
    D([`(?<!\\b(?:wish|if|so|so that) (?:{SUBJ} )?)\\b(?:can't|could|couldn't|(?:am|is|are|was|were|be|been) (?:not )?able to|unable to|manage(?:d|s)? to)\\b`], /ability|manage to/i),
  ],
  // ---------------------------------------------------------------- B2 --
  'B2-1': [
    D([`\\b(?:enjoy|enjoys|enjoyed|avoid|avoids|mind|finish|finished|keep|keeps|kept|consider|considered|suggest|suggested|miss|admit|admitted|imagine|practise|risk|give up|gave up|can't help|stand|dislike|deny|denied|postpone|end(?:ed)? up|spend (?:\\w+ )?(?:hours|time)) (?:not )?{ING}\\b`], /verbs? followed by|verb patterns|gerund(?! vs)/i),
    D([`(?<![.!?][\"']? |^)\\b(?:is|was|'s) (?:what|how|why|whether|where)\\b`, `(?<![.!?][\"']? |^)\\b(?:is|was|'s) that (?:{SUBJ}|there|the {W}|people|nobody|a {W}|my|our|their|your|his|her) (?:{W})`, `\\b(?:the (?:thing|problem|point|truth|reason|fact|idea|question|result|advantage|difficulty|danger)(?: {W})? (?:is|was)) that\\b`], /noun clause/i),
    D([`\\b(?:get on (?:well )?with|put up with|look(?:ed|ing)? (?:after|up to|forward to|down on)|run(?:ning)? out of|come up with|take after|fall out with|bring up|grow up|turn down|work(?:ed)? out|cut down on|catch up with|drop off|pick up|hang out|end up|split up|find out|give up|carry on|set up|sort out|put off|keep up with|let down|make up)\\b`], /phrasal/i),
    D([`\\b(?:the (?:downside|trick|drawback|upside|advantage|disadvantage|secret|key|best thing|worst thing|great thing|hard part|problem|beauty) (?:of|to|about|with) )`, `\\bone (?:advantage|disadvantage|problem|benefit) (?:of|is)\\b`], /pros and cons|advantages/i, 'r'),
  ],
  'B2-2': [
    D([`\\b(?:should|shouldn't|ought to) (?:not )?have (?:{ADV}){PP}\\b`, `\\b(?:had to|didn't have to|needn't have|didn't need to|was supposed to|were supposed to|had better)\\b`], /should have|obligation.*past|past modals of obligation|wishes and regrets|hindsight|advice and obligation|obligation/i, 'r'),
    D([`\\b(?:must|might|may|could|can't|couldn't) (?:not )?(?:have|'ve) (?:{ADV}){PP}\\b`], /deduction|speculation|certainty/i, 'r'),
  ],
  'B2-3': [
    D([`, (?:which|who|where|whose) [^,.!?]+[,.]`, `\\b(?:the|a|an) {W}(?: {W})? (?:who|which|that|where|whose) {W}`], /relative clause/i),
    D([`\\b(?:a|an|the|its|some) (?:(?:lovely|beautiful|huge|tiny|little|small|big|old|new|ancient|modern|charming|quiet|narrow|famous|grand|colourful|elegant|enormous|long|wide) ){1,2}(?:(?:old|new|red|white|blue|green|yellow|grey|black|brown|pink|golden|round|square|stone|wooden|glass|brick|iron|marble|Victorian|Italian|French|Spanish|Turkish|Japanese|Portuguese|medieval|colonial) ){1,2}{W}`], /order of (modifiers|adjectives)/i, 'r'),
    D([`\\b(?:although|even though|though|while(?! {ING}\\b)|whereas|however|despite|in spite of|on the other hand|nevertheless)\\b`, `(?<=^|[,;.!?] )yet\\b`], /contrast|concession|linkers/i),
    D([`\\b[a-z]+-(?:known|looking|made|lined|sized|friendly|minded|hearted|paced|old|fashioned|class|style|free|hour|minute|day|term|priced|famous|built|covered|filled|shaped|rise|century|quality|back|up|time|speed)\\b`], /compound adjective/i, 'r'),
  ],
  'B2-4': [
    D([`\\b(?:before|after|while|when|since|until|once|on) {ING}\\b`, `\\b(?:when|while|once|until) (?:at|in|on) \\b`, `\\bhaving {PP}\\b`], /reduced time|participle clause|time clauses|sequencing/i, 'r'),
    D([`\\b(?:because|since (?:I|you|he|she|it|we|they|the|my)|as (?:I|you|he|she|it|we|they) |provided(?: that)?|as long as|unless|in case|only if|otherwise|so long as|due to|owing to)\\b`], /reason and condition|unless|provided|conditions?\b|in case|cause/i),
  ],
  'B2-5': [
    D([`\\b(?:it's|it is|it was|it can be|it isn't) (?:{ADV})(?:(?:a|an) )?(?:{W} ){0,1}{W} (?:for {W} )?to {W}`], /it's \+|infinitive/i),
    D([`(?:^|[.!?] )(?!(?:According|During|Nothing|Something|Everything|Morning|Evening|Looking|Following)\\b){ING}(?: {W}){0,8}? (?:is|are|was|can|takes|makes|helps|means|has|doesn't|isn't|requires)\\b`], /gerunds as subject/i, 'r'),
    D([`(?<!\\b(?:is|are|was|were|be|been) )\\b(?:said|says|told (?:me|him|her|us|them|the {W})|asked (?:me|him|her|us|them)?|explained|replied|added|claimed|admitted|announced|insisted|promised) (?:that |(?:if|whether|what|how|why|he|she|they|it|I|we|the)\\b)`, `\\b(?:told|asked) (?:me|him|her|us|them|the {W}) (?:not )?to {W}`], /reported speech|reporting/i),
  ],
  'B2-6': [
    D([`\\b{HAVE} (?:{ADV})(?!been {ING}){PP}\\b`, `\\b(?:yesterday|last (?:week|month|year|night)|ago|in \\d{4})\\b`], /present perfect (vs|and) past|past simple.*present perfect|present perfect(?!.*continuous)/i),
    D([`\\b{HAVE} (?:{ADV})been (?:{ADV}){ING}\\b`, `\\b{HAVE} (?:{ADV}){PP}\\b`], /present perfect (continuous|and present perfect cont)/i, 'cd'),
    D([`\\bhad (?:{ADV})(?!(?:better|to|rather)\\b){PP}\\b`, `\\b(?:already|by the time|never before|just|ever since|previously|until then)\\b`], /past perfect(?!.*continuous)/i),
    D([`\\bhad (?:{ADV})been (?:{ADV}){ING}\\b`, `\\b(?:was|were) (?:{ADV}){ING}\\b`], /past perfect continuous|narrative/i),
  ],
  'B2-7': [
    D([`, (?:isn't|aren't|wasn't|weren't|don't|doesn't|didn't|can't|couldn't|won't|wouldn't|shouldn't|haven't|hasn't|is|are|was|do|does|did|can|could|will|would|have|has) (?:you|he|she|it|we|they|there|I)\\?`, `, (?:right)\\?`], /tag question/i, 'r'),
    D([`(?:^|[.!?"] )(?:isn't|aren't|don't|doesn't|didn't|wouldn't|shouldn't|haven't|hasn't|can't|couldn't|wasn't|weren't|won't) (?:it|you|that|they|we|there|he|she)\\b[^.!?]*\\?`], /negative question/i, 'r'),
    D([`\\b(?:is|are|'s) (?:{ADV})being (?:{ADV}){PP}\\b`, `\\b{HAVE} (?:{ADV})been (?:{ADV}){PP}\\b`, `\\b(?:will|'ll|won't) (?:{ADV})be (?:{ADV}){PP}\\b`], /passive(?!.*(past perfect|reporting))/i),
  ],
  'B2-8': [
    D([`(?<!\\b(?:had|have|has|get|got|getting|having) (?:{W} ){0,3})\\b(?:the|a|an|those|any) (?!(?:be|been|have|has)\\b){W}(?: (?!(?:be|been|being|have|has|had|in|on|by|at|to|from|with|for|of|is|are|was|were|a|an)\\b){W})? (?:{ING}|(?!{PP} (?:the|a|an)\\b){PP}) (?:in|on|by|at|to|from|with|for|the|a|an)\\b`, `\\b(?:people|those|anyone|students|participants|workers|children|adults|volunteers) (?:{ING}|{PP})\\b`], /reduced relative/i, 'r'),
    D([`, which (?:is|was|means|meant|makes|made|suggests|explains|surprised|sounds|shows|would|helps|in turn|seems)\\b`], /sentence.*which|which/i, 'r'),
  ],
  'B2-9': [
    D([`\\b(?:although|even though|whereas|while|whilst|however|apart from|except(?: for)?|despite|in spite of|unlike|on the other hand|on the whole|by contrast|with the exception of|but for|nevertheless)\\b`], /contrast|concession|exception/i),
    D([`(?<!\\b(?:get|got|getting|be|been|not|am|is|are|was|were|'m|'re|wasn't|weren't|isn't|aren't) )\\b(?:used to (?!it\\b)|(?<!I |you |we |they )would (?:{ADV})(?:always|often|usually|sit|spend|go|play|come|tell|make|get|walk|take|read|bring|sing|stay|wait|cook)\\b)`, `\\b(?:she|he|we|they)'d (?:always|often|usually)\\b`], /used to|past habit/i, 'r'),
  ],
  'B2-10': [
    D([`\\b(?:what (?:I|we|you|they) (?:{ADV})(?:{W}ed|need|want|mean|find|found|got|don't|like)\\b|the (?:fact|thing) (?:that|is that)|the way (?:that )?(?:you|they|he|she|the)\\b)`, `\\b(?:someone|people|the {W}) (?:who|that) {W}`], /noun clause|relative clause/i),
    D([`\\b(?:could you tell me|do you know|I wonder|I was wondering|can I ask|would you mind telling)\\b[^.!?]{0,20}\\b(?:if|whether|what|where|when|how|why)\\b`, `\\bI'd like to know\\b`], /indirect question|formal request/i, 'r'),
    D([`\\b(?:the (?:one|way|reason|day|time|first thing|only thing|things?|person|last time)|everything|all|something) (?:I|you|he|she|we|they) {W}`], /omitting relative/i, 'r'),
    D([`\\b(?:is|are|'s|'re) (?:always|constantly|forever|continually) {ING}\\b`], /always|annoying|complain/i, 'r'),
    D([`\\b(?:seem|seems|seemed|appear|appears|appeared)\\b(?! (?:on|in|at|from|for|with|of|by)\\b)`, `\\b(?:I'm afraid|a bit of a|slightly|not quite|I don't suppose)\\b`], /soften|seem|diplomatic|hedg/i),
  ],
  'B2-11': [
    D([`\\bif [^.!?,]{0,60}\\b(?:were|had(?! (?:{ADV}){PP})|could|{PAST}(?<!\\bhad)|didn't|did)\\b[^.!?]{0,60}\\b(?:would|'d|wouldn't|might|could)\\b(?! (?:{ADV})have)`, `\\b(?:would|'d|wouldn't)\\b(?! (?:{ADV})have)[^.!?]{0,60}\\bif (?:I|you|he|she|we|they|it|there|the {W}) (?:were|had(?! (?:{ADV}){PP})|could|{PAST}(?<!\\bhad)|did)\\b`, `\\bif I were\\b`], /second conditional|unreal conditional/i, 'r'),
    D([`\\b(?:I|he|she|we|they)(?: really| sometimes)? wish(?:es|ed)?\\b`, `\\bif only\\b`, `\\b(?:I regret|regret {ING}|should have {PP})`], /wish|regret/i, 'r'),
    D([`\\bif (?:so|not)\\b`], /if so|if not/i, 'r'),
  ],
  'B2-12': [
    D([`\\b(?:will|'ll|won't) (?:{ADV})have (?:{ADV})(?:been {ING}|{PP})\\b`, `\\bby (?:the time|then|next|the end|\\d{4})\\b`], /future perfect/i, 'r'),
    D([`\\bif [^.!?]{0,60}\\bhad(?:n't)? (?:{ADV}){PP}\\b[^.!?,]{0,60}, [^.!?]{0,40}\\b(?:would|'d|might|could)(?:n't)? (?!(?:{ADV})have\\b){W}`, `\\bif (?:I|you|he|she|we|they|it) (?:were|weren't|was|{W}ed)\\b[^.!?]{0,60}\\b(?:would|'d|might|could)(?:n't)? (?:not )?have {PP}\\b`, `\\b(?:would|'d|might)(?:n't)? (?!have\\b){W}[^.!?]{0,50}\\bif [^.!?]{0,30}\\bhad(?:n't)? (?:{ADV}){PP}\\b`], /mixed conditional/i, 'r'),
  ],
  // ---------------------------------------------------------------- C1 --
  'C1-1': [
    D([`\\b(?:get (?:on|along) (?:well )?(?:with)?|got (?:on|along)|fall(?:s|en|ing)? out|fell out|make up|made up|break(?:ing)? up|broke up|split up|put up with|look(?:s|ed|ing)? (?:up to|down on|after|back)|run into|ran into|drift(?:ed)? apart|grow(?:n|ing)? apart|grew apart|open(?:ed|ing)? up|let (?:\\w+ )?down|turn(?:ed|s)? out|bring(?:s|ing)? up|brought up|hit it off|catch up|caught up|take after|point(?:ed)? out|come across|came across|go(?:es)? through|went through|carry on|carried on|pick(?:ed)? up|give up|gave up|set out|set up|figure(?:d)? out|work(?:ed)? out|find out|found out|stick(?:s|ing)? (?:by|together|up for)|stuck by|end(?:ed|s)? up|turn(?:ed)? down|put off|call(?:ed)? off)\\b`], /phrasal/i),
    D([`\\b(?:enjoy|avoid|mind|keep|kept|consider|admit|deny|resent|risk|regret|remember|forget|stop|try|go on|carry on|imagine|miss|suggest|involve|can't help|can't stand) (?:{ADV}){ING}\\b`, `\\b(?:decide|decided|manage|managed|refuse|refused|tend|tends|hope|hoped|agree|agreed|afford|offer|offered|seem|seems|pretend|expect|promised|wanted|learn|learnt|fail|failed|choose|chose) to {W}`], /gerund|infinitive|verb (\+|pattern)/i),
  ],
  'C1-2': [
    D([`\\b(?:enjoy|avoid|mind|keep|kept|consider|admit|admitted|deny|denied|risk|regret|remember|forget|stop|insist on|end up|be worth|worth|can't help|feel like|look forward to|suggest|imagine) (?:{ADV}){ING}\\b`, `\\b(?:decide|decided|manage|managed|refuse|refused|tend|tends|hope|hoped|agree|agreed|afford|offer|seem|seems|pretend|expect|promise|learn|fail|failed|choose|chose|persuade \\w+|want \\w+|encourage \\w+) to {W}`], /verb (\+|pattern)/i),
    D([`(?:^|[.!?"] )What (?!(?:I|we|you|they|he|she) (?:is|was)\\b)(?:{W} ){1,6}?(?:is|was|isn't)\\b`, `\\bwhat (?:I|we|you|they|he|she)(?: {W}){1,4}? (?:is|was)\\b`, `\\bwhat (?:really |most )?(?:matters|most {W})(?: {W}){0,3}? (?:is|was)\\b`, `\\bwhat(?:'s| is) [^.!?]{2,40}\\bis that\\b`, `(?:^|[.!?"] )What (?:{W} ){0,5}?{W}, [^,.!?]{2,60}, (?:is|was)\\b`], /cleft|the thing is/i, 'r'),
  ],
  'C1-3': [
    D([`\\b(?:a|an|the) {W}`], /article/i),
    D([`(?:, |^|[.!?] )(?!(?:According|During|Including|Following|Regarding)\\b){ING}\\b[^.!?,]{2,50},`, `, {ING} (?:the|a|an|that|its|their|his|her)\\b`], /-ing clause|participle/i),
  ],
  'C1-4': [
    D([`\\b(?:say|says|said|claim|claims|claimed|believe|believes|believed|argue|argues|argued|insist|insists|insisted|admit|admits|admitted|suggest|suggests|suggested|explain|explained|maintain|maintains|swear|swears|swore|report|reported|deny|denies|denied) (?:that|(?:he|she|they|it|we|the)\\b)`], /reporting (verb|clause|structure)|reported speech/i),
    D([`\\b(?:it (?:is|was|has been|has often been) (?:widely |commonly |often |generally |once )?(?:said|claimed|believed|thought|reported|argued|understood|rumoured|considered|held|assumed|feared|alleged) that)`, `\\b(?:is|are|was|were|has been|have been) (?:{ADV})(?:said|claimed|believed|thought|reported|considered|understood|rumoured|alleged|supposed|known|held|expected) to\\b`], /passive reporting|reporting.*passive|reporting structures/i, 'r'),
  ],
  'C1-5': [
    D([`(?:^|[.!?] )(?:Apparently|Obviously|Frankly|Surprisingly|Unfortunately|Fortunately|Clearly|Admittedly|Naturally|Personally|Ironically|Arguably|Presumably|Evidently|Interestingly|Sadly|Thankfully|Undoubtedly|Honestly|Basically|Essentially|Predictably|Remarkably|Curiously|Oddly enough|Understandably|Regrettably|Crucially|Ultimately),`, `\\b(?:frankly|admittedly|arguably|apparently|surprisingly|understandably)\\b`], /adverbial|sentence adverb|evaluative/i, 'r'),
    D([`\\b(?:such (?:a |an )?(?:{W} ){0,3}?that|so (?:{W}) that)\\b`, `\\bso {W}(?: {W})? that (?:I|you|he|she|it|we|they|the|a|even|nobody)\\b`], /so.{0,3}that|such.{0,6}that|result/i, 'r'),
    D([`\\b(?:I|you|we|they) do (?!you\\b|not\\b)(?:{ADV}){BASE}\\b`, `\\b(?:he|she|it|which) does (?!not\\b)(?:{ADV}){BASE}\\b`, `\\b(?:I|you|we|they|he|she|it) did (?!not\\b)(?:{ADV}){BASE}\\b`], /emphatic|emphasis with do/i, 'r'),
  ],
  'C1-6': [
    D([`\\bthe (?:more|less|{CMP}|longer|older)\\b[^.!?,;]{1,50}, the (?:more|less|{CMP}|better|worse|{W}er)\\b`, `\\b(?:{CMP}|more) and (?:{CMP}|more)\\b`], /double comparative|correlative|the more/i, 'r'),
    D([`\\b(?:(?:he|she|we|they|I|my \\w+)(?:'d| would) (?:{ADV})(?:always|often|sit|spend|play|sing|go|come|tell|make|hum|practise|get|listen|stay)\\b|(?:he|she|they|it|people) will (?:{ADV})(?:always|often|sit|spend|play|sing|go|keep|insist)\\b)`, `\\b(?:would|will) (?:always|often|sometimes|spend hours|insist on)\\b`], /habit|used to/i, 'r'),
  ],
  'C1-7': [
    D([`\\b(?:the|a|an|this|that|these|those|some|one|any|people|someone|anyone|everyone|a few|two|three) (?!(?:{W} )?(?:fact|idea|news|claim|feeling|thought|problem|truth|point|reason)\\b)(?:{W} )?{W}(?: (?<!\\b(?:of|about|on|at|for|from|by|to) )who| whom| which| that) {W}`, `\\b(?:the|a|an) {W}(?: {W})? (?:I|you|we|they|he|she) (?:{PAST}|{BASE})\\b`, `\\b(?:to|in|of|with|for|by|from) (?:which|whom)\\b`, `\\b(?!(?:as|unless|perhaps|sometimes|always)\\b){W}s (?:we|I|you|they) (?:have|had) (?:{ADV}){PP}\\b`, `\\bthe (?:very )?{W} (?:it|he|she) (?!(?:is|was|has|does|as)\\b)[a-z]{3,}s\\b`], /relative (pronoun|clause)/i),
    D([`\\b(?:as if|as though|the way (?:you|I|we|they|he|she|people|a|the)|just like (?:a|an|the|it|they|she|he)|like (?:I|you|we|they|he|she) )\\b`], /as if|as though|manner/i, 'r'),
  ],
  'C1-8': [
    D([`\\b(?:give|gives|gave|given|send|sends|sent|offer|offers|offered|sell|sells|sold|lend|lent|show|shows|showed|buy|bought|bring|brought|promise|promised|charge|charged|hand|handed|owe|owed|pay|pays|paid) (?:(?:me|you|him|her|us|them|customers|shoppers|people|retailers|each of us) (?:a|an|the|some|\\d)|(?:{W} ){1,3}(?:to|for) (?:me|you|him|her|us|them|customers|shoppers|people|anyone|its|their|the)\\b)`], /object/i),
    D([`\\b(?:suggest|suggests|suggested|insist|insists|insisted|recommend|recommends|recommended|demand|demands|demanded|propose|proposes|proposed|request|requested|ask|asked|require|requires|required) that (?:{W} ){1,3}?(?:not )?(?:be|{BASE}|receive|reconsider|provide|refund|apologise)\\b`, `\\bit (?:is|was) (?:essential|vital|important|crucial|imperative|necessary|advisable) that\\b`, `\\b(?:if I were|be that as it may|far be it from|come what may|suffice it to say)\\b`], /subjunctive|insist|recommend/i, 'r'),
  ],
  'C1-9': [
    D([`\\b(?:whenever|wherever)\\b`], /whenever|wherever/i, 'r'),
    D([`\\b(?:whoever|whatever|whichever|whomever)\\b`], /whoever|whatever/i, 'r'),
    D([`\\b(?:whenever|wherever|when|where) (?:possible|necessary|in doubt|{PP}|{ING}|available|practical|appropriate|present|absent|feasible)\\b`], /reduced clauses after/i, 'r'),
  ],
  'C1-10': [
    D([`\\b(?:is|are|was|were|be|been|being) (?:{ADV})(?!(?:included|convinced|hurt|interested|tired|excited|worried|bored|surprised|married|closed|open|pleased|scared|supposed|used|called)\\b){PP}\\b(?! (?:to (?:see|know|hear)|about))`], /passive/i),
    D([`\\b(?:a number of|the number of|a majority of|the majority of|none of|each of|every one of|half of|plenty of|a handful of|one in \\w+|\\d+ per ?cent of|neither of|all of|most of|a great deal of|a large amount of) (?:{W} ){0,3}(?:is|are|was|were|has|have)\\b`], /agreement|quantifier/i),
    D([`\\b(?:get|gets|got|getting) (?:{ADV})(?!(?:used|rid|started|married|dressed)\\b){PP}\\b`, `\\b(?:it|they|he|she) (?:was|were|is|has been|might be|will be|should be|hasn't been)[.,!?]`], /get-passive|short answers/i, 'r'),
  ],
  'C1-11': [
    D([`\\b[a-z]+-(?:hearted|minded|looking|working|sighted|handed|headed|tempered|spoken|witted|willed|natured|going|reaching|lasting|thinking|seeking|changing|breaking|selling|term|class|level|known|to-earth)\\b`], /compound adjective/i, 'r'),
    D([`\\bthe (?:most|least|best|worst)[- ][a-z]+-(?:{W})\\b`, `\\bthe (?:best|worst|most|least|longest|highest|hardest)-[a-z]+\\b`], /superlative compound/i, 'r'),
    D([`(?:^|[.!?;:"] |\\b(?:and|but) )(?:Never(?: before)?|Rarely|Seldom|Not only|No sooner|Hardly|Scarcely|Only (?:when|after|then|later|once|by|if|in)|Not until|Nowhere|Under no circumstances|At no (?:time|point)|Little|Not once|Not for)\\b[^.!?]{0,60}?\\b(?:have|has|had|did|do|does|was|were|is|are|can|could|will|would|should) (?!not\\b){W}`], /inversion/i, 'r'),
    D([`\\b[a-z]+-(?:made|taught|born|made|led|run|driven|built|owned|bound|stricken|based|free|wide|proof)\\b`, `\\b(?:outspoken|upbringing|outstanding|breathtaking|heartbreaking|painstaking|widespread|lifelong|selfless|downtrodden|overworked)\\b`], /noun \+ participle|compound/i, 'r'),
  ],
  'C1-12': [
    D([`(?:^|[.!?;,"] )(?:should (?:you|we|they|there|it|he|she|your|any|anyone|a|(?:the|these|those|such|this|that|my|your|his|her|our|their) (?:{W} ){0,6}?{W})\\b(?![^.!?]*\\?)|were (?:we|you|they|it|I|he|she|there) (?:to|not)|had (?:we|you|they|I|he|she|it|there) (?:not )?(?:{ADV}){PP}|had (?:the|these|those|such|this|that|my|your|his|her|our|their) (?:{W} ){1,7}?(?:not )?(?:{ADV})(?:been )?{PP}|were (?:the|these|those|such|this|that|my|your|his|her|our|their) (?:{W} ){1,7}?(?:not )?(?:to (?:be )?{W}|{PP})|were (?:the|these|those|such|this|that|my|your|his|her|our|their) [^.!?]{2,60}?, [^.!?]{0,60}\\b(?:would|might|could))\\b`], /inver(sion|ted).*conditional|conditional inversion|mixed and inverted|mixed conditionals?/i, 'r'),
    D([`\\b(?:provided(?: that)?|providing(?: that)?|(?<!for )as long as|so long as|on condition that|unless|in case|in the event (?:of|that)|only if|even if|whether or not|assuming|supposing|otherwise)\\b`], /condition|provided|unless/i),
  ],
  // ---------------------------------------------------------------- C2 --
  'C2-1': [
    D([`\\b{HAVE} (?:{ADV})been (?:{ADV}){ING}\\b`, `\\bhad (?:{ADV})been (?:{ADV}){ING}\\b`, `\\b(?:will|would) (?:{ADV})have (?:been {ING}|{PP})\\b`, `\\b{HAVE} (?:{ADV}){PP}\\b`], /aspect|perfect and continuous/i),
    D([`\\b(?:I was (?:just )?(?:wondering|hoping|thinking)|I wondered|did you want|I wanted to (?:ask|say|check)|we were (?:hoping|wondering))\\b`], /distancing|polite|soften/i, 'r'),
    D([`\\b(?:am|is|are|'m|'re|'s|was|were|been) (?:{ADV})(?:being (?!{PP}\\b){W}|loving|liking|wanting|thinking|seeing|feeling|having|hearing|believing|needing|understanding|finding|hoping|looking forward)\\b`], /stative/i, 'r'),
  ],
  'C2-2': [
    D([`(?:^|[.!?"] )(?:What|All) (?!(?:I|we|you|they|he|she) (?:is|was)\\b)(?:{W} ){1,6}?(?:is|was|isn't)\\b`, `\\bit (?:is|was|'s|isn't|wasn't) (?:{W} ){1,4}?(?:that|who)\\b`, `\\bwhat (?:I|we|you|they|he|she)(?: {W}){1,4}? (?:is|was)\\b`, `(?:^|[.!?"] )What (?:{W} ){0,5}?{W}, [^,.!?]{2,60}, (?:is|was)\\b`], /cleft/i, 'r'),
    D([`(?:^|[.!?;"] )(?:Gone|Here|There|So|Such|Down|Up|Out|In|On|Among|Beneath|Behind|Beyond|Central|Equally|Also) (?:{W} ){0,3}?(?:is|are|was|were|comes?|came|goes|went|lies?|lay|stands?|stood) `, `(?:^|[.!?;] )(?:This|That|These) (?:I|we) (?:{ADV}){BASE}\\b`, `\\bsuch (?:is|was|are|were)\\b`], /fronting/i, 'r'),
    D([`(?:^|[.!?;:"] |\\b(?:and|but) )(?:Never(?: before)?|Rarely|Seldom|Not only|No sooner|Hardly|Scarcely|Only (?:when|after|then|later|once|by|if|in)|Not until|Nowhere|Under no circumstances|At no (?:time|point)|Little|Not once|Not for|Nor|Neither)\\b[^.!?]{0,60}?\\b(?:have|has|had|did|do|does|was|were|is|are|can|could|will|would|should) (?!not\\b){W}`], /inversion after|negative inversion|inversion/i, 'r'),
  ],
  'C2-3': [
    D([`\\b(?!(?:can't|cannot|couldn't) be (?:{W} )?{PP}\\b)(?:must|might|may|could|can't|couldn't) (?:(?:well|just|not|conceivably) )?(?:have|be)\\b`], /speculation|deduction/i),
    D([`\\b(?:needn't have|didn't need to|should(?:n't)? have|might have|could have|ought to have)\\b`], /needn't|should have|might have/i, 'r'),
    D([`\\b(?:will|would) (?:{ADV})have (?:{ADV}){PP}\\b`, `\\b(?:that will be|that would be|you'll (?:know|remember|have)|(?:he|she|they) will (?:insist|keep|always|happily|often)|(?:he|she) would (?:say|do) that|you would(?:,)? wouldn't you)\\b`], /assumption|characteristic|habit/i, 'r'),
    D([`\\b(?:dare(?:n't|d|s)?(?! say)|needn't|had better|'d better|is bound to|are bound to|was bound to|were bound to|bound to|I dare say|how dare|need hardly|need not)\\b`], /semi-modal|had better|bound to/i, 'r'),
  ],
  'C2-4': [
    D([`\\b(?:the|a|an|this|that|its|their|our|his|her|any) (?:(?:{W}) )?[a-z]{3,}(?:tion|sion|ment|ance|ence|ity|ness|ship|ism|al) of\\b`], /nominali|complex noun|noun phrase/i),
    D([`(?<!\\b(?:had|have|has|get|got|getting|having) (?:{W} ){0,3})\\b(?:the|a|an|those|any) (?!(?:be|been|have|has)\\b){W}(?: (?!(?:be|been|being|have|has|had|in|on|by|at|to|from|with|for|of|is|are|was|were|a|an)\\b){W})? (?:{ING}|(?!{PP} (?:the|a|an)\\b){PP}) (?:in|on|by|at|to|from|with|for|the|a|an)\\b`, `(?:^|[.!?] )(?:Having|Raised|Born|Faced|Armed|Asked|Given|Driven|Seen|Trained|Surrounded|Left|Written|Compared|Spurred) [^.!?]{2,60},`], /participle|reduced relative/i),
    D([`\\b(?:remember|forget|regret|stop|try|mean|go on) (?:(?:not )?{ING}|to {BASE})\\b`, `\\b(?:remembered|forgot|regretted|stopped|tried|meant|went on|goes on|means) (?:(?:not )?{ING}|to {BASE})\\b`], /gerund|verb patterns|change of meaning/i, 'r'),
  ],
  'C2-5': [
    D([`\\b(?:is|are|was|were|has been|have been) (?:{ADV})(?:said|claimed|believed|thought|reported|considered|understood|rumoured|alleged|expected|estimated|known|assumed|held) to\\b`, `\\bit (?:is|was|has been) (?:{ADV})(?:said|claimed|believed|thought|reported|argued|understood|estimated|assumed|alleged|suggested|hoped) that\\b`, `\\bto (?:have been|be) (?:{ADV}){PP}\\b`], /passive reporting|reporting passive|advanced passive|impersonal/i, 'r'),
    D([`\\b(?:have|has|had|having|get|got|getting|gets) (?:my|your|his|her|their|our|the|its|a|an|it|them) (?:{W} ){0,2}{PP}\\b`, `\\b(?:have|had|has) (?:someone|somebody|a {W}|the {W}|my {W}) {BASE} (?:the|a|my|it)\\b`], /causative|something done/i, 'r'),
    D([`\\b(?:it (?:could|might) be argued|it would (?:seem|appear)|appears? to|seems? to|tends? to|arguably|to some extent|it is (?:possible|likely|plausible|worth)|may well|broadly|the evidence suggests|suggests? that|might suggest|in some respects)\\b`], /hedg|cautious|academic|impersonal/i),
  ],
  'C2-6': [
    D([`\\bif [^.!?]{0,60}\\bhad(?:n't)? (?:{ADV}){PP}\\b[^.!?]{0,60}\\b(?:would|'d|might|could)(?:n't)? (?!have\\b){W}`, `\\b(?:would|'d|might|could) (?:not )?have {PP}\\b[^.!?]{0,50}\\bif\\b`, `\\bif [^.!?]{0,60}\\b(?:were|{W}ed)\\b[^.!?]{0,60}\\b(?:would|'d) (?:not )?have\\b`, `\\b(?:without|with) (?:{W} ){1,4}?{W}, (?:{SUBJ}|the {W}) (?:would|might|could)\\b`], /mixed.*conditional|implied|hypothetical/i, 'r'),
    D([`(?:^|[.!?;,"] )(?:should (?:you|we|they|there|it|he|she|your|any|anyone|a|(?:the|these|those|such|this|that|my|your|his|her|our|their) (?:{W} ){0,6}?{W})\\b(?![^.!?]*\\?)|were (?:we|you|they|it|I|he|she|there) (?:to|not)|had (?:we|you|they|I|he|she|it|there) (?:not )?(?:{ADV}){PP}|had (?:the|these|those|such|this|that|my|your|his|her|our|their) (?:{W} ){1,7}?(?:not )?(?:{ADV})(?:been )?{PP}|were (?:the|these|those|such|this|that|my|your|his|her|our|their) (?:{W} ){1,7}?(?:not )?(?:to (?:be )?{W}|{PP})|were (?:the|these|those|such|this|that|my|your|his|her|our|their) [^.!?]{2,60}?, [^.!?]{0,60}\\b(?:would|might|could))\\b`], /inverted conditional|inver(sion|ted).*conditional/i, 'r'),
    D([`\\b(?:but for|otherwise|provided(?: that)?|providing|supposing|were it not for|had it not been for|if it (?:weren't|wasn't|hadn't been) for|on condition that|(?<!for )as long as|unless|assuming)\\b`], /alternatives to if|were it not|provided/i, 'r'),
  ],
  'C2-7': [
    D([`\\b(?:I|we|they) (?:think|suppose|hope|fear|imagine|believe|expect) (?:so|not)\\b`, `\\b(?:and so (?:do|did|is|was|am|have|can) (?:I|he|she|they|we)|neither (?:do|did|is|was|have|can) (?:I|he|she|they|we)|do(?:es|ing|ne)? so|did so|(?:the|this|that|a|an) (?:{W} )?one(?:s)?\\b(?= [a-z]|[.,])|if so|if not|(?:I|she|he|they) (?:did|do|have|had|might|could|would|is|am|are|does)(?: not|n't)?[.,;]|Is it\\?|(?:nor|neither) (?:would|do|am|did|is|can) (?:I|we|you)|say(?:ing)? so|of course (?:{SUBJ}) (?:did|do|does|is|are|was))`], /ellipsis|substitution/i),
    D([`\\b(?:utterly|absolutely|downright|thoroughly|somewhat|slightly|fairly|(?<!'d |would )rather|quite|faintly|mildly|vaguely|wholly|entirely|positively|decidedly|a touch|a shade) (?!than\\b){W}`], /intensifier|downtoner|gradable/i),
    D([`\\b(?:a|an|the) (?:{W}, )?{W} [a-z]+-[a-z]+ {W}`, `\\b[a-z]+-[a-z]+(?:-[a-z]+)+\\b`], /adjective order|compound modifier/i, 'r'),
  ],
  'C2-8': [
    D([`\\b(?:(?:demand|demanded|insist|insisted|propose|proposed|require|required|recommend|request|urge|urged|essential|vital|imperative|crucial) that (?:{W} ){1,3}?(?:not )?(?:be|{BASE})\\b|be that as it may|far be it from|come what may|suffice it to say|so be it|God (?:save|forbid)|heaven forbid|long live|if need be|let it be|as it were|lest\\b)`], /subjunctive|formulaic/i, 'r'),
    D([`\\b(?:I wish|we wish|if only|it's (?:high |about )?time|it is (?:high )?time|would rather (?:you|he|she|they|we)|as if (?:I|he|she|it|we|they) (?:were|had))\\b`], /unreal past|wish|would rather|as if/i, 'r'),
    D([`\\b(?:albeit|notwithstanding|much as|however (?:{W}) (?:{SUBJ}|the)\\b|even so|granted that|while (?:I|it) (?:accept|grant|admit|is true)|for all (?:its|the|his|her|their))\\b`, `(?:^|[.!?] )(?:Admittedly|Granted|Nevertheless|Nonetheless|Yet)\\b`], /concession|contrast|albeit/i, 'r'),
    D([`\\bwhereby\\b`, `\\b(?:of|in|to|for|by|with|under|from|through|on|at) (?:which|whom)\\b`, `\\b(?:many|most|some|none|all|each|one) of (?:which|whom)\\b`], /relative|whereby|of which/i, 'r'),
  ],
  'C2-9': [
    D([`\\b(?:was|were) (?:{ADV})(?:to (?!the\\b){BASE}|about to|going to|on the point of|due to|supposed to|meant to)\\b`, `\\b(?:would (?:later|go on to|eventually|never|soon|one day)|was to have)\\b`], /future.*past|was to/i, 'r'),
    D([`\\b(?:that said|having said that|by the same token|in any case|as it happens|if anything|in other words|to be fair|mind you|after all|on balance|be that as it may|to that end|in short|which brings me to|as for|with that in mind|moreover|furthermore|conversely|accordingly|hence|thus|incidentally|indeed|in fact)\\b`], /discourse marker|cohesi/i),
    D([`\\b(?:account(?:s|ed)? for|carry(?:ing)? out|carried out|bring(?:s)? about|brought about|give(?:s)? rise to|call(?:s|ed)? for|rule(?:d)? out|set(?:s)? out|stem(?:s|med)? from|result(?:s|ed)? in|consist(?:s)? of|point(?:s|ed)? to|draw(?:s|n)? (?:up|on|upon)|drew (?:up|on)|amount(?:s|ed)? to|adhere(?:s)? to|comply with|refrain from|attribute(?:d)? to|embark(?:ed)? on|enter(?:ed)? into|take(?:n)? (?:up|into account)|put forward|phase(?:d)? out|follow(?:ed)? up)\\b`], /prepositional|phrasal/i),
  ],
  'C2-10': [
    D([`\\b(?:will|'ll) (?:{ADV})have been (?:{ADV}){ING}\\b`, `(?<!\\b(?:way|error|goal|aim|key|thing|mistake|trick|job|point|answer|step)\\b[^.!?,]{0,30})\\b(?:is|are|am) (?:{ADV})(?:to {BASE}|to be {PP}|on the verge of|on the brink of|due to (?!the\\b|a\\b){BASE}|set to|about to|poised to)\\b`, `\\b(?:will|'ll) (?:{ADV})be {ING}\\b`], /future/i, 'r'),
    D([`\\bthe (?:more|less|{CMP}|longer|older)\\b[^.!?,;]{1,50}, the (?:more|less|{CMP}|better|worse|{W}er)\\b`, `\\b(?:nowhere near|every bit as|by far|far (?:more|less|{CMP})|not nearly as|nothing like as|not so much|just as {W} as|twice as|half as|considerably|marginally|infinitely)\\b`], /comparative|comparison|the more/i, 'r'),
    D([`\\b(?:as the saying goes|as they say|so to speak|once in a blue moon|a blessing in disguise|the tip of the iceberg|time (?:will tell|flies|heals)|better late than never|when all is said and done|at the end of the day|for better or worse|by and large|the writing on the wall|bite the bullet|in the long run|water under the bridge|old habits die hard|every cloud|what goes around|the rest is history|stand the test of time|here to stay|a far cry from|in no uncertain terms|to all intents and purposes|first and foremost|last but not least)\\b`], /proverb|fixed expression|register|idiom/i, 'r'),
  ],
};
