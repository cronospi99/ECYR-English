import type { CefrLevel, Skill } from './types';

export type ModuleKind = 'game' | 'book' | 'course' | 'presentation' | 'app';

export interface ModuleEntry {
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  kind: ModuleKind;
  /** Path under /public, served as-is and played inside <ModulePlayer>. */
  src: string;
  cover?: string;
  levels: CefrLevel[];
  skills: Skill[];
  topics: string[];
  /** Typical mode of play. */
  mode: 'solo' | 'class' | 'both';
  minutes?: number;
  accent: string;
  emoji: string;
}

export const MODULES: ModuleEntry[] = [
  // ------------------------------------------------------------ games ----
  {
    slug: 'da-world',
    title: 'Da World',
    subtitle: '3D city · Explore, help, learn',
    description:
      'Walk around a 3D city and help its 32 citizens by answering in English. You pick a mode and the city only asks you for that kind of mission: city vocabulary and prepositions of place, directions (go straight on, turn left…) or the family detective with adverbs of frequency. Includes a multiplayer Class mode by QR code.',
    kind: 'game',
    src: '/modules/da-world/index.html',
    cover: '/covers/da-world.webp',
    levels: ['A1', 'A2'],
    skills: ['vocabulary', 'grammar'],
    topics: ['Places in the city', 'Prepositions of place', 'Directions', 'Adverbs of frequency', 'Family'],
    mode: 'both',
    minutes: 25,
    accent: 'var(--teal)',
    emoji: '🏙️',
  },
  {
    slug: 'where-is-it',
    title: 'Where Is It?',
    subtitle: 'Prepositions of place · Drag, describe, learn',
    description:
      'Follow spoken and written instructions by dragging objects into a lively scene (put the cat under the table, between the sofa and the lamp), or look at a pulsing object and choose the right sentence. If you are wrong, the game shows where your preposition really is. 10-item rounds, streaks and tips in Spanish for confusing pairs (in front of / opposite, above / over).',
    kind: 'game',
    src: '/games/where-is-it',
    cover: '/covers/where-is-it.webp?v=2',
    levels: ['A1', 'A2', 'B1', 'B2'],
    skills: ['vocabulary', 'grammar', 'listening'],
    topics: ['Prepositions of place'],
    mode: 'solo',
    minutes: 10,
    accent: 'var(--teal)',
    emoji: '📍',
  },
  {
    slug: 'border-hop',
    title: 'Border Hop',
    subtitle: 'Live class game · Countries, Can/Should/Must, weather, food and intensifiers on a 3D planet',
    description:
      'Project it on the big screen. A wheel picks a student, who says the next country to connect two places on a 3D planet, border by border. Best-route countries turn green, longer ways yellow and unconnected ones gray. Every country brings a fun fact and a quick challenge with can, should and must, weather and food words, or intensifiers like really and too. Points for each student and a podium at the end.',
    kind: 'game',
    src: '/border-hop',
    cover: '/covers/border-hop.webp',
    levels: ['A1', 'A2', 'B1'],
    skills: ['grammar', 'vocabulary', 'speaking'],
    topics: ['Countries', 'Geography', 'Modals', 'Weather', 'Food'],
    mode: 'class',
    minutes: 20,
    accent: 'var(--teal)',
    emoji: '🌍',
  },
  {
    slug: 'find-them',
    title: 'Find Them!',
    subtitle: 'Describe people · Find them in the crowd',
    description:
      'Listen to a description (She\'s tall and slim, with curly red hair, glasses and a striped scarf) and tap the right person in a busy park, station, festival or beach. Three modes: Who is it? with timer and streak, Describe to find for pairs, and Guess who with yes/no questions. Wrong taps show what does not match, and a glossary gives the Spanish for every word.',
    kind: 'game',
    src: '/games/find-them',
    cover: '/covers/find-them.webp?v=2',
    levels: ['A1', 'A2', 'B1', 'B2', 'C1'],
    skills: ['vocabulary', 'listening', 'speaking'],
    topics: ['Describing people'],
    mode: 'both',
    minutes: 10,
    accent: 'var(--teal)',
    emoji: '🔎',
  },
  {
    slug: 'taxi-rush',
    title: 'Taxi Rush',
    subtitle: 'Racing taxi · Listen, drive, deliver',
    description:
      'Race a sports taxi through a huge 3D city with international and Colombian places. Every passenger tells you in English where they want to go — work it out and get there before the fare clock runs out. Stop at the ❓ traffic lights and fix the sentence or answer the question to turn them green. Customise your cab and driver; play solo or with your class by QR code.',
    kind: 'game',
    src: '/modules/da-world/taxi.html',
    cover: '/covers/taxi-rush.webp?v=2',
    levels: ['A1', 'A2', 'B1'],
    skills: ['listening', 'vocabulary', 'grammar'],
    topics: ['Places in the city', 'Directions', 'Describing places', 'Sentence correction'],
    mode: 'both',
    minutes: 15,
    accent: 'var(--yellow)',
    emoji: '🚕',
  },
  {
    slug: 'english-defenders',
    title: 'English Defenders',
    subtitle: 'Tower defense 3D · Learn, Defend, Win',
    description:
      'Defend your garden from the zombies by answering grammar and vocabulary questions from your unit (Pre-A1 to C1). 159 topics, 2,900+ questions with explanations in Spanish, minigames, difficulty levels and multiplayer Class Mode.',
    kind: 'game',
    src: '/modules/english-defenders/index.html',
    cover: '/covers/english-defenders.webp',
    levels: ['A1', 'A2', 'B1', 'B2', 'C1'],
    skills: ['grammar', 'vocabulary'],
    topics: ['Grammar by unit', 'Vocabulary', 'Review'],
    mode: 'both',
    minutes: 20,
    accent: 'var(--green)',
    emoji: '🌻',
  },
  {
    slug: 'language-defenders',
    title: 'Language Defenders',
    subtitle: 'Horror tower defense 3D · Learn, Defend, Win',
    description:
      'The phone zombies are coming for your class. Every defender is earned with a grammar or vocabulary answer from your unit (Pre-A1 to C1). 20 defenders and 9 zombies sculpted in 3D, haunted scenarios, 159 topics, 2,900+ questions with explanations in Spanish and two quick-review games.',
    kind: 'game',
    src: '/defenders',
    cover: '/covers/language-defenders-art.webp',
    levels: ['A1', 'A2', 'B1', 'B2', 'C1'],
    skills: ['grammar', 'vocabulary'],
    topics: ['Grammar by unit', 'Vocabulary', 'Review'],
    mode: 'both',
    minutes: 20,
    accent: 'var(--purple)',
    emoji: '🧟',
  },
  {
    slug: 'jeopardy',
    title: 'Star Galactic Trivia',
    subtitle: 'Team quiz · 12 topics',
    description:
      'A quiz-show board with 12 topics (food, travel, work, technology…) and questions adapted to each CEFR level. Ideal for team play in class.',
    kind: 'game',
    src: '/modules/jeopardy/star-medic-jeopardy.html',
    cover: '/covers/jeopardy.webp',
    levels: ['A1', 'A2', 'B1', 'B2', 'C1'],
    skills: ['speaking', 'vocabulary', 'grammar'],
    topics: ['Vocabulary', 'General review'],
    mode: 'class',
    minutes: 30,
    accent: 'var(--blue)',
    emoji: '🎯',
  },
  {
    slug: 'phrasal-roulette',
    title: 'Phrasal Verb Roulette',
    subtitle: 'Ruleta de 480+ phrasal verbs',
    description:
      'Spin the wheel, get a phrasal verb and use it in context. Covers families (GET, TAKE, PUT…) from A1 to C1 with translation and examples.',
    kind: 'game',
    src: '/roulette',
    cover: '/covers/phrasal-roulette.webp',
    levels: ['A1', 'A2', 'B1', 'B2', 'C1'],
    skills: ['vocabulary', 'speaking'],
    topics: ['Phrasal verbs'],
    mode: 'both',
    minutes: 15,
    accent: 'var(--orange)',
    emoji: '🎡',
  },
  {
    slug: 'two-truths-colombia',
    title: 'Two Truths & a Lie',
    subtitle: 'Live: write, light up the sphere, find the lie',
    description:
      'Live class game on the phones. Every student writes truths (green) and lies (red) about themselves, and each sentence builds a glowing sphere on the big screen. It lights up, spins and breaks into three sentences: the class votes for the lie. +100 for finding it, −50 for missing it, podium at the end.',
    kind: 'game',
    src: '/truths',
    cover: '/covers/two-truths-portada.webp',
    levels: ['A1', 'A2', 'B1', 'B2', 'C1'],
    skills: ['writing', 'reading', 'speaking'],
    topics: ['Culture', 'Opinions', 'Travel'],
    mode: 'class',
    minutes: 20,
    accent: 'var(--purple)',
    emoji: '🔮',
  },
  {
    slug: 'too-good-to-be-true',
    title: 'Too Good To Be True',
    subtitle: 'Impostor words · teams',
    description:
      '16 words on the board, some of them invented or look-alike fakes. Teams take turns to spot the impostors; a wrong guess can be saved with a synonym. Every board gets trickier. C1–C2 use academic words with Spanish translations.',
    kind: 'game',
    src: '/modules/two-truths/too-good-to-be-true.html',
    cover: '/covers/too-good-to-be-true.webp',
    levels: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'],
    skills: ['speaking', 'reading'],
    topics: ['Vocabulary', 'Spelling', 'Synonyms'],
    mode: 'class',
    minutes: 20,
    accent: 'var(--pink)',
    emoji: '🤯',
  },
  {
    slug: 'would-you-rather',
    title: 'Would You Rather Arena',
    subtitle: 'Comic arena · quick debate',
    description:
      '“Would you rather…?” dilemmas in a comic arena with a countdown. Pick a level: sentences with because, hypotheses and comparisons, or abstract debate.',
    kind: 'game',
    src: '/modules/would-you-rather/would-you-rather-arena.html',
    cover: '/covers/would-you-rather.webp',
    levels: ['A2', 'B1', 'B2', 'C1'],
    skills: ['speaking'],
    topics: ['Conditionals', 'Opinions'],
    mode: 'class',
    minutes: 15,
    accent: 'var(--red)',
    emoji: '⚔️',
  },
  {
    slug: 'earth-modals',
    title: 'Earth Modals Explorer',
    subtitle: 'Can, should, must around the world',
    description:
      '3D globe with the 30 most visited countries: travel rules and tips to practise can, should and must.',
    kind: 'game',
    src: '/modules/earth-modals/earth-modals-explorer.html',
    cover: '/covers/earth-modals.webp',
    levels: ['A2', 'B1'],
    skills: ['reading', 'grammar'],
    topics: ['Modals', 'Travel'],
    mode: 'both',
    minutes: 20,
    accent: 'var(--green)',
    emoji: '🌍',
  },
  {
    slug: 'sentence-builder',
    title: 'Sentence Builder',
    subtitle: 'Put the words in order · A1–C1',
    description:
      'A scrambled sentence on tiles: tap them in order to build it and check. 10 sentences per round, more than 200 sentences from A1 to C1 (present simple, past, conditionals, passive, inversion…) with a Spanish translation as a hint.',
    kind: 'game',
    src: '/modules/sentence-builder/index.html',
    levels: ['A1', 'A2', 'B1', 'B2', 'C1'],
    skills: ['grammar', 'reading'],
    topics: ['Word order', 'Verb tenses', 'Questions', 'Conditionals', 'Passive'],
    mode: 'solo',
    minutes: 5,
    accent: 'var(--indigo)',
    emoji: '🧩',
  },
  {
    slug: 'spelling-bee',
    title: 'Spelling Bee',
    subtitle: 'Listen and spell · 3 lives',
    description:
      'Listen to the word (US or UK accent, normal or slow), read its meaning and an example sentence, and type it without mistakes. Letter-by-letter checking, 15 words per round and more than 250 words from A1 to C1.',
    kind: 'game',
    src: '/modules/spelling-bee/index.html',
    levels: ['A1', 'A2', 'B1', 'B2', 'C1'],
    skills: ['writing', 'listening', 'vocabulary'],
    topics: ['Spelling', 'Dictation', 'Vocabulary'],
    mode: 'solo',
    minutes: 6,
    accent: 'var(--orange)',
    emoji: '🐝',
  },
  {
    slug: 'fast-match',
    title: 'Fast Match',
    subtitle: '60, 90 or 120 seconds · Match word and picture',
    description:
      'A race against the clock (60, 90 or 120 seconds): an English word appears and you pick its picture or its translation from four. Streaks raise the multiplier up to ×4. 10 topics: animals, food, jobs, the house, clothes, emotions, verbs, adjectives, travel and the body.',
    kind: 'game',
    src: '/modules/fast-match/index.html',
    cover: '/covers/fast-match.webp?v=1',
    levels: ['A1', 'A2'],
    skills: ['vocabulary'],
    topics: ['Animals', 'Food', 'Jobs', 'The house', 'Clothes', 'Emotions', 'Verbs', 'Adjectives', 'Travel', 'The body'],
    mode: 'solo',
    minutes: 2,
    accent: 'var(--pink)',
    emoji: '⚡',
  },
  {
    slug: 'word-rain',
    title: 'Word Rain',
    subtitle: 'Translate before they hit the ground',
    description:
      'Words rain down in Spanish: type their English translation before they reach the ground. They fall faster and faster, you have 5 lives and synonyms are accepted (movie / film). More than 300 words and expressions from A1 to C1.',
    kind: 'game',
    src: '/modules/word-rain/index.html',
    levels: ['A1', 'A2', 'B1', 'B2', 'C1'],
    skills: ['vocabulary', 'writing'],
    topics: ['Vocabulary', 'Translation', 'Connectors', 'Expressions'],
    mode: 'solo',
    minutes: 4,
    accent: 'var(--blue)',
    emoji: '🌧️',
  },

  // ----------------------------------------------------- books & courses ----
  {
    slug: 'a1-foundations',
    title: 'English Comic Course',
    subtitle: 'A1 Foundations · 8 units',
    description: 'A1 comic course: alphabet, numbers, greetings, the verb to be, present simple and much more.',
    kind: 'course',
    src: '/modules/a1-foundations/comic-course.html',
    cover: '/covers/a1-foundations.webp',
    levels: ['A1'],
    skills: ['grammar', 'vocabulary', 'reading'],
    topics: ['Basics'],
    mode: 'solo',
    accent: 'var(--red)',
    emoji: '💥',
  },
  ...(
    [
      ['interchange-a1', 'Grammar Islands', 'Interactive book · A1', 'A1', 'var(--green)', '🏝️'],
      ['interchange-a2', 'Grammar Network', 'Interactive book · A2', 'A2', 'var(--teal)', '🛰️'],
      ['interchange-b1', 'Grammar Starmap', 'Interactive book · B1', 'B1', 'var(--blue)', '🌌'],
      ['passages-1-b2', 'Grammar Craft', 'Interactive book · B2', 'B2', 'var(--indigo)', '🛠️'],
      ['passages-2-c1', 'Grammar Adventure', 'Interactive book · C1', 'C1', 'var(--purple)', '🧭'],
    ] as const
  ).map(
    ([slug, title, subtitle, level, accent, emoji]): ModuleEntry => ({
      slug,
      title,
      subtitle,
      description: `Complete interactive book of ${subtitle}: units, vocabulary, grammar, class activities and Class Mixer.`,
      kind: 'book',
      src: `/modules/books/${slug}.html`,
      cover: '/covers/books.webp',
      levels: [level],
      skills: ['grammar', 'vocabulary', 'speaking'],
      topics: ['Book'],
      mode: 'both',
      accent,
      emoji,
    }),
  ),
];

export const GAMES = MODULES.filter((m) => m.kind === 'game' || m.kind === 'presentation');
export const moduleBySlug = (slug: string) => MODULES.find((m) => m.slug === slug);

