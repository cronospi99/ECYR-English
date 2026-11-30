/* Too Good To Be True — harder word banks (tiers above "easy").
   "Easy" is the existing window.TGTBT_BANK (impostor-words*.js). Each tier here has EXACTLY the same shape as
   one level of that bank:
     window.TGTBT_DIFF[level][tier] = { real: [...], alike: [...], fake: [...] }
     real:  "word|Spanish|synonym, synonym"
     alike: "slip|real word it imitates"   (spelling or grammar slip of a real word)
     fake:  invented word that looks English
   tier: medium (less frequent words of the level), hard (upper end of the level / one level up, plus phrasal
   verbs and collocations), extreme (one to two levels up, rare but real and useful words).
   Fakes get more convincing with each tier. No real word repeats inside a level, and none of them is in the
   Easy bank of that level (checked against impostor-words*.js). */
window.TGTBT_DIFF = {
  A1: {
    medium: {
      real: ['ankle|tobillo|foot joint', 'nephew|sobrino|son of a sibling', 'niece|sobrina|daughter of a sibling', 'elbow|codo|arm joint', 'shoulder|hombro|top of the arm', 'wrist|muñeca|hand joint',
        'chin|barbilla|bottom of the face', 'eyebrow|ceja|hair above the eye', 'thumb|pulgar|first finger', 'toe|dedo del pie|foot finger', 'cheek|mejilla|side of the face', 'tongue|lengua|taste organ',
        'throat|garganta|neck inside', 'chest|pecho|upper body', 'pillow|almohada|head cushion', 'blanket|manta|bed cover', 'cushion|cojín|soft pillow', 'drawer|cajón|sliding box',
        'cupboard|armario de cocina|cabinet', 'ladder|escalera de mano|steps', 'bucket|cubo|pail', 'broom|escoba|sweeping brush', 'slide|tobogán|playground ramp', 'needle|aguja|sewing tool',
        'lip|labio|edge of the mouth', 'kettle|hervidor|water boiler', 'jar|frasco|glass pot', 'tin|lata|can', 'sleeve|manga|arm part of a shirt', 'collar|cuello de camisa|neck part of a shirt',
        'sponge|esponja|washing tool', 'mop|trapeador|floor cleaner', 'torch|linterna|flashlight', 'plug|enchufe|electric connector', 'heel|talón|back of the foot', 'waist|cintura|middle of the body',
        'hip|cadera|side of the body', 'comb|peine|hair tool', 'toothbrush|cepillo de dientes|teeth cleaner', 'toothpaste|pasta de dientes|teeth cleaner', 'shampoo|champú|hair soap', 'napkin|servilleta|serviette',
        'tray|bandeja|serving board', 'swing|columpio|playground seat', 'balloon|globo|party decoration', 'parcel|paquete|package', 'stamp|sello|post label', 'pyjamas|pijama|night clothes'],
      alike: ['ancle|ankle', 'nefew|nephew', 'elbo|elbow', 'sholder|shoulder', 'pilow|pillow', 'blanquet|blanket', 'cuboard|cupboard', 'buckit|bucket', 'nedle|needle', 'buton|button',
        'kettel|kettle', 'pharmasy|pharmacy', 'markit|market', 'vilage|village', 'tiket|ticket', 'tounge|tongue', 'throte|throat', 'eyebrou|eyebrow', 'cheeck|cheek', 'thum|thumb'],
      fake: ['zonkit', 'plimby', 'drufty', 'snorlet', 'wibbit', 'crundo', 'glomby', 'vantle', 'pobbin', 'skeffy',
        'tarnop', 'blimsy', 'fropple', 'quindo', 'yabbit', 'chundle', 'dremple', 'lorbit', 'kimbly', 'brazzle']
    },
    hard: {
      real: ['oversleep|dormir de más|sleep too long', 'tidy up|ordenar|put things away', 'lie down|acostarse|rest flat', 'hang up|colgar (el teléfono)|end a call', 'plug in|enchufar|connect to power', 'unplug|desenchufar|disconnect',
        'put on|ponerse (ropa)|wear', 'take off|quitarse (ropa)|remove', 'look for|buscar|search for', 'come back|volver|return', 'go out|salir|leave the house', 'have a shower|ducharse|wash',
        'brush your teeth|cepillarse los dientes|clean your teeth', 'go shopping|ir de compras|shop', 'take a photo|tomar una foto|snap', 'catch a bus|tomar un bus|get a bus', 'ride a bike|montar en bicicleta|cycle', 'do homework|hacer la tarea|study',
        'downstairs|abajo|on a lower floor', 'upstairs|arriba|on an upper floor', 'outdoors|al aire libre|outside', 'indoors|bajo techo|inside', 'upside down|al revés|the wrong way up', 'nowhere|ningún lugar|no place',
        'in front of|delante de|before', 'next to|junto a|beside', 'opposite|frente a|across from', 'on top of|encima de|above', 'across|a través de|over', 'around|alrededor de|about',
        'during|durante|while', 'until|hasta|up to', 'since|desde|from', 'enough|suficiente|sufficient', 'almost|casi|nearly', 'quite|bastante|fairly',
        'above|encima de|over', 'below|debajo de|under', 'among|entre (varios)|amid', 'without|sin|lacking', 'against|contra|opposed to', 'carefully|con cuidado|with care',
        'on time|a tiempo|punctually', 'perhaps|quizás|maybe', 'fall asleep|quedarse dormido|drop off', 'toward|hacia|in the direction of', 'without a doubt|sin duda|certainly', 'at the moment|en este momento|right now'],
      alike: ['comeing|coming', 'haveing|having', 'makeing|making', 'takeing|taking', 'droped|dropped', 'plaing|playing', 'shoping|shopping', 'forgeting|forgetting', 'hiting|hitting', 'puting|putting',
        'cuting|cutting', 'hopeing|hoping', 'writeing|writing', 'liveing|living', 'usally|usually', 'somtimes|sometimes', 'allways|always', 'togather|together', 'becouse|because', 'evryone|everyone'],
      fake: ['sunspoon', 'rainchair', 'snowtable', 'windfork', 'bedkettle', 'handsoup', 'fishglass', 'milkpath', 'housecloud', 'nightcoat',
        'toehat', 'lampdoor', 'cloudbag', 'coatbread', 'tablecap', 'bookmilk', 'sockshelf', 'eggwatch', 'rivercup', 'carpetpen']
    },
    extreme: {
      real: ['lend|prestar|loan', 'earn|ganar (dinero)|make money', 'spend|gastar|use money', 'waste|desperdiciar|throw away', 'bay|bahía|curve of the coast', 'swamp|pantano|wet land',
        'meadow|prado|grassy field', 'tourist|turista|visitor', 'pond|estanque|small lake', 'stream|arroyo|small river', 'valley|valle|low land between hills', 'canyon|cañón|deep valley',
        'volcano|volcán|mountain that erupts', 'glacier|glaciar|river of ice', 'waterfall|cascada|falling water', 'cliff|acantilado|steep rock', 'coast|costa|seaside', 'harbour|puerto|boat port',
        'fog|niebla|thick mist', 'thunder|trueno|storm noise', 'lightning|relámpago|storm flash', 'flood|inundación|too much water', 'breeze|brisa|light wind', 'puddle|charco|small pool of rain',
        'shadow|sombra|dark shape', 'rainbow|arcoíris|colourful arc', 'dust|polvo|fine dirt', 'mud|barro|wet earth', 'pebble|guijarro|small stone', 'branch|rama|part of a tree',
        'brain|cerebro|thinking organ', 'feather|pluma|bird covering', 'snail|caracol|slow animal with a shell', 'squirrel|ardilla|tree animal with a tail', 'owl|búho|night bird', 'eagle|águila|big bird',
        'muscle|músculo|body tissue for strength', 'beak|pico|bird mouth', 'hedgehog|erizo|spiky small animal', 'camel|camello|desert animal', 'zebra|cebra|striped animal', 'giraffe|jirafa|tall African animal',
        'lung|pulmón|breathing organ', 'crab|cangrejo|sea animal with claws', 'octopus|pulpo|sea animal with eight arms', 'donkey|burro|farm animal like a horse', 'crowd|multitud|large group', 'explore|explorar|discover'],
      alike: ['sqirrel|squirrel', 'dolfin|dolphin', 'whail|whale', 'sharck|shark', 'turtel|turtle', 'donky|donkey', 'eagel|eagle', 'desrt|desert', 'jungel|jungle', 'waterfal|waterfall',
        'rainbo|rainbow', 'lighning|lightning', 'thundar|thunder', 'harbur|harbour', 'suitcese|suitcase', 'airpor|airport', 'costomer|customer', 'tourst|tourist', 'valey|valley', 'clif|cliff'],
      fake: ['lendage', 'earnment', 'spendful', 'touristment', 'cavemost', 'harbourly', 'fogment', 'floodment', 'shadowment', 'dustify',
        'mudness', 'sandery', 'rockify', 'eaglish', 'snailer', 'turtlish', 'cliffment', 'breezify', 'puddlish', 'thunderly']
    }
  },
  A2: {
    medium: {
      real: ['bruise|moretón|mark on the skin', 'sprain|esguince|twisted joint', 'cough|tos|throat noise', 'sneeze|estornudar|achoo', 'headache|dolor de cabeza|pain in the head', 'fever|fiebre|high temperature',
        'bandage|venda|dressing', 'plaster|tirita|sticking plaster', 'dentist|dentista|tooth doctor', 'plumber|plomero|pipe fitter', 'electrician|electricista|wire fixer', 'mechanic|mecánico|car repairer',
        'cashier|cajero|till worker', 'pilot|piloto|plane driver', 'sailor|marinero|boat worker', 'firefighter|bombero|fireman', 'carpenter|carpintero|woodworker', 'tailor|sastre|clothes maker',
        'butcher|carnicero|meat seller', 'florist|florista|flower seller', 'thermometer|termómetro|temperature gauge', 'crossroads|cruce|junction', 'roundabout|rotonda|circular junction', 'tram|tranvía|streetcar',
        'motorway|autopista|highway', 'petrol|gasolina|fuel', 'engine|motor|power unit', 'wheel|rueda|round car part', 'crutch|muleta|walking support', 'scissors|tijeras|cutting tool',
        'glue|pegamento|sticky stuff', 'ruler|regla|measuring stick', 'calculator|calculadora|maths machine', 'souvenir|recuerdo de viaje|keepsake', 'sightseeing|turismo|touring', 'campsite|zona de camping|place for tents',
        'stretcher|camilla|bed for carrying patients', 'wheelchair|silla de ruedas|chair on wheels', 'fireworks|fuegos artificiales|pyrotechnics', 'parade|desfile|procession', 'pedal|pedal|bike foot part', 'stapler|grapadora|paper fastener'],
      alike: ['bruse|bruise', 'couph|cough', 'sneaze|sneeze', 'hedache|headache', 'feaver|fever', 'dentest|dentist', 'pilott|pilot', 'saylor|sailor', 'carpentar|carpenter', 'butcer|butcher',
        'tunel|tunnel', 'enjine|engine', 'whell|wheel', 'hellmet|helmet', 'sissors|scissors', 'calculater|calculator', 'souvenier|souvenir', 'backpak|backpack', 'firewerks|fireworks', 'custome|costume'],
      fake: ['trumbly', 'scrunkle', 'flabbet', 'drindle', 'sproaky', 'glumbit', 'thrimble', 'wobbert', 'spluttle', 'ploverly',
        'frumpet', 'bundlet', 'skimble', 'quoffle', 'snicklet', 'fladder', 'gromble', 'mundlet', 'treffle', 'crinket']
    },
    hard: {
      real: ['give up|rendirse|quit', 'look after|cuidar|take care of', 'find out|averiguar|discover', 'carry on|continuar|go on', 'turn down|rechazar|refuse', 'set off|partir|leave',
        'pick up|recoger|collect', 'throw away|tirar|discard', 'fill in|rellenar|complete', 'run out of|quedarse sin|use up', 'make a mistake|cometer un error|get it wrong', 'take part|participar|join in',
        'pay attention|prestar atención|focus', 'make an effort|esforzarse|try hard', 'catch a cold|resfriarse|get ill', 'miss the bus|perder el bus|be too late', 'tell the truth|decir la verdad|be honest', 'keep a secret|guardar un secreto|not tell',
        'take a break|tomar un descanso|rest', 'make progress|progresar|improve', 'save money|ahorrar dinero|put money aside', 'waste time|perder el tiempo|lose time', 'in a hurry|con prisa|rushing', 'on purpose|a propósito|deliberately',
        'by accident|sin querer|unintentionally', 'at least|al menos|minimum', 'look forward to|esperar con ganas|anticipate', 'get along with|llevarse bien con|be friends with', 'used to|solía|did in the past', 'be good at|ser bueno en|be skilled at',
        'be interested in|estar interesado en|like', 'depend on|depender de|rely on', 'belong to|pertenecer a|be owned by', 'agree with|estar de acuerdo con|think the same as', 'worry about|preocuparse por|be anxious about', 'suffer from|sufrir de|have an illness',
        'laugh at|reírse de|mock', 'wait for|esperar|stay until', 'listen to|escuchar|hear', 'apologise for|disculparse por|say sorry for', 'make friends|hacer amigos|befriend', 'hurry up|apurarse|be quick'],
      alike: ['finded out|find out', 'throwed away|throw away', 'runned out of|run out of', 'maked a mistake|make a mistake', 'taked part|take part', 'catched a cold|catch a cold', 'telled the truth|tell the truth', 'keeped a secret|keep a secret', 'taked a break|take a break', 'maked progress|make progress',
        'spended|spent', 'lended|lent', 'builded|built', 'sended|sent', 'forgetted|forgot', 'choosen|chosen', 'drawed|drew', 'sweeped|swept', 'hurted|hurt', 'feeled|felt'],
      fake: ['arrivement', 'repeation', 'choosement', 'explainment', 'happenance', 'complaination', 'invitition', 'refusement', 'repeatance', 'imaginment',
        'noticement', 'disappearation', 'describation', 'travelment', 'borrowance', 'decidement', 'answerment', 'offerment', 'arrangation', 'organisement']
    },
    extreme: {
      real: ['tolerate|tolerar|put up with', 'cope|arreglárselas|manage', 'afford|permitirse|have enough money for', 'applaud|aplaudir|clap', 'blame|culpar|hold responsible', 'bother|molestar|trouble',
        'complain|quejarse|moan', 'convince|convencer|persuade', 'deny|negar|say it is not true', 'ignore|ignorar|take no notice of', 'insist|insistir|demand', 'regret|arrepentirse|feel sorry about',
        'rely|depender de|depend', 'tempt|tentar|attract', 'restless|inquieto|unable to relax', 'shrug|encogerse de hombros|raise shoulders', 'stare|mirar fijamente|gaze', 'stingy|tacaño|mean with money',
        'sigh|suspirar|breathe out sadly', 'frown|fruncir el ceño|look cross', 'glare|mirar con furia|look angrily', 'modest|modesto|humble', 'stubborn|terco|not willing to change', 'jealous|celoso|envious',
        'grateful|agradecido|thankful', 'sincere|sincero|genuine', 'boast|presumir|brag', 'cautious|cauteloso|careful', 'ashamed|avergonzado|feeling guilty', 'loyal|leal|faithful',
        'bitter|amargo|not sweet', 'greedy|codicioso|wanting too much', 'nosy|entrometido|too curious', 'ambitious|ambicioso|eager to succeed', 'reliable|confiable|you can trust it', 'naughty|travieso|badly behaved',
        'bargain|ganga|good deal', 'refund|reembolso|money back', 'receipt|recibo|proof of payment', 'instalment|plazo|part payment', 'thrifty|ahorrativo|careful with money', 'fee|tarifa|price to pay',
        'relieved|aliviado|no longer worried', 'predict|predecir|say what will happen', 'suggest|sugerir|propose', 'admire|admirar|look up to', 'mention|mencionar|say briefly', 'accuse|acusar|say someone did wrong'],
      alike: ['tolarate|tolerate', 'aford|afford', 'aplaud|applaud', 'convense|convince', 'deney|deny', 'regrett|regret', 'whispar|whisper', 'jelous|jealous', 'selfich|selfish', 'curius|curious',
        'ambicious|ambitious', 'sensibel|sensible', 'reliabel|reliable', 'miserible|miserable', 'refun|refund', 'resipt|receipt', 'discout|discount', 'releived|relieved', 'frowne|frown', 'furios|furious'],
      fake: ['convincive', 'insistive', 'regrettive', 'warnable', 'sighment', 'frownish', 'glareful', 'modestive', 'jealousive', 'selfishment',
        'rudeful', 'gentlify', 'cautionous', 'furioustic', 'reliefive', 'miserabilic', 'curiositous', 'ambitionous', 'sensibilic', 'bargainous']
    }
  },
  B1: {
    medium: {
      real: ['drizzle|llovizna|light rain', 'avalanche|avalancha|mass of falling snow', 'earthquake|terremoto|quake', 'hurricane|huracán|violent storm', 'wildlife|fauna|wild animals', 'pollution|contaminación|dirty air or water',
        'recycle|reciclar|process again', 'landscape|paisaje|scenery', 'scenery|paisaje|view', 'itinerary|itinerario|travel plan', 'currency|moneda|money of a country', 'passenger|pasajero|traveller',
        'departure|salida|leaving', 'tenant|inquilino|renter', 'landlord|casero|owner of a rented home', 'mortgage|hipoteca|home loan', 'garment|prenda|piece of clothing', 'fabric|tela|cloth',
        'wrinkle|arruga|line on skin or cloth', 'famine|hambruna|severe food shortage', 'symptom|síntoma|sign of illness', 'ointment|pomada|cream for skin', 'allergy|alergia|bad reaction', 'injection|inyección|jab',
        'surgeon|cirujano|operating doctor', 'prescription|receta médica|doctor note for medicine', 'wound|herida|injury', 'scar|cicatriz|mark left by a cut', 'bleed|sangrar|lose blood', 'swallow|tragar|gulp down',
        'chew|masticar|bite food', 'stir|remover|mix', 'roast|asar|cook in an oven', 'recipe|receta|cooking instructions', 'ingredient|ingrediente|food component', 'slice|rebanada|thin piece',
        'tsunami|tsunami|giant sea wave', 'vaccine|vacuna|protection injection', 'employer|empleador|boss', 'canteen|comedor|workplace restaurant', 'vacancy|vacante|job opening', 'resign|renunciar|quit a job',
        'dormitory|residencia estudiantil|student bedroom building', 'invoice|factura|bill', 'drought|sequía|long dry period', 'overtime|horas extra|extra working hours', 'retire|jubilarse|stop working', 'internship|pasantía|work placement'],
      alike: ['drout|drought', 'harvist|harvest', 'earthquack|earthquake', 'huricane|hurricane', 'pollusion|pollution', 'landscap|landscape', 'itinerery|itinerary', 'curency|currency', 'pasenger|passenger', 'departur|departure',
        'tenent|tenant', 'landlod|landlord', 'morgage|mortgage', 'fabrick|fabric', 'wrinkel|wrinkle', 'simptom|symptom', 'alergy|allergy', 'surgen|surgeon', 'prescripton|prescription', 'recepie|recipe'],
      fake: ['harvestive', 'droughtal', 'landscapic', 'scenerous', 'passengerly', 'landlordic', 'garmentic', 'wrinklous', 'symptomish', 'ointmentary',
        'allergious', 'surgeonic', 'woundish', 'scarulous', 'swallowment', 'stirment', 'ingredientous', 'deadlinic', 'colleaguish', 'vacantious']
    },
    hard: {
      real: ['put up with|aguantar|tolerate', 'come up with|idear|think of', 'get over|superar|recover from', 'turn out|resultar|prove to be', 'break down|averiarse|stop working', 'work out|resolver|solve',
        'give in|ceder|surrender', 'back up|respaldar|support', 'call off|cancelar|cancel', 'cut down on|reducir|reduce', 'figure out|descifrar|understand', 'bring up|criar|raise',
        'make up your mind|decidirse|decide', 'take into account|tener en cuenta|consider', 'keep in touch|mantenerse en contacto|stay in contact', 'run a risk|correr un riesgo|risk it', 'lose track of|perder la pista de|forget where something is', 'make a difference|marcar la diferencia|have an effect',
        'take advantage of|aprovechar|use well', 'on the whole|en general|generally', 'in charge of|a cargo de|responsible for', 'out of order|descompuesto|broken', 'overwhelm|abrumar|overpower', 'inspire|inspirar|motivate',
        'neglect|descuidar|ignore', 'heir|heredero|person who inherits', 'oblige|obligar|force', 'snob|esnob|person who looks down on others', 'stammer|tartamudear|stutter', 'scatter|esparcir|spread around',
        'shrink|encoger|get smaller', 'gasp|dar un grito ahogado|breathe in suddenly', 'tremble|temblar|shake', 'yawn|bostezar|open your mouth when tired', 'rebuild|reconstruir|build again', 'persist|persistir|continue',
        'snore|roncar|breathe loudly asleep', 'witness|presenciar|see happen', 'blink|parpadear|close and open the eyes', 'sprint|correr a toda velocidad|dash', 'tolerant|tolerante|open-minded', 'rural|rural|of the countryside',
        'freelance|autónomo|self-employed', 'steady|constante|stable', 'sturdy|robusto|strong', 'bland|soso|tasteless', 'ripe|maduro|ready to eat', 'rotten|podrido|gone bad'],
      alike: ['overwelm|overwhelm', 'inspier|inspire', 'neglet|neglect', 'obtian|obtain', 'oblidge|oblige', 'prohibbit|prohibit', 'scater|scatter', 'streched|stretched', 'tremle|tremble', 'rebild|rebuild',
        'persit|persist', 'confes|confess', 'wittness|witness', 'threatning|threatening', 'toleraunt|tolerant', 'sturdey|sturdy', 'rotton|rotten', 'rescew|rescue', 'steadey|steady', 'urben|urban'],
      fake: ['overwhelmant', 'neglectify', 'obtainate', 'obligify', 'withdrawant', 'scatterize', 'shrinkate', 'stretchment', 'tremblate', 'graspify',
        'rebuildate', 'persistment', 'confessment', 'witnessant', 'rescuant', 'threatenment', 'ruralify', 'urbanate', 'blandify', 'rottenate']
    },
    extreme: {
      real: ['undertake|emprender|take on', 'bypass|eludir|go around', 'compile|recopilar|collect', 'contradict|contradecir|go against', 'convey|transmitir|communicate', 'deprive|privar|take away from',
        'allude|aludir|refer to', 'distort|distorsionar|twist', 'endorse|respaldar|support', 'enforce|hacer cumplir|impose', 'exploit|explotar|use', 'curb|refrenar|restrain',
        'hinder|obstaculizar|hamper', 'impose|imponer|force on', 'inhibit|inhibir|restrain', 'justify|justificar|defend', 'launch|lanzar|start', 'outweigh|superar en importancia|be worth more than',
        'overlook|pasar por alto|miss', 'pursue|perseguir|chase', 'reinforce|reforzar|strengthen', 'restore|restaurar|repair', 'retain|retener|keep', 'revise|revisar|review',
        'secure|asegurar|obtain', 'shatter|hacer añicos|smash', 'sustain|sostener|maintain', 'unveil|desvelar|reveal', 'vanish|desvanecerse|disappear', 'verify|verificar|check',
        'worsen|empeorar|get worse', 'widespread|extendido|common', 'tangible|tangible|real', 'subtle|sutil|delicate', 'rigid|rígido|stiff', 'radical|radical|extreme',
        'reckless|imprudente|careless', 'resentful|resentido|bitter', 'sceptical|escéptico|doubtful', 'spontaneous|espontáneo|unplanned', 'trivial|trivial|minor', 'versatile|versátil|flexible',
        'vague|impreciso|unclear', 'wary|cauteloso|cautious', 'bestow|otorgar|give', 'resolve|resolver|settle', 'undergo|someterse a|experience', 'withstand|resistir|endure'],
      alike: ['undertaik|undertake', 'bypas|bypass', 'compail|compile', 'contradic|contradict', 'endurse|endorse', 'enforse|enforce', 'impoze|impose', 'inhibbit|inhibit', 'outweight|outweigh', 'persue|pursue',
        'reinforse|reinforce', 'retian|retain', 'revize|revise', 'shater|shatter', 'sustane|sustain', 'unvail|unveil', 'vanich|vanish', 'verfy|verify', 'tangable|tangible', 'spontanious|spontaneous'],
      fake: ['compilate', 'contradictate', 'detectate', 'distortate', 'endorsate', 'enforcate', 'hinderate', 'imposate', 'inhibitate', 'justifate',
        'launchment', 'outweighment', 'overlookate', 'pursuate', 'reinforcate', 'revisate', 'secureate', 'shatterate', 'unveilment', 'exploitate']
    }
  },
  B2: {
    medium: {
      real: ['entrust|confiar|hand over', 'alleviate|aliviar|ease', 'rejoice|regocijarse|celebrate', 'diverge|divergir|split apart', 'harness|aprovechar|exploit', 'aspire|aspirar|aim',
        'assert|afirmar|claim', 'intercept|interceptar|stop and catch', 'maim|mutilar|injure badly', 'manoeuvre|maniobrar|move skilfully', 'obstruct|obstruir|block', 'brittle|quebradizo|fragile',
        'cunning|astuto|sly', 'dwell|habitar|live', 'perpetuate|perpetuar|continue', 'evade|evadir|avoid', 'frail|frágil|weak', 'plunder|saquear|loot',
        'hamper|obstaculizar|hinder', 'procure|conseguir|obtain', 'ransack|saquear|search violently', 'relish|saborear|enjoy', 'replenish|reponer|refill', 'rupture|ruptura|burst',
        'lucrative|lucrativo|profitable', 'merely|meramente|only', 'sever|cortar|cut off', 'negligible|insignificante|tiny', 'trample|pisotear|crush underfoot', 'bequeath|legar|leave in a will',
        'peculiar|peculiar|odd', 'plight|situación difícil|predicament', 'ponder|reflexionar|think about', 'precarious|precario|unstable', 'implore|implorar|beg', 'shrewd|astuto|sharp',
        'reprimand|reprender|scold', 'lament|lamentar|mourn', 'tangle|enredo|knot', 'languish|languidecer|waste away', 'unprecedented|sin precedentes|never seen before', 'fathom|comprender|understand',
        'dismantle|desmantelar|take apart', 'annex|anexar|take over', 'yield|ceder|give way', 'sombre|sombrío|dark and serious', 'gruesome|espeluznante|horrible', 'amass|acumular|gather'],
      alike: ['acountable|accountable', 'alleviete|alleviate', 'apprehensiv|apprehensive', 'aspier|aspire', 'bleek|bleak', 'brittel|brittle', 'cuning|cunning', 'elusiv|elusive', 'grumbel|grumble', 'inadequete|inadequate',
        'intricat|intricate', 'leniant|lenient', 'lucrativ|lucrative', 'mundain|mundane', 'negligable|negligible', 'peculier|peculiar', 'precarius|precarious', 'ruthles|ruthless', 'stagnent|stagnant', 'tranquill|tranquil'],
      fake: ['brolicate', 'spindulous', 'cantorize', 'gleavish', 'sorbulent', 'tantulate', 'velorish', 'quarbulent', 'pontifulous', 'trundulate',
        'glenderous', 'scarmulent', 'brackulate', 'dubiloquent', 'strenuate', 'mulcifluous', 'hormulate', 'flindulent', 'crostible', 'wandulous']
    },
    hard: {
      real: ['bring about|provocar|cause', 'carry out|llevar a cabo|perform', 'come across|toparse con|find by chance', 'fall through|fracasar|fail', 'get away with|salirse con la suya|escape punishment', 'hold back|contener|restrain',
        'look into|investigar|examine', 'pass on|transmitir|hand down', 'pull off|lograr|manage', 'rule out|descartar|exclude', 'stand for|representar|represent', 'step down|renunciar al cargo|resign',
        'sum up|resumir|summarise', 'take over|asumir el control|assume control', 'wear off|desvanecerse|fade', 'weigh up|sopesar|assess', 'draw a conclusion|sacar una conclusión|decide after thinking', 'reach a compromise|llegar a un acuerdo|meet halfway',
        'pose a threat|suponer una amenaza|be dangerous', 'raise awareness|concienciar|inform people', 'meet a deadline|cumplir un plazo|finish on time', 'take responsibility|asumir responsabilidad|accept the blame', 'play a role|desempeñar un papel|contribute', 'face a challenge|enfrentar un desafío|deal with a difficulty',
        'bear in mind|tener presente|remember', 'give rise to|dar lugar a|cause', 'ambivalent|ambivalente|undecided', 'arduous|arduo|exhausting', 'disperse|dispersar|scatter', 'dispel|disipar|drive away',
        'coincide|coincidir|happen together', 'contentious|polémico|controversial', 'detrimental|perjudicial|harmful', 'forfeit|perder (por sanción)|lose', 'exemplify|ejemplificar|illustrate', 'exhaustive|exhaustivo|thorough',
        'hoard|acaparar|stockpile', 'indispensable|imprescindible|essential', 'lucid|lúcido|clear', 'momentous|trascendental|very important', 'profound|profundo|deep', 'impair|perjudicar|weaken',
        'infiltrate|infiltrarse|sneak into', 'rudimentary|rudimentario|basic', 'instigate|instigar|provoke', 'intimidate|intimidar|frighten', 'voluntary|voluntario|optional', 'fundamental|fundamental|basic'],
      alike: ['ambivelent|ambivalent', 'arduos|arduous', 'astut|astute', 'blatent|blatant', 'coincidance|coincidence', 'contensious|contentious', 'detrimentel|detrimental', 'dubius|dubious', 'exemplefy|exemplify', 'exhaustiv|exhaustive',
        'imparcial|impartial', 'lucud|lucid', 'momentus|momentous', 'profond|profound', 'prudant|prudent', 'rudimentry|rudimentary', 'tentitive|tentative', 'unanimus|unanimous', 'voluntery|voluntary', 'fundamentel|fundamental'],
      fake: ['ambivalescent', 'arduate', 'astutify', 'blatantive', 'coincidate', 'contentionate', 'detrimentic', 'exemplate', 'exhaustulate', 'impartify',
        'indispensive', 'lucidify', 'momentate', 'profundate', 'prudentify', 'redundify', 'rudimentive', 'tentativate', 'unanimify', 'voluntify']
    },
    extreme: {
      real: ['acumen|agudeza|shrewdness', 'adversity|adversidad|hardship', 'pacify|apaciguar|calm', 'aloof|distante|distant', 'ardent|ferviente|passionate', 'austere|austero|severe',
        'belittle|menospreciar|put down', 'candour|franqueza|honesty', 'complacent|autocomplaciente|smug', 'condone|tolerar|excuse', 'cynical|cínico|distrustful', 'quell|sofocar|suppress',
        'eloquent|elocuente|well-spoken', 'renounce|renunciar|give up', 'exemplary|ejemplar|perfect as a model', 'repel|repeler|drive back', 'repudiate|repudiar|reject', 'gregarious|sociable|outgoing',
        'impede|impedir|obstruct', 'imminent|inminente|about to happen', 'impeccable|impecable|flawless', 'incessant|incesante|nonstop', 'indignant|indignado|outraged', 'inept|inepto|incompetent',
        'retaliate|tomar represalias|hit back', 'meagre|escaso|scanty', 'revoke|revocar|cancel', 'obscure|oscuro|unclear', 'oblivious|ajeno|unaware', 'ominous|ominoso|threatening',
        'opulent|opulento|luxurious', 'pensive|pensativo|thoughtful', 'placid|plácido|calm', 'poignant|conmovedor|moving', 'pristine|impecable|spotless', 'prodigious|prodigioso|enormous',
        'stifle|sofocar|smother', 'rejuvenate|rejuvenecer|refresh', 'repress|reprimir|suppress', 'resolute|resuelto|determined', 'serene|sereno|peaceful', 'sinister|siniestro|menacing',
        'tarnish|empañar|stain', 'stoic|estoico|uncomplaining', 'subdued|apagado|quiet', 'tenacious|tenaz|persistent', 'transient|transitorio|temporary', 'brazen|descarado|shameless'],
      alike: ['adversety|adversity', 'afluent|affluent', 'ardant|ardent', 'belitle|belittle', 'complaccent|complacent', 'sinical|cynical', 'dwindel|dwindle', 'eloquant|eloquent', 'endevour|endeavour', 'exemplery|exemplary',
        'gregarius|gregarious', 'impead|impede', 'immenent|imminent', 'impecable|impeccable', 'incesant|incessant', 'indignent|indignant', 'lethargick|lethargic', 'mediocer|mediocre', 'oblivius|oblivious', 'ominus|ominous'],
      fake: ['adversitude', 'affluentate', 'aloofity', 'ardentify', 'austerize', 'belittlify', 'candourous', 'complacentic', 'condonate', 'cynicate',
        'dwindlement', 'eloquentate', 'frugalize', 'futilate', 'gregariate', 'impedate', 'imminate', 'impeccate', 'indignulent', 'ineptude']
    }
  },
  C1: {
    medium: {
      real: ['anomaly|anomalía|irregularity', 'axiom|axioma|self-evident truth', 'apportion|repartir|distribute', 'cohort|cohorte|group sharing a trait', 'assimilate|asimilar|absorb', 'bifurcate|bifurcar|fork',
        'compound|agravar|worsen', 'counteract|contrarrestar|offset', 'encapsulate|resumir|sum up', 'curtail|reducir|cut short', 'delegate|delegar|assign', 'epitomise|personificar|typify',
        'impinge|afectar|encroach', 'legitimise|legitimar|justify', 'orchestrate|orquestar|organise', 'tenable|sostenible|defensible','divergent|divergente|differing', 'equilibrium|equilibrio|balance',
        'extrinsic|extrínseco|external', 'foster|fomentar|encourage', 'predicate|basar|base', 'inclined|propenso|likely', 'incorporate|incorporar|include', 'proscribe|proscribir|ban',
        'ramification|ramificación|consequence', 'repercussion|repercusión|knock-on effect', 'solidify|solidificar|harden', 'methodology|metodología|approach', 'conversant|versado|familiar', 'offset|compensar|counterbalance',
        'spearhead|encabezar|lead', 'subsume|subsumir|include', 'perceive|percibir|see', 'peripheral|periférico|outer', 'underscore|subrayar|emphasise', 'coalesce|fusionarse|merge',
        'cogitate|reflexionar|ponder', 'conjecture|conjetura|guess', 'inculcate|inculcar|instil', 'pervade|impregnar|permeate', 'corollary|corolario|natural consequence', 'manifest|manifestar|show',
        'nurture|cultivar|foster', 'reconcile|conciliar|harmonise', 'underlying|subyacente|basic', 'dissipate|disipar|disperse', 'salient|destacado|prominent', 'vindicate|dar la razón a|prove right'],
      alike: ['anomoly|anomaly', 'bais|bias', 'condusive|conducive', 'contingant|contingent', 'corelate|correlate', 'culminat|culminate', 'curtial|curtail', 'deligate|delegate', 'derrive|derive', 'deviat|deviate',
        'diverjent|divergent', 'equilibrum|equilibrium', 'incidance|incidence', 'incorperate|incorporate', 'intrensic|intrinsic', 'latant|latent', 'methodolgy|methodology', 'percieve|perceive', 'proponant|proponent', 'stringant|stringent'],
      fake: ['divergulent', 'extrinsate', 'fosterant', 'incidentious', 'inclinulent', 'incorporant', 'integrulent', 'intrinsulent', 'latentize', 'marginalate',
        'methodulate', 'mutualent', 'paramountize', 'peripherate', 'proponency', 'refutive', 'reiterulent', 'rhetorulate', 'stipulant', 'warrantic']
    },
    hard: {
      real: ['gain momentum|cobrar impulso|speed up', 'draw parallels|establecer paralelismos|compare', 'shed light on|aclarar|clarify', 'pave the way for|allanar el camino para|prepare', 'come to terms with|aceptar|accept', 'in the wake of|a raíz de|after',
        'to a large extent|en gran medida|mostly', 'with regard to|con respecto a|concerning', 'in light of|a la luz de|considering', 'at odds with|en desacuerdo con|in conflict with', 'call into question|poner en duda|doubt', 'take for granted|dar por sentado|assume',
        'bear fruit|dar frutos|succeed', 'hold sway|dominar|prevail', 'run counter to|ir en contra de|contradict', 'play down|restar importancia|minimise', 'clamp down on|reprimir|crack down on', 'phase out|eliminar gradualmente|withdraw',
        'tease out|desentrañar|extract', 'iron out|resolver|settle', 'specious|especioso|misleading', 'tacit|tácito|unspoken', 'servile|servil|submissive', 'alleged|presunto|claimed',
        'arbitrate|arbitrar|mediate', 'apocryphal|apócrifo|of doubtful origin', 'assiduous|asiduo|diligent', 'cursory|somero|hasty', 'bombastic|rimbombante|pompous', 'contrite|contrito|remorseful',
        'exculpate|exculpar|absolve', 'cryptic|críptico|puzzling', 'defer|aplazar|postpone', 'depict|representar|portray', 'discretion|discreción|tact', 'hackneyed|trillado|clichéd',
        'cloying|empalagoso|sickly sweet', 'ersatz|sucedáneo|imitation', 'facetious|burlón|flippant', 'florid|florido|ornate', 'furtive|furtivo|secretive', 'grandiose|pretencioso|pompous',
        'exempt|eximir|excuse', 'prodigal|pródigo|wasteful', 'forge|forjar|create', 'reticent|reticente|reserved', 'gauge|evaluar|measure', 'sullen|hosco|sulky'],
      alike: ['aberation|aberration', 'adjasent|adjacent', 'agregate|aggregate', 'aleged|alleged', 'arbitrat|arbitrate', 'benevolant|benevolent', 'cognative|cognitive', 'concurent|concurrent', 'contrieve|contrive', 'cryptik|cryptic',
        'descretion|discretion', 'dispairity|disparity', 'divulje|divulge', 'elisit|elicit', 'emullate|emulate', 'encompas|encompass', 'excempt|exempt', 'expedit|expedite', 'impetis|impetus', 'guage|gauge'],
      fake: ['aberrulent', 'adjacential', 'aggregulent', 'allegitive', 'arbitrulate', 'attributine', 'benevolate', 'cognitulate', 'concurrulent', 'contendulate',
        'contrivulent', 'crypticate', 'depictulate', 'discretionate', 'disparitate', 'embodiate', 'emulatious', 'ensuant', 'erodulent', 'expeditory']
    },
    extreme: {
      real: ['ostracise|condenar al ostracismo|exclude', 'obdurate|obstinado|stubborn', 'ebullient|exuberante|enthusiastic', 'equanimity|ecuanimidad|composure', 'fastidious|meticuloso|fussy', 'vapid|insulso|insipid',
        'iconoclast|iconoclasta|rebel', 'impervious|impermeable|resistant', 'inexorable|inexorable|unstoppable', 'insidious|insidioso|stealthy', 'intransigent|intransigente|uncompromising', 'laconic|lacónico|terse',
        'tepid|tibio|lukewarm', 'magnanimous|magnánimo|generous', 'chastise|reprender|scold', 'maverick|inconformista|nonconformist', 'squander|derrochar|waste', 'exonerate|exonerar|absolve',
        'nefarious|nefario|wicked', 'obliterate|aniquilar|destroy', 'ostentatious|ostentoso|showy', 'accretion|acreción|gradual growth', 'parsimonious|tacaño|stingy', 'penchant|inclinación|liking',
        'adumbrate|esbozar|outline', 'prescient|presciente|foresighted', 'antediluvian|antediluviano|extremely old', 'avarice|avaricia|greed', 'bilious|bilioso|bad-tempered', 'blandishment|halago|flattery',
        'reclusive|solitario|solitary', 'redolent|evocador|reminiscent', 'sardonic|sardónico|mocking', 'cabal|camarilla|secret clique', 'taciturn|taciturno|reserved', 'trepidation|temor|anxiety',
        'turgid|ampuloso|bloated', 'vacuous|vacuo|empty', 'venerate|venerar|revere', 'conflagration|conflagración|huge fire', 'vitriolic|mordaz|bitter', 'volatile|volátil|unstable',
        'dissemble|disimular|pretend', 'zealous|ferviente|fervent', 'cavil|poner reparos|quibble', 'diatribe|diatriba|tirade', 'dogmatic|dogmático|opinionated', 'elegy|elegía|mournful poem'],
      alike: ['ostrasize|ostracise', 'ebulient|ebullient', 'fastiddious|fastidious', 'impervius|impervious', 'inexorible|inexorable', 'insidous|insidious', 'intransigant|intransigent', 'laconnic|laconic', 'magnaminous|magnanimous', 'maleable|malleable',
        'maverik|maverick', 'myraid|myriad', 'nebulus|nebulous', 'nefarius|nefarious', 'ostentacious|ostentatious', 'pannacea|panacea', 'parsimonius|parsimonious', 'prescent|prescient', 'propitous|propitious', 'quarulous|querulous'],
      fake: ['obduratic', 'ebulliate', 'equanimate', 'fastidiate', 'imperviate', 'inexorate', 'insidulous', 'intransigeate', 'laconicate', 'languidate',
        'malleatic', 'mavericate', 'myriadic', 'nebulacious', 'obliteratic', 'ostentatic', 'panaceate', 'parsimoniate', 'pithate', 'prescientic']
    }
  },
  C2: {
    medium: {
      real: ['wistful|nostálgico|longing', 'wry|irónico|dryly humorous', 'ambivalence|ambivalencia|mixed feelings', 'zenith|cenit|peak', 'apathy|apatía|indifference', 'vestige|vestigio|trace',
        'vilify|vilipendiar|slander', 'austerity|austeridad|severity', 'bastion|baluarte|stronghold', 'virulent|virulento|extremely harmful', 'voracious|voraz|greedy', 'vacillate|vacilar|waver',
        'upbraid|reprender|scold', 'catharsis|catarsis|emotional release', 'tantalise|tentar|tease', 'surreptitious|subrepticio|secret', 'succinct|conciso|brief', 'sublime|sublime|awe-inspiring',
        'convoluted|enrevesado|overcomplicated', 'squalid|sórdido|filthy', 'rescind|rescindir|revoke', 'reprehensible|reprobable|blameworthy', 'pious|piadoso|devout', 'phlegmatic|flemático|calm',
        'paragon|dechado|model', 'paltry|mísero|meagre', 'eclectic|ecléctico|varied', 'odious|odioso|hateful', 'mercenary|mercenario|money-driven', 'gratuitous|injustificado|unjustified',
        'fallacy|falacia|false belief', 'fervent|ferviente|passionate', 'glib|de labia fácil|slick', 'flagrant|flagrante|blatant', 'enmity|enemistad|hostility', 'ebb|menguar|recede',
        'dogged|tenaz|persistent', 'inundate|inundar|flood', 'irascible|irascible|irritable', 'lethargy|letargo|sluggishness', 'decorum|decoro|propriety', 'debacle|debacle|fiasco',
        'nadir|punto más bajo|lowest point', 'censure|censurar|criticise', 'auspicious|auspicioso|promising', 'acquit|absolver|clear', 'tirade|diatriba|angry rant', 'torpor|sopor|sluggish inactivity'],
      alike: ['acrimoney|acrimony', 'alacrety|alacrity', 'anacronism|anachronism', 'apaty|apathy', 'arkane|arcane', 'asuage|assuage', 'austarity|austerity', 'bastien|bastion', 'belicose|bellicose', 'burgon|burgeon',
        'capricius|capricious', 'castagate|castigate', 'catharsys|catharsis', 'circumspec|circumspect', 'clandestin|clandestine', 'colloqial|colloquial', 'concommitant|concomitant', 'convaluted|convoluted', 'deleterius|deleterious', 'denigrat|denigrate'],
      fake: ['acrimonate', 'alacritude', 'anachronate', 'apathicate', 'arcanify', 'assuagent', 'austeritude', 'bastionate', 'bellicosate', 'burgeonate',
        'capriciate', 'castigant', 'catharsate', 'circumspicate', 'clandestinate', 'colloquiate', 'concomitate', 'convolutate', 'deleteriate', 'denigratic']
    },
    hard: {
      real: ['a double-edged sword|arma de doble filo|something with good and bad effects', 'the tip of the iceberg|la punta del iceberg|only a small visible part', 'a vicious circle|círculo vicioso|a self-repeating problem', 'a foregone conclusion|resultado previsible|certain outcome', 'the lesser of two evils|el mal menor|less bad option', 'a tall order|tarea muy difícil|hard demand',
        'beyond the pale|inaceptable|outrageous', 'a pyrrhic victory|victoria pírrica|win at too great a cost', 'an Achilles heel|talón de Aquiles|weak spot', 'a red herring|pista falsa|misleading clue', 'cast aspersions on|desprestigiar|slander', 'rest on your laurels|dormirse en los laureles|be complacent',
        'turn a blind eye|hacer la vista gorda|ignore on purpose', 'toe the line|acatar las normas|conform', 'bite the bullet|apretar los dientes|endure', 'throw down the gauntlet|lanzar un desafío|challenge', 'steal a march on|adelantarse a|get ahead of', 'fly in the face of|desafiar|contradict',
        'tread a fine line|andar en la cuerda floja|balance carefully', 'sit on the fence|no tomar partido|stay neutral', 'in the throes of|en medio de|in the middle of', 'at the behest of|a instancias de|at the order of', 'to the detriment of|en detrimento de|harming', 'sine qua non|condición indispensable|essential requirement',
        'de facto|de hecho|in practice', 'status quo|statu quo|existing state of affairs', 'harangue|arengar|lecture', 'insipid|insípido|bland', 'inure|acostumbrar|harden', 'invective|invectiva|abuse',
        'mawkish|empalagoso|sentimental', 'nonplussed|perplejo|baffled', 'officious|entrometido|meddlesome', 'plaintive|lastimero|mournful', 'platitude|lugar común|cliché', 'puerile|pueril|childish',
        'punctilious|puntilloso|meticulous', 'recant|retractarse|retract', 'effervescent|efervescente|bubbly', 'abstemious|abstemio|moderate', 'arboreal|arbóreo|living in trees', 'cavort|retozar|frolic',
        'harbinger|presagio|omen', 'panacea|panacea|cure-all', 'pithy|conciso y sustancioso|terse', 'caustic|cáustico|biting', 'countenance|tolerar|tolerate', 'axiomatic|axiomático|self-evident'],
      alike: ['abjer|abjure', 'abrogat|abrogate', 'admonnish|admonish', 'adulasion|adulation', 'anathma|anathema', 'aposite|apposite', 'bequile|beguile', 'chicanary|chicanery', 'countenence|countenance', 'demmur|demur',
        'enervat|enervate', 'evanescant|evanescent', 'fulsom|fulsome', 'gainsey|gainsay', 'jermane|germane', 'inimicle|inimical', 'laudible|laudable', 'obveate|obviate', 'defacto|de facto', 'staus quo|status quo'],
      fake: ['abrogulent', 'acerbulate', 'admonitary', 'adulatious', 'anathemate', 'apposulate', 'axiomulent', 'beguilant', 'caustulate', 'chicanulent',
        'countenancy', 'demurulate', 'enervulent', 'evanescate', 'fulsomate', 'gainsayant', 'germanulent', 'inimicate', 'laudulate', 'obviulent']
    },
    extreme: {
      real: ['eschew|evitar|shun', 'onerous|oneroso|burdensome', 'redress|reparar|put right', 'cacophony|cacofonía|harsh din', 'subjugate|subyugar|conquer', 'vanquish|vencer|defeat',
        'forbearance|indulgencia|patience', 'largesse|generosidad|bounty', 'perfidy|perfidia|treachery', 'epitome|epítome|perfect example', 'insurgent|insurgente|rebel', 'epigone|epígono|imitator',
        'farrago|fárrago|jumble', 'lacuna|laguna|gap', 'palimpsest|palimpsesto|reused manuscript', 'peccadillo|falta leve|minor sin', 'perspicacity|perspicacia|insight', 'portmanteau|palabra baúl|blended word',
        'equipoise|equilibrio|balance', 'evince|manifestar|show', 'feckless|irresponsable|useless', 'dyspeptic|malhumorado|irritable', 'immutable|inmutable|unchangeable', 'contretemps|contratiempo|mishap',
        'acolyte|acólito|follower', 'hortatory|exhortativo|urging', 'jejune|insulso|dull', 'leitmotif|leitmotiv|recurring theme', 'paean|himno de alabanza|song of praise', 'plebeian|plebeyo|common',
        'misanthrope|misántropo|people-hater', 'moribund|moribundo|dying', 'mountebank|charlatán|fraud', 'nugatory|inútil|worthless', 'sinuous|sinuoso|winding', 'unfetter|liberar|set free',
        'oxymoron|oxímoron|contradiction in terms', 'panoply|panoplia|impressive array', 'scion|vástago|descendant', 'penurious|indigente|poor', 'zealotry|fanatismo|fanaticism', 'recrudescence|recrudecimiento|resurgence',
        'sophistry|sofistería|false reasoning', 'litany|letanía|long list', 'tangential|tangencial|only slightly relevant', 'travesty|parodia|mockery', 'umbrage|resentimiento|offence', 'zeitgeist|espíritu de la época|spirit of the age'],
      alike: ['sanguin|sanguine', 'atavastic|atavistic', 'bucollic|bucolic', 'cacofony|cacophony', 'calumy|calumny', 'chimerycal|chimerical', 'crepusculer|crepuscular', 'diaphenous|diaphanous', 'dilitory|dilatory', 'efrontery|effrontery',
        'equipoize|equipoise', 'exigant|exigent', 'feckles|feckless', 'halcion|halcyon', 'imbrolio|imbroglio', 'lachrimose|lachrymose', 'maudlen|maudlin', 'mellifluos|mellifluous', 'moribound|moribund', 'supercillious|supercilious'],
      fake: ['atavistate', 'bucolitude', 'cacophonity', 'captiousity', 'chimerity', 'crepuscence', 'diaphanity', 'dilatorious', 'effetude', 'effronterous',
        'equipoisance', 'evincitude', 'exigentry', 'fatuitude', 'fecklessity', 'fractiousity', 'halcyonic', 'histrionate', 'imbrogliate', 'immutency']
    }
  }
};
