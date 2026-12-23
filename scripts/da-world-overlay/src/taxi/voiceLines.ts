/**
 * Taxi Rush: spoken reactions of the driver and the passengers.
 *
 * Every line is fixed text (no variables, no place names) because the audio is
 * generated once with neural voices and stored by `id`. Never reuse or renumber
 * an id: add new lines with a new number.
 *
 * `text` is the subtitle; `say` (only when it differs) is what the voice reads.
 * Use dictionary spellings in `say` (no stretched letters): the emotion comes
 * from the voice, speed and punctuation. No line may depend on the time of day.
 * `greeting` = first hello (a passenger hailing the cab), `pickup` = getting in,
 * `setOff` = driving away with the fare. `redLight` = a red light has been run.
 */

export type VoiceWho = 'driver' | 'passenger';

export type VoicePersona =
  | 'driver'    // witty, warm
  | 'elegant'   // calm, elegant lady
  | 'eager'     // enthusiastic young rider
  | 'business'  // business traveller in a hurry
  | 'tourist'   // curious visitor
  | 'grandpa';  // nervous but funny grandfather

export type VoiceEvent =
  | 'greeting' | 'pickup' | 'setOff' | 'boost' | 'drift' | 'jump' | 'land' | 'bigAir'
  | 'nearMiss' | 'crash' | 'crashHard' | 'wrongWay' | 'wrongTurn' | 'rightTurn'
  | 'redLight' | 'offRoad' | 'dodge' | 'timeLow' | 'stuck' | 'arriveFast' | 'arriveOk'
  | 'arriveLate' | 'tip' | 'noTip' | 'comboUp' | 'goodbye' | 'idleChat';

export type VoiceEmotion = 'neutral' | 'happy' | 'surprised' | 'scared' | 'excited' | 'angry' | 'relieved';

export type VoiceLevel = 'A1' | 'A2' | 'B1' | 'B2';

export interface VoiceLine {
  id: string;
  who: VoiceWho;
  persona: VoicePersona;
  event: VoiceEvent;
  emotion: VoiceEmotion;
  intensity: 1 | 2 | 3;
  level: VoiceLevel;
  text: string;
  say?: string;
  /** Lines in the same group should not be played close together, whoever says them. */
  cooldownGroup: string;
}

/** Events that describe the same moment share a cooldown. */
export const VOICE_COOLDOWN_GROUP: Record<VoiceEvent, string> = {
  greeting: 'boarding', pickup: 'boarding', setOff: 'boarding',
  boost: 'speed', drift: 'speed',
  jump: 'air', land: 'air', bigAir: 'air',
  nearMiss: 'closeCall', dodge: 'closeCall',
  crash: 'impact', crashHard: 'impact',
  wrongWay: 'route', wrongTurn: 'route', rightTurn: 'route',
  redLight: 'road', offRoad: 'road', stuck: 'road',
  timeLow: 'clock',
  arriveFast: 'arrival', arriveOk: 'arrival', arriveLate: 'arrival',
  tip: 'money', noTip: 'money',
  comboUp: 'combo',
  goodbye: 'farewell',
  idleChat: 'chat',
};

type Row = [
  id: string, event: VoiceEvent, emotion: VoiceEmotion, intensity: 1 | 2 | 3,
  level: VoiceLevel, text: string, say?: string,
];

const lines = (persona: VoicePersona, rows: Row[]): VoiceLine[] =>
  rows.map(([id, event, emotion, intensity, level, text, say]) => ({
    id,
    who: persona === 'driver' ? 'driver' : 'passenger',
    persona,
    event,
    emotion,
    intensity,
    level,
    text,
    ...(say ? { say } : {}),
    cooldownGroup: VOICE_COOLDOWN_GROUP[event],
  }));

const DRIVER = lines('driver', [
  ['drv-greeting-1', 'greeting', 'happy', 2, 'A1', 'Hello there! Need a ride?'],
  ['drv-greeting-2', 'greeting', 'happy', 1, 'B1', "Hi! You're in good hands."],
  ['drv-pickup-1', 'pickup', 'happy', 2, 'A2', 'Hop in!'],
  ['drv-pickup-2', 'pickup', 'neutral', 1, 'B1', 'Jump in and buckle up.'],
  ['drv-setOff-1', 'setOff', 'excited', 2, 'A1', "Okay, here we go!"],
  ['drv-setOff-2', 'setOff', 'happy', 1, 'A2', "Off we go!"],
  ['drv-boost-1', 'boost', 'excited', 3, 'B1', 'Hold on tight!'],
  ['drv-boost-2', 'boost', 'excited', 2, 'B1', 'Full speed ahead!'],
  ['drv-drift-1', 'drift', 'excited', 2, 'A1', 'Woohoo! Look at that!', 'Woo hoo! Look at that!'],
  ['drv-drift-2', 'drift', 'happy', 2, 'B2', 'Smooth as butter.'],
  ['drv-drift-3', 'drift', 'excited', 3, 'B1', 'Drifting like a pro!'],
  ['drv-jump-1', 'jump', 'excited', 3, 'A2', "We're in the air!"],
  ['drv-jump-2', 'jump', 'excited', 2, 'A1', 'Up we go!'],
  ['drv-jump-3', 'jump', 'excited', 3, 'B1', "Hang on, we're taking off!"],
  ['drv-land-1', 'land', 'relieved', 1, 'A2', 'Phew! Nice and soft.', 'Few! Nice and soft.'],
  ['drv-land-2', 'land', 'happy', 2, 'B2', 'Nailed the landing!'],
  ['drv-bigAir-1', 'bigAir', 'excited', 3, 'A2', "Whoa! We're really flying!"],
  ['drv-bigAir-2', 'bigAir', 'surprised', 3, 'B1', "Now that's what I call a jump!"],
  ['drv-nearMiss-1', 'nearMiss', 'relieved', 2, 'A2', 'That was close!'],
  ['drv-nearMiss-2', 'nearMiss', 'surprised', 2, 'B1', 'Whoa! Just missed it!'],
  ['drv-nearMiss-3', 'nearMiss', 'happy', 2, 'B2', 'Not even a scratch!'],
  ['drv-crash-1', 'crash', 'surprised', 2, 'A1', 'Oops! Sorry about that.'],
  ['drv-crash-2', 'crash', 'surprised', 2, 'B2', 'Ouch! My poor bumper!'],
  ['drv-crash-3', 'crash', 'neutral', 1, 'B2', "Let's pretend that didn't happen."],
  ['drv-crashHard-1', 'crashHard', 'scared', 3, 'A2', 'Aaah! Are you okay?', 'Ah! Are you okay?'],
  ['drv-crashHard-2', 'crashHard', 'surprised', 3, 'B2', "Yikes! That's going to leave a mark."],
  ['drv-wrongWay-1', 'wrongWay', 'surprised', 2, 'A2', "Oops, we're going the wrong way!"],
  ['drv-wrongWay-2', 'wrongWay', 'neutral', 1, 'B1', 'Time to turn around.'],
  ['drv-wrongTurn-1', 'wrongTurn', 'neutral', 1, 'B1', 'Ah, I missed our turn.'],
  ['drv-wrongTurn-2', 'wrongTurn', 'neutral', 1, 'B2', "Let's call that the scenic route."],
  ['drv-rightTurn-1', 'rightTurn', 'happy', 1, 'A2', "That's the right street!"],
  ['drv-redLight-1', 'redLight', 'surprised', 2, 'A2', 'Uh-oh, that light was red!'],
  ['drv-offRoad-1', 'offRoad', 'surprised', 2, 'B1', "Whoa, we're off the road!"],
  ['drv-dodge-1', 'dodge', 'happy', 2, 'B2', 'Ha! Dodged it!'],
  ['drv-timeLow-1', 'timeLow', 'scared', 2, 'B1', "We're running out of time!"],
  ['drv-timeLow-2', 'timeLow', 'excited', 3, 'A2', 'Come on, we can make it!'],
  ['drv-stuck-1', 'stuck', 'neutral', 1, 'A2', 'Come on, little taxi, you can do it!'],
  ['drv-arriveFast-1', 'arriveFast', 'excited', 3, 'A2', "We're here! That was quick!"],
  ['drv-arriveFast-2', 'arriveFast', 'happy', 2, 'B2', 'Ta-da! With time to spare.', 'Tah-dah! With time to spare.'],
  ['drv-arriveFast-3', 'arriveFast', 'excited', 2, 'B1', 'That must be a new record!'],
  ['drv-arriveOk-1', 'arriveOk', 'happy', 1, 'B1', 'Here we are, safe and sound.'],
  ['drv-arriveLate-1', 'arriveLate', 'neutral', 1, 'B1', 'Sorry, that took a while.'],
  ['drv-tip-1', 'tip', 'happy', 2, 'A2', "Wow, thanks! That's very kind."],
  ['drv-noTip-1', 'noTip', 'neutral', 1, 'B1', 'No tip? Maybe next time.'],
  ['drv-comboUp-1', 'comboUp', 'excited', 3, 'B2', "We're on a roll!"],
  ['drv-goodbye-1', 'goodbye', 'happy', 1, 'A1', 'Bye! Take care!'],
  ['drv-idleChat-1', 'idleChat', 'neutral', 1, 'A2', "So, how's your day going so far?"],
  ['drv-idleChat-2', 'idleChat', 'happy', 1, 'B1', "I've been driving this cab for years."],
  ['drv-idleChat-3', 'idleChat', 'happy', 1, 'B2', 'If this car could talk, it would complain.'],
]);

const ELEGANT = lines('elegant', [
  ['elg-greeting-1', 'greeting', 'neutral', 1, 'A2', 'Excuse me, driver. Are you free?'],
  ['elg-pickup-1', 'pickup', 'happy', 1, 'B1', 'Lovely. Thank you for stopping.'],
  ['elg-setOff-1', 'setOff', 'neutral', 1, 'B1', "Whenever you're ready, driver."],
  ['elg-boost-1', 'boost', 'surprised', 2, 'B1', "Oh! We're picking up speed."],
  ['elg-drift-1', 'drift', 'surprised', 2, 'B1', 'Oh my! Sideways?'],
  ['elg-drift-2', 'drift', 'happy', 1, 'B2', 'How very graceful.'],
  ['elg-jump-1', 'jump', 'surprised', 2, 'B1', "Oh! We've left the ground!"],
  ['elg-jump-2', 'jump', 'surprised', 2, 'B2', 'Goodness! Hold on to your hat!'],
  ['elg-jump-3', 'jump', 'excited', 2, 'A2', 'Oh, what fun!'],
  ['elg-land-1', 'land', 'relieved', 1, 'B1', 'Ah, back on solid ground.'],
  ['elg-bigAir-1', 'bigAir', 'excited', 3, 'B1', 'Good heavens, what a view!'],
  ['elg-nearMiss-1', 'nearMiss', 'surprised', 2, 'B1', 'Oh! Do be careful!'],
  ['elg-nearMiss-2', 'nearMiss', 'relieved', 1, 'B1', 'That was rather close.'],
  ['elg-nearMiss-3', 'nearMiss', 'relieved', 2, 'B2', 'My heart skipped a beat.'],
  ['elg-crash-1', 'crash', 'surprised', 2, 'A2', 'Oh dear! What was that?'],
  ['elg-crash-2', 'crash', 'neutral', 1, 'B2', 'I believe we bumped into something.'],
  ['elg-crash-3', 'crash', 'angry', 2, 'B1', "Excuse me! Please watch where you're going!"],
  ['elg-crashHard-1', 'crashHard', 'scared', 3, 'B1', 'Aaah! My goodness, what a crash!', 'Ah! My goodness, what a crash!'],
  ['elg-wrongWay-1', 'wrongWay', 'neutral', 2, 'B1', "I'm afraid this is the wrong way."],
  ['elg-wrongTurn-1', 'wrongTurn', 'neutral', 1, 'B1', 'I think we missed a turn.'],
  ['elg-rightTurn-1', 'rightTurn', 'happy', 1, 'B1', 'Perfect. You know your way around.'],
  ['elg-redLight-1', 'redLight', 'surprised', 2, 'A2', 'Driver! That was a red light!'],
  ['elg-offRoad-1', 'offRoad', 'surprised', 2, 'B2', 'This is hardly a road, dear.'],
  ['elg-dodge-1', 'dodge', 'happy', 1, 'B1', 'Beautifully done.'],
  ['elg-timeLow-1', 'timeLow', 'neutral', 2, 'B2', "We're cutting it rather fine."],
  ['elg-stuck-1', 'stuck', 'neutral', 1, 'B1', 'We seem to be stuck.'],
  ['elg-arriveFast-1', 'arriveFast', 'surprised', 2, 'A2', 'Already? How wonderful!'],
  ['elg-arriveFast-2', 'arriveFast', 'happy', 2, 'B2', 'Splendid! Well ahead of time.'],
  ['elg-arriveOk-1', 'arriveOk', 'happy', 1, 'B1', 'Right on time. Thank you.'],
  ['elg-arriveLate-1', 'arriveLate', 'neutral', 1, 'B1', 'Well, better late than never.'],
  ['elg-tip-1', 'tip', 'happy', 2, 'A2', 'This is for you. Well done.'],
  ['elg-noTip-1', 'noTip', 'angry', 1, 'B1', "I'm afraid I won't be leaving a tip."],
  ['elg-comboUp-1', 'comboUp', 'excited', 2, 'A2', "Bravo! Don't stop now!"],
  ['elg-goodbye-1', 'goodbye', 'happy', 1, 'A2', 'Goodbye, and take care.'],
  ['elg-idleChat-1', 'idleChat', 'neutral', 1, 'B1', "It's lovely to watch the city go by, isn't it?"],
]);

const EAGER = lines('eager', [
  ['egr-greeting-1', 'greeting', 'excited', 2, 'A1', 'Taxi! Over here!'],
  ['egr-pickup-1', 'pickup', 'happy', 2, 'A2', 'Awesome, thanks for picking me up!'],
  ['egr-setOff-1', 'setOff', 'excited', 2, 'A1', "Yes! Let's go!"],
  ['egr-boost-1', 'boost', 'excited', 3, 'A1', 'Faster, faster!'],
  ['egr-drift-1', 'drift', 'excited', 3, 'A2', "Whoa! That's so cool!"],
  ['egr-drift-2', 'drift', 'excited', 2, 'A1', 'Do that again!'],
  ['egr-jump-1', 'jump', 'excited', 3, 'A1', 'Woohoo!', 'Woo hoo!'],
  ['egr-jump-2', 'jump', 'excited', 3, 'A2', "We're flying! We're actually flying!"],
  ['egr-jump-3', 'jump', 'excited', 2, 'A1', 'Yeah! I love this!'],
  ['egr-land-1', 'land', 'happy', 2, 'A2', 'Boom! What a landing!'],
  ['egr-bigAir-1', 'bigAir', 'excited', 3, 'A2', 'No way! Look how high we are!'],
  ['egr-nearMiss-1', 'nearMiss', 'surprised', 3, 'A2', 'Watch out! Whoa!'],
  ['egr-nearMiss-2', 'nearMiss', 'excited', 2, 'A2', 'So close! I loved it!'],
  ['egr-nearMiss-3', 'nearMiss', 'relieved', 2, 'B2', 'Phew! I thought we were toast!', 'Few! I thought we were toast!'],
  ['egr-crash-1', 'crash', 'surprised', 2, 'A1', 'Ouch! What happened?'],
  ['egr-crash-2', 'crash', 'happy', 2, 'A2', 'Oops! That was loud!'],
  ['egr-crash-3', 'crash', 'surprised', 2, 'B1', 'Whoa, we totally hit that!'],
  ['egr-crashHard-1', 'crashHard', 'scared', 3, 'A2', 'Aaah! That was a big crash!', 'Ah! That was a big crash!'],
  ['egr-wrongWay-1', 'wrongWay', 'surprised', 2, 'A2', 'Wait, this is the wrong way!'],
  ['egr-wrongTurn-1', 'wrongTurn', 'neutral', 1, 'B1', 'Um, I think we took a wrong turn.'],
  ['egr-rightTurn-1', 'rightTurn', 'happy', 1, 'A2', "Yep, that's the way!"],
  ['egr-redLight-1', 'redLight', 'surprised', 2, 'A2', 'Hey, the light was red!'],
  ['egr-offRoad-1', 'offRoad', 'excited', 2, 'B1', "Off-road! It's so bumpy!"],
  ['egr-dodge-1', 'dodge', 'excited', 2, 'B2', 'Nice dodge!'],
  ['egr-timeLow-1', 'timeLow', 'scared', 2, 'B1', "We're almost out of time!"],
  ['egr-stuck-1', 'stuck', 'neutral', 1, 'B1', 'Uh, are we stuck? Back up!'],
  ['egr-arriveFast-1', 'arriveFast', 'excited', 3, 'A2', 'That was super fast! Amazing!'],
  ['egr-arriveFast-2', 'arriveFast', 'excited', 3, 'B1', "You're the best driver ever!"],
  ['egr-arriveOk-1', 'arriveOk', 'happy', 1, 'A2', 'Cool, we made it!'],
  ['egr-arriveLate-1', 'arriveLate', 'neutral', 1, 'B1', "Oh well, I'm a bit late."],
  ['egr-tip-1', 'tip', 'happy', 2, 'B1', "Keep the change! You've earned it."],
  ['egr-noTip-1', 'noTip', 'neutral', 1, 'B1', "Sorry, I'm totally out of cash."],
  ['egr-comboUp-1', 'comboUp', 'excited', 3, 'B2', "You're on fire! Keep it up!"],
  ['egr-goodbye-1', 'goodbye', 'happy', 2, 'A1', 'Thanks! See you!'],
  ['egr-idleChat-1', 'idleChat', 'happy', 1, 'A2', "I love this city. There's so much to do!"],
]);

const BUSINESS = lines('business', [
  ['biz-greeting-1', 'greeting', 'neutral', 2, 'A2', "Taxi! I'm in a hurry!"],
  ['biz-pickup-1', 'pickup', 'neutral', 2, 'B1', 'Great. I have a meeting soon.'],
  ['biz-setOff-1', 'setOff', 'neutral', 2, 'B1', "Let's get going, please."],
  ['biz-boost-1', 'boost', 'happy', 2, 'B2', "That's it! Step on it!"],
  ['biz-drift-1', 'drift', 'surprised', 2, 'B1', 'Whoa! Watch my coffee!'],
  ['biz-drift-2', 'drift', 'happy', 1, 'B2', 'Nice. That saved us some time.'],
  ['biz-jump-1', 'jump', 'surprised', 2, 'B1', 'Whoa! Is this a shortcut?'],
  ['biz-jump-2', 'jump', 'scared', 2, 'A2', 'Careful! My laptop!'],
  ['biz-jump-3', 'jump', 'excited', 2, 'B1', 'Okay, I did not expect that!'],
  ['biz-land-1', 'land', 'relieved', 1, 'B1', 'Phew. The laptop survived.', 'Few. The laptop survived.'],
  ['biz-bigAir-1', 'bigAir', 'excited', 3, 'B2', 'Wow! This beats flying business class!'],
  ['biz-nearMiss-1', 'nearMiss', 'scared', 2, 'A2', 'Look out!'],
  ['biz-nearMiss-2', 'nearMiss', 'relieved', 2, 'B1', 'That was way too close!'],
  ['biz-nearMiss-3', 'nearMiss', 'surprised', 2, 'B1', "Let's not do that again!"],
  ['biz-crash-1', 'crash', 'angry', 2, 'B1', 'Hey! Keep your eyes on the road!'],
  ['biz-crash-2', 'crash', 'surprised', 2, 'B1', 'Ugh, I spilled my coffee.'],
  ['biz-crash-3', 'crash', 'angry', 2, 'B1', "We don't have time for that!"],
  ['biz-crashHard-1', 'crashHard', 'scared', 3, 'B2', 'Aaah! Are we still in one piece?', 'Ah! Are we still in one piece?'],
  ['biz-wrongWay-1', 'wrongWay', 'angry', 2, 'B1', "No! You're going the wrong way!"],
  ['biz-wrongTurn-1', 'wrongTurn', 'angry', 1, 'B1', 'You missed the turn!'],
  ['biz-rightTurn-1', 'rightTurn', 'happy', 1, 'A2', "Good, now we're going the right way."],
  ['biz-redLight-1', 'redLight', 'surprised', 2, 'B1', "I'm late, but that was red!"],
  ['biz-offRoad-1', 'offRoad', 'surprised', 2, 'B1', 'Where did the road go?'],
  ['biz-dodge-1', 'dodge', 'happy', 2, 'B2', 'Sharp reflexes. Well done.'],
  ['biz-timeLow-1', 'timeLow', 'angry', 3, 'B1', "Hurry up! I can't be late!"],
  ['biz-stuck-1', 'stuck', 'angry', 2, 'B1', 'Seriously? We need to get moving.'],
  ['biz-arriveFast-1', 'arriveFast', 'happy', 2, 'B1', "Wow, I'm early for once!"],
  ['biz-arriveFast-2', 'arriveFast', 'excited', 2, 'B2', 'Outstanding! You saved the day!'],
  ['biz-arriveOk-1', 'arriveOk', 'relieved', 1, 'B1', 'Just in time. Thanks.'],
  ['biz-arriveLate-1', 'arriveLate', 'angry', 2, 'B1', "They've already started without me."],
  ['biz-tip-1', 'tip', 'happy', 2, 'B1', "Here's a little extra. Great job."],
  ['biz-noTip-1', 'noTip', 'angry', 1, 'B1', 'Sorry, no tip for that ride.'],
  ['biz-comboUp-1', 'comboUp', 'excited', 2, 'B1', "Very impressive. What's your secret?"],
  ['biz-goodbye-1', 'goodbye', 'neutral', 1, 'B1', "Thanks. I've got to run!"],
  ['biz-idleChat-1', 'idleChat', 'neutral', 1, 'B1', 'Sorry, I just need to answer this email.'],
]);

const TOURIST = lines('tourist', [
  ['tur-greeting-1', 'greeting', 'happy', 2, 'A1', 'Hello! Taxi, please!'],
  ['tur-pickup-1', 'pickup', 'happy', 2, 'A2', "Thanks! It's my first time here."],
  ['tur-setOff-1', 'setOff', 'excited', 2, 'B1', "I'm ready. Show me around!"],
  ['tur-boost-1', 'boost', 'surprised', 2, 'A2', 'Wow, this taxi is fast!'],
  ['tur-drift-1', 'drift', 'surprised', 2, 'A2', 'Whoa! Is that normal here?'],
  ['tur-drift-2', 'drift', 'excited', 2, 'B1', 'Wait, let me film this!'],
  ['tur-jump-1', 'jump', 'excited', 3, 'A2', 'Oh wow! We can fly?'],
  ['tur-jump-2', 'jump', 'surprised', 2, 'B1', 'Is this part of the tour?'],
  ['tur-jump-3', 'jump', 'excited', 3, 'A1', 'Wheee! Amazing!', 'Whee! Amazing!'],
  ['tur-land-1', 'land', 'happy', 2, 'B1', 'What a ride! Ten out of ten.'],
  ['tur-bigAir-1', 'bigAir', 'excited', 3, 'B1', 'I can see the whole city!'],
  ['tur-nearMiss-1', 'nearMiss', 'surprised', 2, 'B1', 'Oh! Where did that car come from?'],
  ['tur-nearMiss-2', 'nearMiss', 'relieved', 2, 'B1', 'Phew! I nearly dropped my camera!', 'Few! I nearly dropped my camera!'],
  ['tur-nearMiss-3', 'nearMiss', 'surprised', 2, 'B1', 'Did you see how close that was?'],
  ['tur-crash-1', 'crash', 'surprised', 2, 'A2', 'Oh no! Did we hit something?'],
  ['tur-crash-2', 'crash', 'surprised', 2, 'A2', 'Ouch! My map flew away!'],
  ['tur-crash-3', 'crash', 'neutral', 1, 'B1', "That wasn't in the guidebook."],
  ['tur-crashHard-1', 'crashHard', 'scared', 3, 'A2', 'Aaah! Is everyone okay?', 'Ah! Is everyone okay?'],
  ['tur-wrongWay-1', 'wrongWay', 'surprised', 2, 'A2', 'My map says to go the other way!'],
  ['tur-wrongTurn-1', 'wrongTurn', 'neutral', 1, 'A2', 'Are we lost? I think so.'],
  ['tur-rightTurn-1', 'rightTurn', 'happy', 1, 'A2', 'Yes! This street is on my map!'],
  ['tur-redLight-1', 'redLight', 'surprised', 2, 'B1', "Um, shouldn't we stop at red lights?"],
  ['tur-offRoad-1', 'offRoad', 'excited', 2, 'B1', 'Ooh, are we exploring now?'],
  ['tur-dodge-1', 'dodge', 'happy', 2, 'A2', 'Great move! That was amazing!'],
  ['tur-timeLow-1', 'timeLow', 'scared', 2, 'B1', "Oh no, we're running late!"],
  ['tur-stuck-1', 'stuck', 'neutral', 1, 'B1', 'Should I get out and push?'],
  ['tur-arriveFast-1', 'arriveFast', 'surprised', 2, 'A2', "We're here already? Wow!"],
  ['tur-arriveFast-2', 'arriveFast', 'excited', 3, 'B1', 'That was the quickest tour ever!'],
  ['tur-arriveOk-1', 'arriveOk', 'happy', 1, 'A2', "We're here! It looks great."],
  ['tur-arriveLate-1', 'arriveLate', 'neutral', 1, 'B1', "It's okay, I enjoyed the view."],
  ['tur-tip-1', 'tip', 'happy', 2, 'A2', 'Here you go. Thank you so much!'],
  ['tur-noTip-1', 'noTip', 'neutral', 1, 'A2', "Sorry, I don't have any local money."],
  ['tur-comboUp-1', 'comboUp', 'excited', 3, 'A2', "Wow! You're getting better and better!"],
  ['tur-goodbye-1', 'goodbye', 'happy', 1, 'A2', "Bye! I'll never forget this trip!"],
  ['tur-idleChat-1', 'idleChat', 'neutral', 1, 'A2', 'Where can I find good food around here?'],
]);

const GRANDPA = lines('grandpa', [
  ['gpa-greeting-1', 'greeting', 'happy', 1, 'A2', 'Hello! Do you drive slowly?'],
  ['gpa-pickup-1', 'pickup', 'neutral', 1, 'B1', 'Nice and easy, please.'],
  ['gpa-setOff-1', 'setOff', 'scared', 1, 'A2', "Okay. I'm ready. I think.", "Okay. I'm ready... I think."],
  ['gpa-boost-1', 'boost', 'scared', 3, 'A1', 'Too fast! Too fast!'],
  ['gpa-drift-1', 'drift', 'scared', 3, 'B1', "Aaah! We're going sideways!", "Ah! We're going sideways!"],
  ['gpa-drift-2', 'drift', 'excited', 2, 'B1', 'Oh boy! My head is spinning!'],
  ['gpa-jump-1', 'jump', 'scared', 3, 'A2', 'Put me down! Put me down!'],
  ['gpa-jump-2', 'jump', 'scared', 3, 'A2', 'Aaah! Where is the ground?', 'Ah! Where is the ground?'],
  ['gpa-jump-3', 'jump', 'excited', 2, 'A2', "Wheee! Don't tell my family!", "Whee! Don't tell my family!"],
  ['gpa-land-1', 'land', 'relieved', 2, 'B1', 'Phew! Sweet, sweet ground.', 'Few! Sweet, sweet ground.'],
  ['gpa-bigAir-1', 'bigAir', 'scared', 3, 'B1', 'I can see my house from here!'],
  ['gpa-nearMiss-1', 'nearMiss', 'scared', 3, 'A2', 'Help! That was a car!'],
  ['gpa-nearMiss-2', 'nearMiss', 'scared', 2, 'B1', 'I closed my eyes. Is it over?'],
  ['gpa-nearMiss-3', 'nearMiss', 'relieved', 2, 'B2', 'That took ten years off my life!'],
  ['gpa-crash-1', 'crash', 'surprised', 2, 'A2', 'Oof! What did we hit?'],
  ['gpa-crash-2', 'crash', 'scared', 2, 'A2', 'Oh no, not again!'],
  ['gpa-crash-3', 'crash', 'surprised', 2, 'B1', 'My knees are still shaking!'],
  ['gpa-crashHard-1', 'crashHard', 'scared', 3, 'A2', 'Aaah! I want to get out!', 'Ah! I want to get out!'],
  ['gpa-wrongWay-1', 'wrongWay', 'scared', 2, 'A2', 'Stop! This is the wrong way!'],
  ['gpa-wrongTurn-1', 'wrongTurn', 'neutral', 1, 'B1', "Oh, that wasn't our turn."],
  ['gpa-rightTurn-1', 'rightTurn', 'happy', 1, 'A2', 'Good, good. I know this street.'],
  ['gpa-redLight-1', 'redLight', 'scared', 3, 'A2', 'That was red! Red means stop!'],
  ['gpa-offRoad-1', 'offRoad', 'scared', 2, 'B1', 'Get back on the road!'],
  ['gpa-dodge-1', 'dodge', 'relieved', 2, 'B1', 'Oh, nicely done! I can breathe again.'],
  ['gpa-timeLow-1', 'timeLow', 'neutral', 2, 'A2', 'Hurry up, but not too fast!'],
  ['gpa-stuck-1', 'stuck', 'relieved', 1, 'B1', "Finally, we've stopped moving."],
  ['gpa-arriveFast-1', 'arriveFast', 'relieved', 2, 'B1', 'Already here? I survived!'],
  ['gpa-arriveFast-2', 'arriveFast', 'excited', 2, 'B1', 'That was fun! Scary, but fun!'],
  ['gpa-arriveOk-1', 'arriveOk', 'relieved', 1, 'A2', 'We made it. Thank goodness!'],
  ['gpa-arriveLate-1', 'arriveLate', 'happy', 1, 'B2', "I'd rather be late than airborne."],
  ['gpa-tip-1', 'tip', 'happy', 2, 'B2', 'Here, treat yourself to something nice.'],
  ['gpa-noTip-1', 'noTip', 'neutral', 1, 'B2', 'My wallet is still recovering from the ride.'],
  ['gpa-comboUp-1', 'comboUp', 'excited', 2, 'B2', "Don't show off! Well, maybe once more."],
  ['gpa-goodbye-1', 'goodbye', 'happy', 1, 'B1', 'Goodbye! I might walk next time.'],
  ['gpa-idleChat-1', 'idleChat', 'neutral', 1, 'B1', 'When I was young, I had a bicycle.'],
]);

export const VOICE_LINES: readonly VoiceLine[] = [
  ...DRIVER,
  ...ELEGANT,
  ...EAGER,
  ...BUSINESS,
  ...TOURIST,
  ...GRANDPA,
];
