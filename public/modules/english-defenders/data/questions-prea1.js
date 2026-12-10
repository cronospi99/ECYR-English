// GENERADO por scripts/sync-defenders-prea1.mjs desde src/features/defenders/legacy/data/questions-prea1.ts — no editar a mano.
// Banco de preguntas Nivel Pre-A1 — Language Defenders / English Defenders
// Clave: "unidad-clase" (orden de foundations-prea1.json). Formato: q=pregunta, o=3 opciones, a=índice correcto (base 0), why=explicación.
// Q() solo construye el objeto {q, o, a, why}.
const Q = (q, o, a, why) => ({ q, o, a, why });

export const QUESTIONS_PREA1 = {
 // ===== 1-1 The Alphabet =====
 "1-1": [
  Q(`A, B, ____, D.`, [`C`,`E`,`G`], 0, `El orden es A, B, C, D.`),
  Q(`E, F, ____, H.`, [`I`,`G`,`D`], 1, `Después de F viene G.`),
  Q(`M, N, ____, P.`, [`O`,`Q`,`L`], 0, `Entre N y P está la O.`),
  Q(`S, T, ____, V.`, [`W`,`U`,`R`], 1, `Entre T y V está la U.`),
  Q(`X, Y, ____.`, [`V`,`W`,`Z`], 2, `La última letra es Z.`),
  // 1-1 #6-10
  Q(`Which letter is a vowel?`, [`B`,`E`,`T`], 1, `Las vocales son A, E, I, O, U.`),
  Q(`Pick the vowel.`, [`D`,`S`,`U`], 2, `U es una vocal.`),
  Q(`Vowels: A, ____, I, O, U.`, [`E`,`H`,`L`], 0, `Las vocales en orden: A, E, I, O, U.`),
  Q(`Which one is a consonant?`, [`A`,`R`,`I`], 1, `R es consonante; A e I son vocales.`),
  Q(`Pick the consonant.`, [`O`,`U`,`P`], 2, `P es consonante; O y U son vocales.`),
  // 11-15
  Q(`The letter after C is ____.`, [`B`,`D`,`E`], 1, `Después de C viene D.`),
  Q(`The letter after J is ____.`, [`K`,`I`,`L`], 0, `Después de J viene K.`),
  Q(`The letter before H is ____.`, [`I`,`G`,`F`], 1, `Antes de H está G.`),
  Q(`The letter before Z is ____.`, [`X`,`A`,`Y`], 2, `Antes de Z está Y.`),
  Q(`How many letters are in the alphabet?`, [`16`,`26`,`36`], 1, `El alfabeto en inglés tiene 26 letras.`),
  // 16-20
  Q(`The capital letter for "d" is ____.`, [`B`,`D`,`P`], 1, `La mayúscula de d es D.`),
  Q(`The capital letter for "g" is ____.`, [`G`,`Q`,`C`], 0, `La mayúscula de g es G.`),
  Q(`The small letter for "R" is ____.`, [`n`,`r`,`p`], 1, `La minúscula de R es r.`),
  Q(`The small letter for "T" is ____.`, [`t`,`l`,`f`], 0, `La minúscula de T es t.`),
  Q(`The small letter for "H" is ____.`, [`n`,`b`,`h`], 2, `La minúscula de H es h.`),
  // 21-25
  Q(`It sounds like "bee": ____.`, [`B`,`D`,`P`], 0, `La letra B se pronuncia "bi".`),
  Q(`It sounds like "sea": ____.`, [`C`,`Z`,`S`], 0, `La letra C se pronuncia "si".`),
  Q(`It sounds like "why": ____.`, [`Y`,`I`,`U`], 0, `La letra Y se pronuncia "uai".`),
  Q(`It sounds like "you": ____.`, [`Q`,`U`,`W`], 1, `La letra U se pronuncia "iu".`),
  Q(`It sounds like "eye": ____.`, [`A`,`I`,`E`], 1, `La letra I se pronuncia "ai".`),
  // 26-30
  Q(`It sounds like "oh": ____.`, [`O`,`L`,`Q`], 0, `La letra O se pronuncia "ou".`),
  Q(`It sounds like "tea": ____.`, [`D`,`P`,`T`], 2, `La letra T se pronuncia "ti".`),
  Q(`It sounds like "jay": ____.`, [`K`,`J`,`G`], 1, `La letra J se pronuncia "yei".`),
  Q(`The first letter of "apple" is ____.`, [`A`,`P`,`E`], 0, `Apple empieza con A.`),
  Q(`The first letter of "dog" is ____.`, [`G`,`D`,`O`], 1, `Dog empieza con D.`),
  // 31-35
  Q(`The first letter of "cat" is ____.`, [`K`,`T`,`C`], 2, `Cat empieza con C.`),
  Q(`The first letter of "book" is ____.`, [`B`,`D`,`K`], 0, `Book empieza con B.`),
  Q(`The last letter of "sun" is ____.`, [`S`,`U`,`N`], 2, `Sun termina con N.`),
  Q(`The last letter of "pen" is ____.`, [`N`,`P`,`E`], 0, `Pen termina con N.`),
  Q(`The last letter of "bag" is ____.`, [`B`,`G`,`A`], 1, `Bag termina con G.`),
  // 36-40
  Q(`Which word starts with B?`, [`book`,`pen`,`cat`], 0, `Book empieza con B.`),
  Q(`Which word starts with S?`, [`bag`,`sun`,`dog`], 1, `Sun empieza con S.`),
  Q(`Which word starts with M?`, [`hat`,`pig`,`mom`], 2, `Mom empieza con M.`),
  Q(`Which word ends with T?`, [`cat`,`dog`,`bus`], 0, `Cat termina con T.`),
  Q(`Which word ends with G?`, [`pen`,`pig`,`cup`], 1, `Pig termina con G.`),
  // 41-45
  Q(`Which word has the letter Z?`, [`zoo`,`car`,`sun`], 0, `Zoo tiene la letra Z.`),
  Q(`The alphabet has five ____.`, [`vowels`,`numbers`,`colors`], 0, `Hay cinco vocales: A, E, I, O, U.`),
  Q(`A, B, C, D: these are ____.`, [`numbers`,`letters`,`words`], 1, `A, B, C, D son letras.`),
  Q(`What comes first in the alphabet?`, [`Z`,`A`,`M`], 1, `La primera letra es A.`),
  Q(`What comes last in the alphabet?`, [`Z`,`A`,`M`], 0, `La última letra es Z.`),
 ],

 // ===== 1-2 Greetings & Goodbyes =====
 "1-2": [
  Q(`Hello! — ____!`, [`Hi`,`Bye`,`Sorry`], 0, `Se responde a "Hello" con "Hi" o "Hello".`),
  Q(`Good morning! — Good ____!`, [`night`,`morning`,`afternoon`], 1, `Se responde igual: "Good morning".`),
  Q(`____ morning, Ms. Lee!`, [`Good`,`Well`,`Nice`], 0, `El saludo es "Good morning".`),
  Q(`Good ____, class! (3 p.m.)`, [`morning`,`afternoon`,`night`], 1, `A las 3 p.m. se dice "Good afternoon".`),
  Q(`Good ____, Mom! (bedtime)`, [`morning`,`night`,`afternoon`], 1, `Para ir a dormir se dice "Good night".`),
  // 6-10
  Q(`Good ____! (7 p.m.)`, [`morning`,`afternoon`,`evening`], 2, `En la tarde-noche se dice "Good evening".`),
  Q(`How are you? — I'm ____, thanks.`, [`fine`,`Tom`,`nine`], 0, `"I'm fine" responde a "How are you?".`),
  Q(`How are you? — ____, thank you.`, [`Fine`,`Bye`,`Hello`], 0, `"Fine, thank you" es una respuesta correcta.`),
  Q(`Nice to ____ you.`, [`meet`,`run`,`eat`], 0, `Al conocer a alguien: "Nice to meet you".`),
  Q(`Nice to meet you. — Nice to meet you, ____.`, [`too`,`two`,`to`], 0, `"Too" significa "también".`),
  // 11-15
  Q(`Thank you! — You're ____.`, [`welcome`,`please`,`sorry`], 0, `Respuesta a gracias: "You're welcome".`),
  Q(`Sorry! — That's ____.`, [`okay`,`hello`,`morning`], 0, `Respuesta a una disculpa: "That's okay".`),
  Q(`Bye! — ____!`, [`Goodbye`,`Good morning`,`Nice to meet you`], 0, `Se responde a "Bye" con "Goodbye" o "Bye".`),
  Q(`See you ____!`, [`tomorrow`,`morning`,`hello`], 0, `"See you tomorrow" = nos vemos mañana.`),
  Q(`Can I have some water, ____?`, [`please`,`hello`,`bye`], 0, `"Please" se usa para pedir con cortesía.`),
  // 16-20
  Q(`"Hi" is the same as ____.`, [`Hello`,`Bye`,`Sorry`], 0, `"Hi" y "Hello" son saludos.`),
  Q(`"Bye" is the same as ____.`, [`Hello`,`Goodbye`,`Hi`], 1, `"Bye" y "Goodbye" son despedidas.`),
  Q(`What's your name? — ____ Sam.`, [`I'm`,`You're`,`He's`], 0, `Para decir tu nombre: "I'm Sam".`),
  Q(`My ____ is Ana.`, [`name`,`nice`,`fine`], 0, `"My name is..." = me llamo...`),
  Q(`What's your ____?`, [`name`,`fine`,`bye`], 0, `"What's your name?" pregunta el nombre.`),
  // 21-25
  Q(`Hello, I'm Tom. What's ____ name?`, [`your`,`you`,`yours`], 0, `Antes de un sustantivo se usa "your".`),
  Q(`I'm Lucy. — Hi, Lucy. I'm ____.`, [`Ben`,`goodbye`,`please`], 0, `Se responde con tu nombre: "I'm Ben".`),
  Q(`Good night! — Good ____!`, [`morning`,`night`,`hello`], 1, `Se responde igual: "Good night".`),
  Q(`Bye! Have a nice ____!`, [`day`,`name`,`book`], 0, `"Have a nice day" = que tengas un buen día.`),
  Q(`Hello! How ____ you?`, [`are`,`is`,`am`], 0, `Con "you" se usa "are".`),
  // 26-30
  Q(`Hi! How are you? — Great, ____!`, [`thanks`,`sorry`,`bye`], 0, `"Great, thanks!" es una respuesta natural.`),
  Q(`Excuse ____, where is the bus stop?`, [`me`,`I`,`my`], 0, `"Excuse me" = disculpe.`),
  Q(`I'm ____. I'm late.`, [`sorry`,`fine`,`hello`], 0, `"I'm sorry" = lo siento.`),
  Q(`____ to meet you.`, [`Nice`,`Name`,`Nine`], 0, `La expresión correcta es "Nice to meet you".`),
  Q(`In the morning I say "Good ____."`, [`night`,`morning`,`evening`], 1, `En la mañana se dice "Good morning".`),
  // 31-35
  Q(`When you leave, you say "____."`, [`Goodbye`,`Hello`,`Good morning`], 0, `Al irte dices "Goodbye".`),
  Q(`When you meet a friend, you say "____."`, [`Hi`,`Bye`,`Good night`], 0, `Al encontrar a un amigo dices "Hi".`),
  Q(`Thank ____!`, [`you`,`your`,`name`], 0, `"Thank you" = gracias.`),
  Q(`Hello, ____ Brown.`, [`Mr.`,`Please`,`Bye`], 0, `"Mr." se usa antes del apellido de un hombre.`),
  Q(`Hi, I'm Ben. — ____ meet you, Ben.`, [`Nice to`,`Nice`,`To nice`], 0, `La frase completa es "Nice to meet you".`),
  // 36-40
  Q(`See you ____, friends!`, [`later`,`name`,`fine`], 0, `"See you later" = hasta luego.`),
  Q(`Good ____! (9 a.m.)`, [`morning`,`evening`,`night`], 0, `A las 9 a.m. se dice "Good morning".`),
  Q(`Good ____! (4 p.m.)`, [`night`,`afternoon`,`morning`], 1, `A las 4 p.m. se dice "Good afternoon".`),
  Q(`I'm fine. ____ you?`, [`And`,`Or`,`But`], 0, `"And you?" = ¿y tú?`),
  Q(`Hi! ____ you? — Fine, thanks.`, [`How are`,`Who are`,`Where are`], 0, `"How are you?" pregunta cómo estás.`),
  // 41-45
  Q(`Welcome ____ my class!`, [`to`,`in`,`at`], 0, `Se dice "Welcome to".`),
  Q(`Thanks! = Thank ____.`, [`you`,`me`,`it`], 0, `"Thanks" y "Thank you" significan lo mismo.`),
  Q(`Thank you very ____!`, [`much`,`many`,`name`], 0, `"Thank you very much" = muchas gracias.`),
  Q(`Hello! My name ____ Pat.`, [`is`,`are`,`am`], 0, `Con "name" (singular) se usa "is".`),
  Q(`Nice to meet you! I ____ Mia.`, [`am`,`is`,`are`], 0, `Con "I" se usa "am".`),
 ],

 // ===== 2-1 Verb To Be =====
 "2-1": [
  Q(`I ____ Ana.`, [`am`,`is`,`are`], 0, `Con "I" se usa "am".`),
  Q(`She ____ my sister.`, [`am`,`is`,`are`], 1, `Con "she" se usa "is".`),
  Q(`We ____ friends.`, [`is`,`am`,`are`], 2, `Con "we" se usa "are".`),
  Q(`He ____ a student.`, [`is`,`are`,`am`], 0, `Con "he" se usa "is".`),
  Q(`They ____ at school.`, [`is`,`are`,`am`], 1, `Con "they" se usa "are".`),
  // 6-10
  Q(`You ____ my friend.`, [`am`,`is`,`are`], 2, `Con "you" se usa "are".`),
  Q(`It ____ a dog.`, [`is`,`are`,`am`], 0, `Con "it" se usa "is".`),
  Q(`The cats ____ small.`, [`is`,`am`,`are`], 2, `"The cats" es plural: "are".`),
  Q(`The book ____ red.`, [`are`,`is`,`am`], 1, `"The book" es singular: "is".`),
  Q(`My mom ____ at home.`, [`is`,`are`,`am`], 0, `"My mom" es singular: "is".`),
  // 11-15
  Q(`Tom and Ben ____ boys.`, [`is`,`am`,`are`], 2, `Dos personas: plural, "are".`),
  Q(`I ____ ten years old.`, [`are`,`am`,`is`], 1, `Con "I" se usa "am".`),
  Q(`"I'm" = I ____.`, [`am`,`is`,`are`], 0, `I'm es la contracción de "I am".`),
  Q(`"She's" = She ____.`, [`is`,`am`,`are`], 0, `She's es la contracción de "she is".`),
  Q(`"They're" = They ____.`, [`is`,`are`,`am`], 1, `They're es la contracción de "they are".`),
  // 16-20
  Q(`"We're" = We ____.`, [`is`,`am`,`are`], 2, `We're es la contracción de "we are".`),
  Q(`"He's" = He ____.`, [`are`,`is`,`am`], 1, `He's es la contracción de "he is".`),
  Q(`I ____ not tall.`, [`am`,`is`,`are`], 0, `Con "I" se usa "am not".`),
  Q(`She is ____ a nurse.`, [`not`,`no`,`don't`], 0, `La negación de "be" es "is not".`),
  Q(`We ____ tired.`, [`aren't`,`isn't`,`am not`], 0, `Con "we" la forma negativa es "aren't".`),
  // 21-25
  Q(`It ____ big. It is small.`, [`isn't`,`aren't`,`am not`], 0, `Con "it" la forma negativa es "isn't".`),
  Q(`They ____ at home. They are out.`, [`aren't`,`isn't`,`am not`], 0, `Con "they" la forma negativa es "aren't".`),
  Q(`I ____ hungry.`, [`am not`,`is not`,`are not`], 0, `Con "I" se usa "am not" (I'm not).`),
  Q(`____ you a student?`, [`Are`,`Is`,`Am`], 0, `Con "you" la pregunta empieza con "Are".`),
  Q(`____ he your friend?`, [`Are`,`Am`,`Is`], 2, `Con "he" la pregunta empieza con "Is".`),
  // 26-30
  Q(`____ I late?`, [`Is`,`Am`,`Are`], 1, `Con "I" la pregunta empieza con "Am".`),
  Q(`____ they teachers?`, [`Is`,`Are`,`Am`], 1, `Con "they" la pregunta empieza con "Are".`),
  Q(`____ she a doctor?`, [`Is`,`Are`,`Am`], 0, `Con "she" la pregunta empieza con "Is".`),
  Q(`____ it a cat?`, [`Are`,`Am`,`Is`], 2, `Con "it" la pregunta empieza con "Is".`),
  Q(`Is Tom ten? — Yes, he ____.`, [`is`,`are`,`am`], 0, `Respuesta corta: "Yes, he is."`),
  // 31-35
  Q(`Are you OK? — Yes, I ____.`, [`am`,`is`,`are`], 0, `Respuesta corta: "Yes, I am."`),
  Q(`Are they here? — No, they ____.`, [`isn't`,`aren't`,`am not`], 1, `Respuesta corta: "No, they aren't."`),
  Q(`Is it a pen? — No, it ____.`, [`aren't`,`isn't`,`am not`], 1, `Respuesta corta: "No, it isn't."`),
  Q(`Where ____ you?`, [`is`,`are`,`am`], 1, `Con "you" se usa "are".`),
  Q(`How old ____ he?`, [`are`,`am`,`is`], 2, `Con "he" se usa "is".`),
  // 36-40
  Q(`Who ____ she?`, [`is`,`are`,`am`], 0, `Con "she" se usa "is".`),
  Q(`What ____ this?`, [`are`,`is`,`am`], 1, `Con "this" (singular) se usa "is".`),
  Q(`I ____ happy today.`, [`is`,`am`,`are`], 1, `Con "I" se usa "am".`),
  Q(`My friends ____ nice.`, [`is`,`are`,`am`], 1, `"My friends" es plural: "are".`),
  Q(`The boy ____ tall.`, [`is`,`are`,`am`], 0, `"The boy" es singular: "is".`),
  // 41-45
  Q(`The girls ____ in class.`, [`is`,`am`,`are`], 2, `"The girls" es plural: "are".`),
  Q(`Ana and I ____ friends.`, [`are`,`is`,`am`], 0, `"Ana and I" = we: "are".`),
  Q(`My mom and dad ____ happy.`, [`is`,`am`,`are`], 2, `Dos personas: plural, "are".`),
  Q(`The dog ____ in the box.`, [`are`,`is`,`am`], 1, `"The dog" es singular: "is".`),
  Q(`Is she Ana? — Yes, she ____.`, [`is`,`am`,`are`], 0, `Respuesta corta: "Yes, she is."`),
 ],

 // ===== 2-2 Possessive Adjectives & Pronouns =====
 "2-2": [
  Q(`I have a cat. ____ cat is black.`, [`My`,`Me`,`Mine`], 0, `Con "I" el adjetivo posesivo es "my".`),
  Q(`You have a bag. ____ bag is blue.`, [`You`,`Your`,`Yours`], 1, `Con "you" el adjetivo posesivo es "your".`),
  Q(`Tom has a ball. ____ ball is red.`, [`Her`,`His`,`Their`], 1, `Tom es hombre: "his".`),
  Q(`Ana has a hat. ____ hat is pink.`, [`Her`,`His`,`Our`], 0, `Ana es mujer: "her".`),
  Q(`We have a house. ____ house is big.`, [`Their`,`Our`,`Her`], 1, `Con "we" el posesivo es "our".`),
  // 6-10
  Q(`They have a dog. ____ dog is old.`, [`Their`,`Our`,`His`], 0, `Con "they" el posesivo es "their".`),
  Q(`The dog has a toy. ____ toy is new.`, [`Our`,`Its`,`Their`], 1, `Para un animal u objeto se usa "its".`),
  Q(`This is ____ pen. (I)`, [`my`,`me`,`I`], 0, `Antes de un sustantivo se usa "my".`),
  Q(`Is this ____ book? (you)`, [`you`,`your`,`yours`], 1, `Antes de un sustantivo se usa "your".`),
  Q(`He loves ____ mom. (he)`, [`her`,`his`,`he`], 1, `Con "he" el posesivo es "his".`),
  // 11-15
  Q(`She loves ____ dad. (she)`, [`his`,`she`,`her`], 2, `Con "she" el posesivo es "her".`),
  Q(`We love ____ teacher. (we)`, [`our`,`we`,`us`], 0, `Con "we" el posesivo es "our".`),
  Q(`They love ____ school. (they)`, [`they`,`their`,`them`], 1, `Con "they" el posesivo es "their".`),
  Q(`The bag is mine. It is ____ bag.`, [`my`,`me`,`mine`], 0, `Antes del sustantivo va "my", no "mine".`),
  Q(`This pen is ____. (my pen)`, [`my`,`mine`,`me`], 1, `Sin sustantivo después se usa "mine".`),
  // 16-20
  Q(`That book is ____. (your book)`, [`you`,`your`,`yours`], 2, `Sin sustantivo después se usa "yours".`),
  Q(`The hat is ____. (he)`, [`he`,`him`,`his`], 2, `"His" funciona antes de un sustantivo y solo.`),
  Q(`The bag is ____. (her bag)`, [`hers`,`she`,`her`], 0, `Sin sustantivo después se usa "hers".`),
  Q(`The house is ____. (our house)`, [`we`,`ours`,`our`], 1, `Sin sustantivo después se usa "ours".`),
  Q(`The car is ____. (their car)`, [`theirs`,`they`,`their`], 0, `Sin sustantivo después se usa "theirs".`),
  // 21-25
  Q(`Is this your pen? — Yes, it's ____.`, [`my`,`mine`,`me`], 1, `Sin sustantivo después se usa "mine".`),
  Q(`Is that her bag? — Yes, it's ____.`, [`hers`,`she`,`her`], 0, `Sin sustantivo después se usa "hers".`),
  Q(`Is this his book? — No, it's not ____.`, [`he`,`him`,`his`], 2, `"His" sirve como adjetivo y como pronombre.`),
  Q(`Whose bag is it? — It's ____.`, [`I`,`my`,`mine`], 2, `Sin sustantivo después se usa "mine".`),
  Q(`This is Ben and ____ sister.`, [`he`,`his`,`him`], 1, `Antes de un sustantivo se usa "his".`),
  // 26-30
  Q(`What is ____ name? (you)`, [`you`,`your`,`yours`], 1, `Antes de un sustantivo se usa "your".`),
  Q(`Hi! ____ name is Sam. (I)`, [`Me`,`My`,`Mine`], 1, `Antes de un sustantivo se usa "my".`),
  Q(`____ eyes are brown. (she)`, [`She`,`Her`,`Hers`], 1, `Antes de un sustantivo se usa "her".`),
  Q(`____ hair is black. (he)`, [`He`,`Him`,`His`], 2, `Antes de un sustantivo se usa "his".`),
  Q(`The kids have ____ bags. (they)`, [`their`,`they`,`theirs`], 0, `Antes de un sustantivo se usa "their".`),
  // 31-35
  Q(`We open ____ books. (we)`, [`we`,`our`,`ours`], 1, `Antes de un sustantivo se usa "our".`),
  Q(`I wash ____ hands. (I)`, [`my`,`mine`,`I`], 0, `Antes de un sustantivo se usa "my".`),
  Q(`You wash ____ hands. (you)`, [`yours`,`you`,`your`], 2, `Antes de un sustantivo se usa "your".`),
  Q(`Ana and Tom, is this ____ room?`, [`you`,`your`,`yours`], 1, `Antes de un sustantivo se usa "your".`),
  Q(`Ben is ____ brother.`, [`I`,`me`,`my`], 2, `"My brother" = mi hermano.`),
  // 36-40
  Q(`The cat is eating ____ food.`, [`its`,`it`,`it's`], 0, `"Its" (sin apóstrofo) es el posesivo de "it".`),
  Q(`Is this pen yours? — No, ____ is blue.`, [`my`,`mine`,`me`], 1, `Sin sustantivo después se usa "mine".`),
  Q(`Your bag is red. ____ is green. (my bag)`, [`Mine`,`My`,`Me`], 0, `Sin sustantivo después se usa "mine".`),
  Q(`This is her pen and that is ____. (Tom)`, [`he`,`his`,`him`], 1, `"His" también se usa solo.`),
  Q(`Their house is big. ____ is small. (our house)`, [`Ours`,`Our`,`We`], 0, `Sin sustantivo después se usa "ours".`),
  // 41-45
  Q(`These shoes are not mine. They are ____. (your shoes)`, [`you`,`your`,`yours`], 2, `Sin sustantivo después se usa "yours".`),
  Q(`Is the red pen ____? (it is Ana's)`, [`she`,`her`,`hers`], 2, `Sin sustantivo después se usa "hers".`),
  Q(`That is not my phone. It is ____. (Tom's)`, [`he`,`him`,`his`], 2, `Sin sustantivo después se usa "his".`),
  Q(`Look! ____ bag is open. (the girl's)`, [`Her`,`She`,`Hers`], 0, `Antes de un sustantivo se usa "her".`),
  Q(`The kids and ____ teacher are here.`, [`they`,`their`,`them`], 1, `Antes de un sustantivo se usa "their".`),
 ],

 // ===== 3-1 Cardinal & Ordinal Numbers =====
 "3-1": [
  Q(`One, two, ____, four.`, [`five`,`three`,`six`], 1, `Después de two viene three.`),
  Q(`Five, six, ____, eight.`, [`seven`,`nine`,`ten`], 0, `Entre six y eight está seven.`),
  Q(`Eight, nine, ____, eleven.`, [`seven`,`ten`,`twelve`], 1, `Entre nine y eleven está ten.`),
  Q(`Ten, twenty, ____, forty.`, [`fifty`,`thirty`,`twelve`], 1, `Después de twenty viene thirty.`),
  Q(`Two, four, six, ____.`, [`seven`,`nine`,`eight`], 2, `Se cuenta de dos en dos: eight.`),
  // 6-10
  Q(`Which is "7"?`, [`six`,`seven`,`eleven`], 1, `7 se escribe seven.`),
  Q(`Which is "12"?`, [`twelve`,`twenty`,`two`], 0, `12 se escribe twelve.`),
  Q(`Which is "20"?`, [`two`,`twelve`,`twenty`], 2, `20 se escribe twenty.`),
  Q(`Which is "15"?`, [`fifty`,`fifteen`,`five`], 1, `15 se escribe fifteen.`),
  Q(`Which is "30"?`, [`thirty`,`thirteen`,`three`], 0, `30 se escribe thirty.`),
  // 11-15
  Q(`Which is "14"?`, [`forty`,`four`,`fourteen`], 2, `14 se escribe fourteen.`),
  Q(`Which is "9"?`, [`nine`,`nineteen`,`ninety`], 0, `9 se escribe nine.`),
  Q(`Which is "100"?`, [`ten`,`one hundred`,`one thousand`], 1, `100 se escribe one hundred.`),
  Q(`three = ____`, [`2`,`3`,`13`], 1, `Three es 3.`),
  Q(`six = ____`, [`5`,`7`,`6`], 2, `Six es 6.`),
  // 16-20
  Q(`eleven = ____`, [`11`,`1`,`10`], 0, `Eleven es 11.`),
  Q(`thirteen = ____`, [`30`,`3`,`13`], 2, `Thirteen es 13; thirty es 30.`),
  Q(`forty = ____`, [`14`,`40`,`4`], 1, `Forty es 40; fourteen es 14.`),
  Q(`eighteen = ____`, [`18`,`80`,`8`], 0, `Eighteen es 18; eighty es 80.`),
  Q(`fifty = ____`, [`15`,`5`,`50`], 2, `Fifty es 50; fifteen es 15.`),
  // 21-25
  Q(`1 + 1 = ____`, [`two`,`three`,`one`], 0, `1 + 1 = 2 (two).`),
  Q(`2 + 2 = ____`, [`three`,`four`,`five`], 1, `2 + 2 = 4 (four).`),
  Q(`3 + 2 = ____`, [`five`,`four`,`six`], 0, `3 + 2 = 5 (five).`),
  Q(`5 + 5 = ____`, [`nine`,`eleven`,`ten`], 2, `5 + 5 = 10 (ten).`),
  Q(`10 - 1 = ____`, [`nine`,`eight`,`eleven`], 0, `10 - 1 = 9 (nine).`),
  // 26-30
  Q(`6 - 3 = ____`, [`two`,`three`,`four`], 1, `6 - 3 = 3 (three).`),
  Q(`4 + 4 = ____`, [`six`,`eight`,`seven`], 1, `4 + 4 = 8 (eight).`),
  Q(`How many days are in a week?`, [`five`,`six`,`seven`], 2, `Una semana tiene siete días.`),
  Q(`How many fingers are on one hand?`, [`five`,`ten`,`six`], 0, `Una mano tiene cinco dedos.`),
  Q(`1st = ____`, [`one`,`first`,`second`], 1, `1st se lee first.`),
  // 31-35
  Q(`2nd = ____`, [`two`,`second`,`third`], 1, `2nd se lee second.`),
  Q(`3rd = ____`, [`third`,`three`,`thirty`], 0, `3rd se lee third.`),
  Q(`4th = ____`, [`four`,`fourth`,`forty`], 1, `4th se lee fourth.`),
  Q(`5th = ____`, [`five`,`fifteen`,`fifth`], 2, `5th se lee fifth.`),
  Q(`9th = ____`, [`ninth`,`nine`,`ninety`], 0, `9th se lee ninth (sin la e de nine).`),
  // 36-40
  Q(`12th = ____`, [`twelve`,`twelfth`,`twentieth`], 1, `12th se lee twelfth.`),
  Q(`January is the ____ month of the year.`, [`one`,`first`,`second`], 1, `Enero es el mes número 1: first.`),
  Q(`December is the ____ month of the year.`, [`twelve`,`twelfth`,`twentieth`], 1, `Diciembre es el mes número 12: twelfth.`),
  Q(`February is the ____ month of the year.`, [`two`,`third`,`second`], 2, `Febrero es el mes número 2: second.`),
  Q(`March is the ____ month of the year.`, [`third`,`three`,`thirty`], 0, `Marzo es el mes número 3: third.`),
  // 41-45
  Q(`I am first. You are ____.`, [`two`,`second`,`twice`], 1, `Después de first viene second.`),
  Q(`The ____ letter of the alphabet is C.`, [`three`,`third`,`thirty`], 1, `C es la tercera letra: third.`),
  Q(`He is in the ____ grade. (8th)`, [`eight`,`eighth`,`eighty`], 1, `8th se lee eighth.`),
  Q(`My classroom is on the ____ floor. (1st)`, [`one`,`first`,`once`], 1, `Para el orden se usa first, no one.`),
  Q(`Today is the ____ of June. (10th)`, [`tenth`,`ten`,`tent`], 0, `10th se lee tenth.`),
 ],

 // ===== 3-2 Punctuation & Spelling =====
 "3-2": [
  Q(`My name is Tom ____`, [`.`,`?`,`,`], 0, `Una oración normal termina con punto.`),
  Q(`What is your name ____`, [`.`,`?`,`!`], 1, `Una pregunta termina con signo de interrogación.`),
  Q(`Stop ____ (shout)`, [`!`,`?`,`,`], 0, `Un grito o una orden fuerte lleva exclamación.`),
  Q(`How are you ____`, [`?`,`.`,`,`], 0, `Una pregunta termina con "?".`),
  Q(`Where is Ana ____`, [`.`,`?`,`!`], 1, `Una pregunta termina con "?".`),
  // 6-10
  Q(`Which mark is a comma?`, [`.`,`,`,`?`], 1, `La coma es ",".`),
  Q(`Which mark is a question mark?`, [`!`,`?`,`.`], 1, `El signo de interrogación es "?".`),
  Q(`Which mark is a period?`, [`.`,`,`,`?`], 0, `El punto es ".".`),
  Q(`Which mark is an exclamation mark?`, [`?`,`.`,`!`], 2, `El signo de exclamación es "!".`),
  Q(`A question ends with a ____.`, [`period`,`question mark`,`comma`], 1, `Las preguntas terminan con "question mark".`),
  // 11-15
  Q(`A normal sentence ends with a ____.`, [`question mark`,`comma`,`period`], 2, `Las oraciones normales terminan con "period".`),
  Q(`The apostrophe is this mark: ____`, [`'`,`!`,`?`], 0, `El apóstrofo es "'", como en I'm.`),
  Q(`A sentence starts with a ____ letter.`, [`capital`,`small`,`last`], 0, `Toda oración empieza con letra mayúscula (capital).`),
  Q(`Which name is correct?`, [`ana`,`Ana`,`aNa`], 1, `Los nombres propios llevan mayúscula inicial.`),
  Q(`Which sentence is correct?`, [`i am Tom.`,`I am Tom.`,`I am Tom`], 1, `Lleva "I" mayúscula y punto final.`),
  // 16-20
  Q(`Which day is correct?`, [`monday`,`Monday`,`mONday`], 1, `Los días de la semana llevan mayúscula inicial.`),
  Q(`Which country is correct?`, [`mexico`,`Mexico`,`mexIco`], 1, `Los países llevan mayúscula inicial.`),
  Q(`____ is my friend.`, [`ben`,`Ben`,`bEn`], 1, `Los nombres propios llevan mayúscula inicial.`),
  Q(`B-O-O-K = ?`, [`book`,`boot`,`back`], 0, `Las letras B-O-O-K forman "book".`),
  Q(`C-A-T = ?`, [`cut`,`cat`,`car`], 1, `Las letras C-A-T forman "cat".`),
  // 21-25
  Q(`D-O-G = ?`, [`dog`,`dig`,`dot`], 0, `Las letras D-O-G forman "dog".`),
  Q(`S-U-N = ?`, [`son`,`sum`,`sun`], 2, `Las letras S-U-N forman "sun".`),
  Q(`P-E-N = ?`, [`pan`,`pen`,`pin`], 1, `Las letras P-E-N forman "pen".`),
  Q(`B-A-G = ?`, [`bag`,`big`,`bug`], 0, `Las letras B-A-G forman "bag".`),
  Q(`H-A-T = ?`, [`hit`,`hot`,`hat`], 2, `Las letras H-A-T forman "hat".`),
  // 26-30
  Q(`R-E-D = ?`, [`red`,`rid`,`rod`], 0, `Las letras R-E-D forman "red".`),
  Q(`B-L-U-E = ?`, [`bleu`,`blue`,`blew`], 1, `Las letras B-L-U-E forman "blue".`),
  Q(`M-O-M = ?`, [`mom`,`man`,`mop`], 0, `Las letras M-O-M forman "mom".`),
  Q(`How do you spell "cat"?`, [`K-A-T`,`C-A-T`,`C-U-T`], 1, `Cat se deletrea C-A-T.`),
  Q(`How do you spell "dog"?`, [`D-O-G`,`D-A-G`,`T-O-G`], 0, `Dog se deletrea D-O-G.`),
  // 31-35
  Q(`How do you spell "sun"?`, [`S-A-N`,`Z-U-N`,`S-U-N`], 2, `Sun se deletrea S-U-N.`),
  Q(`How do you spell "pig"?`, [`P-I-G`,`P-E-G`,`B-I-G`], 0, `Pig se deletrea P-I-G.`),
  Q(`How do you spell "bed"?`, [`B-A-D`,`B-E-D`,`V-E-D`], 1, `Bed se deletrea B-E-D.`),
  Q(`How do you spell "cup"?`, [`C-A-P`,`K-U-P`,`C-U-P`], 2, `Cup se deletrea C-U-P.`),
  Q(`Which spelling is correct? (amigo)`, [`frend`,`friend`,`freind`], 1, `Se escribe "friend": i antes de e.`),
  // 36-40
  Q(`Which spelling is correct? (escuela)`, [`school`,`scool`,`shcool`], 0, `Se escribe "school" con "ch".`),
  Q(`Which spelling is correct? (maestro)`, [`teecher`,`techer`,`teacher`], 2, `Se escribe "teacher" con "ea".`),
  Q(`Which spelling is correct? (verde)`, [`green`,`grean`,`gren`], 0, `Se escribe "green" con "ee".`),
  Q(`Which spelling is correct? (amarillo)`, [`yelow`,`yellow`,`yelllow`], 1, `Se escribe "yellow" con dos "l".`),
  Q(`Which spelling is correct? (manzana)`, [`apple`,`aple`,`appel`], 0, `Se escribe "apple" con dos "p".`),
  // 41-45
  Q(`Which spelling is correct? (familia)`, [`familly`,`family`,`famiily`], 1, `Se escribe "family" con una sola "l".`),
  Q(`Which spelling is correct? (madre)`, [`mother`,`mothar`,`mothr`], 0, `Se escribe "mother" con "er" al final.`),
  Q(`How many letters are in "cat"?`, [`two`,`three`,`four`], 1, `C-A-T tiene tres letras.`),
  Q(`How many letters are in "book"?`, [`four`,`three`,`five`], 0, `B-O-O-K tiene cuatro letras.`),
  Q(`How many letters are in "hello"?`, [`four`,`six`,`five`], 2, `H-E-L-L-O tiene cinco letras.`),
 ],

 // ===== 4-1 This / That / These / Those =====
 "4-1": [
  Q(`____ is a pen. (one, near)`, [`This`,`These`,`Those`], 0, `Singular y cerca: "this".`),
  Q(`____ is a bag. (one, far)`, [`This`,`That`,`Those`], 1, `Singular y lejos: "that".`),
  Q(`____ are shoes. (two, near)`, [`That`,`Those`,`These`], 2, `Plural y cerca: "these".`),
  Q(`____ are books. (many, far)`, [`Those`,`These`,`This`], 0, `Plural y lejos: "those".`),
  Q(`____ is my cat. (near me)`, [`That`,`This`,`Those`], 1, `Singular y cerca: "this".`),
  // 6-10
  Q(`____ is a bus. (far)`, [`This`,`These`,`That`], 2, `Singular y lejos: "that".`),
  Q(`____ are my friends. (near)`, [`These`,`This`,`That`], 0, `Plural y cerca: "these".`),
  Q(`____ are birds. (far)`, [`That`,`Those`,`These`], 1, `Plural y lejos: "those".`),
  Q(`Look at ____ dog! (one, here)`, [`these`,`this`,`those`], 1, `Singular y cerca: "this".`),
  Q(`Look at ____ cars! (two, there)`, [`those`,`that`,`this`], 0, `Plural y lejos: "those".`),
  // 11-15
  Q(`I like ____ hat. (in my hand)`, [`that`,`those`,`this`], 2, `Singular y cerca: "this".`),
  Q(`I like ____ shoes. (on my feet)`, [`these`,`this`,`that`], 0, `Plural y cerca: "these".`),
  Q(`What is ____? (a pen in my hand)`, [`that`,`these`,`this`], 2, `Singular y cerca: "this".`),
  Q(`What is ____? (a tree far away)`, [`that`,`this`,`these`], 0, `Singular y lejos: "that".`),
  Q(`What are ____? (two cups near me)`, [`those`,`these`,`that`], 1, `Plural y cerca: "these".`),
  // 16-20
  Q(`What are ____? (birds far away)`, [`those`,`this`,`these`], 0, `Plural y lejos: "those".`),
  Q(`This ____ a book.`, [`are`,`is`,`am`], 1, `"This" es singular: "is".`),
  Q(`That ____ a house.`, [`is`,`are`,`am`], 0, `"That" es singular: "is".`),
  Q(`These ____ apples.`, [`is`,`am`,`are`], 2, `"These" es plural: "are".`),
  Q(`Those ____ cats.`, [`are`,`is`,`am`], 0, `"Those" es plural: "are".`),
  // 21-25
  Q(`This is a book. These are ____.`, [`book`,`books`,`a book`], 1, `Plural: se añade -s, "books".`),
  Q(`That is a dog. Those are ____.`, [`dogs`,`dog`,`a dog`], 0, `Plural: se añade -s, "dogs".`),
  Q(`What's this? — It's a ____.`, [`pen`,`pens`,`are`], 0, `Singular: "a pen".`),
  Q(`What are these? — They're ____.`, [`a pen`,`pens`,`is`], 1, `Plural: "pens".`),
  Q(`Is this a pen? — Yes, ____ is.`, [`it`,`they`,`these`], 0, `Para un solo objeto se responde con "it".`),
  // 26-30
  Q(`Are these pens? — Yes, ____ are.`, [`it`,`they`,`this`], 1, `Para varios objetos se responde con "they".`),
  Q(`Is that a car? — No, it ____.`, [`aren't`,`isn't`,`am not`], 1, `Respuesta corta: "No, it isn't."`),
  Q(`Are those cats? — No, they ____.`, [`isn't`,`am not`,`aren't`], 2, `Respuesta corta: "No, they aren't."`),
  Q(`Is ____ your bag? (near, one)`, [`this`,`these`,`those`], 0, `Singular y cerca: "this".`),
  Q(`Are ____ your shoes? (near)`, [`this`,`that`,`these`], 2, `Plural y cerca: "these".`),
  // 31-35
  Q(`Is ____ your house? (far)`, [`those`,`that`,`these`], 1, `Singular y lejos: "that".`),
  Q(`Are ____ your friends? (far)`, [`those`,`that`,`this`], 0, `Plural y lejos: "those".`),
  Q(`I want ____ apple. (near me)`, [`these`,`that`,`this`], 2, `Singular y cerca: "this".`),
  Q(`I want ____ cookies. (here)`, [`this`,`these`,`that`], 1, `Plural y cerca: "these".`),
  Q(`Do you see ____ boy? (far)`, [`this`,`those`,`that`], 2, `Singular y lejos: "that".`),
  // 36-40
  Q(`Do you see ____ boys? (far)`, [`those`,`that`,`this`], 0, `Plural y lejos: "those".`),
  Q(`Singular, near: ____`, [`this`,`that`,`these`], 0, `Singular y cerca: "this".`),
  Q(`Singular, far: ____`, [`those`,`that`,`this`], 1, `Singular y lejos: "that".`),
  Q(`Plural, near: ____`, [`these`,`those`,`that`], 0, `Plural y cerca: "these".`),
  Q(`Plural, far: ____`, [`that`,`these`,`those`], 2, `Plural y lejos: "those".`),
  // 41-45
  Q(`Tom, ____ is Ana. (near)`, [`that`,`this`,`these`], 1, `Singular y cerca: "this".`),
  Q(`Look! ____ is a big bird. (far)`, [`This`,`That`,`These`], 1, `Singular y lejos: "that".`),
  Q(`Look! ____ are big birds. (far)`, [`These`,`That`,`Those`], 2, `Plural y lejos: "those".`),
  Q(`Is ____ a cat or a dog? (far)`, [`this`,`that`,`these`], 1, `Singular y lejos: "that".`),
  Q(`Are ____ cats or dogs? (near)`, [`those`,`these`,`that`], 1, `Plural y cerca: "these".`),
 ],

 // ===== 4-2 Wh- Questions =====
 "4-2": [
  Q(`____ is your name?`, [`Where`,`What`,`Who`], 1, `"What" pregunta por cosas, como el nombre.`),
  Q(`____ is your teacher? — Ms. Lee.`, [`Who`,`Where`,`When`], 0, `"Who" pregunta por personas.`),
  Q(`____ are you from? — Mexico.`, [`Who`,`Where`,`What`], 1, `"Where" pregunta por lugar.`),
  Q(`____ old are you? — I'm ten.`, [`How`,`What`,`Who`], 0, `"How old" pregunta por la edad.`),
  Q(`____ are you? — I'm fine.`, [`What`,`Who`,`How`], 2, `"How are you?" pregunta cómo estás.`),
  // 6-10
  Q(`What ____ is it? — It's 3:00.`, [`time`,`day`,`color`], 0, `"What time" pregunta por la hora.`),
  Q(`____ is your birthday? — In May.`, [`When`,`Where`,`Who`], 0, `"When" pregunta por el tiempo.`),
  Q(`____ is your pen? — On the desk.`, [`Who`,`Where`,`When`], 1, `"Where" pregunta por lugar.`),
  Q(`____ is he? — He's my brother.`, [`Where`,`When`,`Who`], 2, `"Who" pregunta por personas.`),
  Q(`____ is this? — It's a pencil.`, [`Where`,`What`,`Who`], 1, `"What" pregunta por cosas.`),
  // 11-15
  Q(`____ are these? — They're shoes.`, [`What`,`Who`,`Where`], 0, `"What" pregunta por cosas.`),
  Q(`____ books do you have? — Three.`, [`How many`,`How old`,`How are`], 0, `"How many" pregunta por cantidad.`),
  Q(`____ is the bathroom? — Over there.`, [`Who`,`When`,`Where`], 2, `"Where" pregunta por lugar.`),
  Q(`____ is your favorite color? — Blue.`, [`What`,`Where`,`Who`], 0, `"What" pregunta por cosas, como el color.`),
  Q(`____ is your best friend? — Sam.`, [`Where`,`Who`,`How`], 1, `"Who" pregunta por personas.`),
  // 16-20
  Q(`Where ____ you from?`, [`is`,`are`,`am`], 1, `Con "you" se usa "are".`),
  Q(`What ____ your name?`, [`is`,`are`,`am`], 0, `"Name" es singular: "is".`),
  Q(`Who ____ they?`, [`is`,`are`,`am`], 1, `Con "they" se usa "are".`),
  Q(`How old ____ she?`, [`are`,`am`,`is`], 2, `Con "she" se usa "is".`),
  Q(`How ____ are you? — I'm 11.`, [`old`,`many`,`much`], 0, `"How old" pregunta por la edad.`),
  // 21-25
  Q(`How ____ cats are there? — Two.`, [`many`,`old`,`is`], 0, `"How many" pregunta por cantidad.`),
  Q(`How ____ you? — I'm great.`, [`is`,`are`,`old`], 1, `Con "you" se usa "are".`),
  Q(`Where is the cat? — It's ____ the box.`, [`in`,`what`,`when`], 0, `"In" indica el lugar: dentro de.`),
  Q(`What's your name? — ____ name is Ana.`, [`My`,`Me`,`I`], 0, `Antes de un sustantivo se usa "my".`),
  Q(`How are you? — ____ fine.`, [`I'm`,`My`,`You`], 0, `"I'm fine" = estoy bien.`),
  // 26-30
  Q(`"Who is she?" asks about a ____.`, [`person`,`place`,`time`], 0, `"Who" pregunta por una persona.`),
  Q(`"Where is it?" asks about a ____.`, [`person`,`place`,`number`], 1, `"Where" pregunta por un lugar.`),
  Q(`"When is it?" asks about ____.`, [`time`,`place`,`person`], 0, `"When" pregunta por el tiempo.`),
  Q(`"How many?" asks about a ____.`, [`name`,`color`,`number`], 2, `"How many" pregunta por un número.`),
  Q(`"How old?" asks about ____.`, [`age`,`color`,`place`], 0, `"How old" pregunta por la edad.`),
  // 31-35
  Q(`What color is the sky? — It's ____.`, [`blue`,`three`,`Monday`], 0, `Para el color la respuesta es "blue".`),
  Q(`What day is today? — It's ____.`, [`Monday`,`blue`,`ten`], 0, `Para el día la respuesta es "Monday".`),
  Q(`Who is that? — That is ____ sister.`, [`I`,`my`,`me`], 1, `Antes de un sustantivo se usa "my".`),
  Q(`What time is it? — It's ____.`, [`Tom`,`six o'clock`,`red`], 1, `Para la hora la respuesta es "six o'clock".`),
  Q(`Where are you? — I'm ____ home.`, [`at`,`who`,`what`], 0, `"At home" = en casa.`),
  // 36-40
  Q(`How old is Tom? — ____ eleven.`, [`He's`,`His`,`Him`], 0, `"He's" = he is.`),
  Q(`Where are they? — ____ at school.`, [`They're`,`Their`,`There`], 0, `"They're" = they are.`),
  Q(`Who are you? — ____ Ana.`, [`I'm`,`My`,`Me`], 0, `"I'm Ana" = soy Ana.`),
  Q(`What are those? — ____ birds.`, [`It's`,`They're`,`That's`], 1, `Para varios objetos se usa "They're".`),
  Q(`Where is my bag? — ____ on the chair.`, [`It's`,`They're`,`Its`], 0, `Para un objeto se usa "It's".`),
  // 41-45
  Q(`What's your phone number? — It's ____.`, [`555-0123`,`Monday`,`blue`], 0, `Un número de teléfono es una respuesta numérica.`),
  Q(`When is the party? — It's on ____.`, [`Saturday`,`blue`,`Ana`], 0, `"When" se responde con un día.`),
  Q(`Who is in the kitchen? — ____ is there.`, [`Mom`,`Where`,`Blue`], 0, `"Who" se responde con una persona.`),
  Q(`____ is she? — She's my teacher.`, [`Where`,`Who`,`How many`], 1, `"Who" pregunta por personas.`),
  Q(`____ is it? — It's a dog.`, [`What`,`Where`,`Who`], 0, `"What" pregunta por cosas o animales.`),
 ],

 // ===== 5-1 Clothes =====
 "5-1": [
  Q(`You wear a ____ on your head.`, [`hat`,`sock`,`belt`], 0, `El sombrero (hat) va en la cabeza.`),
  Q(`You wear ____ on your feet.`, [`hats`,`shoes`,`gloves`], 1, `Los zapatos (shoes) van en los pies.`),
  Q(`You wear ____ on your hands.`, [`socks`,`boots`,`gloves`], 2, `Los guantes (gloves) van en las manos.`),
  Q(`You wear a ____ around your neck.`, [`scarf`,`skirt`,`shoe`], 0, `La bufanda (scarf) va en el cuello.`),
  Q(`I wear ____ on my legs.`, [`pants`,`hats`,`gloves`], 0, `Los pantalones (pants) van en las piernas.`),
  // 6-10
  Q(`It is very cold. I wear a ____.`, [`sweater`,`T-shirt`,`swimsuit`], 0, `Con frío usas un suéter (sweater).`),
  Q(`It is hot. I wear ____.`, [`gloves`,`shorts`,`a coat`], 1, `Con calor usas pantalones cortos (shorts).`),
  Q(`In summer I wear ____.`, [`shorts`,`boots`,`gloves`], 0, `En verano usas shorts.`),
  Q(`In winter I wear ____.`, [`sandals`,`shorts`,`a scarf`], 2, `En invierno usas bufanda (a scarf).`),
  Q(`These are my ____.`, [`shoe`,`shoes`,`a shoe`], 1, `"These" es plural: "shoes".`),
  // 11-15
  Q(`This is my ____.`, [`pants`,`shirt`,`shoes`], 1, `"This" es singular: "shirt".`),
  Q(`These ____ are blue.`, [`shirt`,`jeans`,`dress`], 1, `"These" es plural: "jeans".`),
  Q(`Those ____ are big.`, [`skirt`,`socks`,`sock`], 1, `"Those" es plural: "socks".`),
  Q(`That ____ is nice.`, [`shoes`,`jeans`,`dress`], 2, `"That" es singular: "dress".`),
  Q(`a ____ of shoes`, [`pair`,`one`,`pear`], 0, `Se dice "a pair of shoes".`),
  // 16-20
  Q(`a pair of ____`, [`hat`,`socks`,`dress`], 1, `Un par de calcetines: "a pair of socks".`),
  Q(`I have a ____.`, [`blue shirt`,`shirt blue`,`shirts blue`], 0, `En inglés el color va antes del sustantivo.`),
  Q(`She has a ____.`, [`dress green`,`green dress`,`dress greens`], 1, `En inglés el color va antes del sustantivo.`),
  Q(`He has ____.`, [`black shoes`,`shoes black`,`black shoe`], 0, `El color va antes: "black shoes".`),
  Q(`My hat is ____.`, [`dress`,`white`,`shoes`], 1, `"White" es un color; describe el sombrero.`),
  // 21-25
  Q(`Is this a hat? — Yes, it ____.`, [`is`,`are`,`am`], 0, `Respuesta corta: "Yes, it is."`),
  Q(`Are these socks? — Yes, they ____.`, [`is`,`are`,`am`], 1, `Respuesta corta: "Yes, they are."`),
  Q(`I put on my ____ before my shoes.`, [`socks`,`hat`,`gloves`], 0, `Los calcetines (socks) van antes de los zapatos.`),
  Q(`What do you wear? — I wear ____.`, [`a shirt`,`a pencil`,`a bus`], 0, `"A shirt" es ropa; lo demás no.`),
  Q(`I wear ____ to see better.`, [`glasses`,`boots`,`gloves`], 0, `Los lentes (glasses) ayudan a ver mejor.`),
  // 26-30
  Q(`I wear a ____ to hold up my pants.`, [`belt`,`hat`,`scarf`], 0, `El cinturón (belt) sujeta los pantalones.`),
  Q(`I wear ____ in the snow.`, [`sandals`,`boots`,`shorts`], 1, `En la nieve usas botas (boots).`),
  Q(`A cap is a kind of ____.`, [`hat`,`shoe`,`sock`], 0, `Una gorra (cap) es un tipo de sombrero.`),
  Q(`Which one is clothing?`, [`shirt`,`apple`,`table`], 0, `"Shirt" es ropa.`),
  Q(`Which one is NOT clothing?`, [`hat`,`banana`,`coat`], 1, `"Banana" es una fruta, no ropa.`),
  // 31-35
  Q(`Which one do you NOT wear?`, [`pants`,`dress`,`chair`], 2, `"Chair" es una silla, no ropa.`),
  Q(`Which one is for your feet?`, [`scarf`,`socks`,`cap`], 1, `Los calcetines (socks) van en los pies.`),
  Q(`Which one is for your head?`, [`cap`,`belt`,`socks`], 0, `La gorra (cap) va en la cabeza.`),
  Q(`Which one is for your hands?`, [`boots`,`gloves`,`jeans`], 1, `Los guantes (gloves) van en las manos.`),
  Q(`Which one is for your neck?`, [`hat`,`scarf`,`shoes`], 1, `La bufanda (scarf) va en el cuello.`),
  // 36-40
  Q(`Which one has two legs?`, [`pants`,`sweater`,`scarf`], 0, `Los pantalones (pants) tienen dos piernas.`),
  Q(`J-E-A-N-S = ?`, [`jeans`,`beans`,`jets`], 0, `Las letras J-E-A-N-S forman "jeans".`),
  Q(`S-O-C-K-S = ?`, [`shocks`,`socks`,`sacks`], 1, `Las letras S-O-C-K-S forman "socks".`),
  Q(`C-A-P = ?`, [`cap`,`cup`,`cop`], 0, `Las letras C-A-P forman "cap".`),
  Q(`The ____ are in my bag. (two)`, [`glove`,`gloves`,`a gloves`], 1, `"Are" va con plural: "gloves".`),
  // 41-45
  Q(`This ____ is new. (dress)`, [`dresses`,`dress`,`dressing`], 1, `"This" va con singular: "dress".`),
  Q(`Those ____ are old. (shoe)`, [`shoe`,`shoes`,`a shoe`], 1, `"Those... are" va con plural: "shoes".`),
  Q(`My shoes are too ____.`, [`hat`,`small`,`socks`], 1, `"Too small" = demasiado pequeños.`),
  Q(`I wear a ____ and shorts. (summer)`, [`T-shirt`,`coat`,`scarf`], 0, `En verano usas camiseta (T-shirt) y shorts.`),
  Q(`On my feet: socks and ____.`, [`shoes`,`gloves`,`hats`], 0, `Calcetines y zapatos van en los pies.`),
 ],

 // ===== 5-2 Possessive 's / s' & Whose =====
 "5-2": [
  Q(`This is Ana's book. It is ____ book.`, [`her`,`she`,`hers`], 0, `Ana's book = her book.`),
  Q(`Whose bag is this? — It's ____ bag.`, [`Ana`,`Ana's`,`Anas`], 1, `La posesión se marca con 's: Ana's.`),
  Q(`____ pen is this? — It's Tom's.`, [`Who`,`Whose`,`Who's`], 1, `"Whose" pregunta por el dueño.`),
  Q(`____ shoes are these? — They're Ana's.`, [`Whose`,`Who`,`What`], 0, `"Whose" pregunta por el dueño.`),
  Q(`____ is that? — That's my teacher.`, [`Whose`,`Who`,`Where`], 1, `"Who" pregunta por una persona.`),
  // 6-10
  Q(`____ hat is red. (Tom)`, [`Tom`,`Toms`,`Tom's`], 2, `Para el dueño se añade 's: Tom's.`),
  Q(`My mom has a car. It's my ____ car.`, [`mom`,`moms`,`mom's`], 2, `Para el dueño se añade 's: mom's.`),
  Q(`This is my ____ room. (one brother)`, [`brother's`,`brothers`,`brothers'`], 0, `Un dueño singular: 's.`),
  Q(`These are my ____ toys. (two sisters)`, [`sister's`,`sisters'`,`sisters`], 1, `Dueños plurales terminados en -s: solo apóstrofo (s').`),
  Q(`The ____ bags are blue. (two girls)`, [`girl's`,`girls'`,`girls`], 1, `Dueños plurales terminados en -s: s'.`),
  // 11-15
  Q(`The ____ bag is blue. (one girl)`, [`girl's`,`girls'`,`girls`], 0, `Un dueño singular: 's.`),
  Q(`Whose book is it? — It's ____.`, [`Ben`,`Ben's`,`Bens`], 1, `La posesión se marca con 's: Ben's.`),
  Q(`Whose pen is this? — It's ____.`, [`mine`,`me`,`I`], 0, `Sin sustantivo después: "mine".`),
  Q(`Is this Ana's cat? — Yes, it's ____.`, [`her`,`hers`,`she`], 1, `Sin sustantivo después: "hers".`),
  Q(`The ____ food is in the bowl. (one dog)`, [`dog's`,`dogs'`,`dogs`], 0, `Un dueño singular: 's.`),
  // 16-20
  Q(`The ____ food is in the bowls. (two dogs)`, [`dog's`,`dogs'`,`dog`], 1, `Dueños plurales terminados en -s: s'.`),
  Q(`____ coat is this? — It's Sam's.`, [`Whose`,`Who's`,`Who`], 0, `"Whose" pregunta por el dueño.`),
  Q(`____ the boy? — He's Ben.`, [`Whose`,`Who's`,`Where`], 1, `"Who's" = "Who is".`),
  Q(`____ that? — My friend.`, [`Whose`,`Who's`,`Whos`], 1, `"Who's" = "Who is": pregunta por una persona.`),
  Q(`Whose ____ is this? (a shirt)`, [`shirt`,`shirts`,`shirt's`], 0, `Con "this" va un sustantivo singular.`),
  // 21-25
  Q(`Whose ____ are these? (shoes)`, [`shoe`,`shoes`,`shoe's`], 1, `Con "these" va un sustantivo plural.`),
  Q(`Is this ____ jacket? (Ben)`, [`Ben`,`Ben's`,`Bens`], 1, `La posesión se marca con 's: Ben's.`),
  Q(`It is ____ phone. (Mom)`, [`Mom's`,`Moms`,`Mom`], 0, `La posesión se marca con 's: Mom's.`),
  Q(`This is the ____ desk. (the teacher)`, [`teachers`,`teacher's`,`teachers'`], 1, `Un dueño singular: 's.`),
  Q(`This is the ____ room. (the boys)`, [`boys'`,`boy's`,`boy`], 0, `Dueños plurales terminados en -s: s'.`),
  // 26-30
  Q(`Ana has a book. It's ____ book.`, [`Ana's`,`Anas`,`Ana`], 0, `Para el dueño se añade 's: Ana's.`),
  Q(`The baby has a toy. It's the ____ toy.`, [`baby's`,`babys`,`babies`], 0, `Un dueño singular: 's.`),
  Q(`The babies have toys. They're the ____ toys.`, [`baby's`,`babies'`,`babys`], 1, `Plural babies + apóstrofo: babies'.`),
  Q(`Tom's here. = Tom ____ here.`, [`is`,`are`,`am`], 0, `Aquí "'s" es la contracción de "is".`),
  Q(`Ana's a doctor. = Ana ____ a doctor.`, [`is`,`are`,`am`], 0, `Aquí "'s" es la contracción de "is".`),
  // 31-35
  Q(`My ____ name is Sam. (my friend)`, [`friend's`,`friends'`,`friends`], 0, `Un dueño singular: 's.`),
  Q(`My ____ names are Sam and Ben. (my friends)`, [`friends`,`friend's`,`friends'`], 2, `Dueños plurales terminados en -s: s'.`),
  Q(`Whose is this? — It's ____.`, [`my`,`mine`,`I`], 1, `Sin sustantivo después: "mine".`),
  Q(`Whose cap is it? — It's ____. (Tom)`, [`Tom`,`Toms`,`Tom's`], 2, `La posesión se marca con 's: Tom's.`),
  Q(`Whose jeans are these? — They're ____.`, [`Lisa`,`Lisa's`,`Lisas`], 1, `La posesión se marca con 's: Lisa's.`),
  // 36-40
  Q(`The dress is ____. (Ana)`, [`Ana's`,`Anas`,`Ana`], 0, `La posesión se marca con 's: Ana's.`),
  Q(`The shoes are ____. (Ben)`, [`Bens`,`Ben`,`Ben's`], 2, `La posesión se marca con 's: Ben's.`),
  Q(`____ socks are these? — They're Sam's.`, [`Who`,`Whose`,`Where`], 1, `"Whose" pregunta por el dueño.`),
  Q(`____ is this? — It's Ana's.`, [`Whose`,`Where`,`When`], 0, `"Whose" pregunta por el dueño.`),
  Q(`It is ____ cap. (my brother)`, [`my brother's`,`my brothers`,`my brother`], 0, `Un dueño singular: 's.`),
  // 41-45
  Q(`These are ____ gloves. (Mia)`, [`Mia`,`Mias`,`Mia's`], 2, `La posesión se marca con 's: Mia's.`),
  Q(`Is that ____ car? (Mr. Lee)`, [`Mr. Lee`,`Mr. Lee's`,`Mr. Lees`], 1, `La posesión se marca con 's: Mr. Lee's.`),
  Q(`Whose hat is this? — Mine. It's ____ hat.`, [`my`,`mine`,`I`], 0, `Antes de un sustantivo se usa "my".`),
  Q(`Ana's hat is red. ____ hat is blue. (Ben)`, [`Bens`,`Ben's`,`Ben`], 1, `La posesión se marca con 's: Ben's.`),
  Q(`Is this your pen or Tom's? — It's ____.`, [`Toms`,`Tom`,`Tom's`], 2, `La posesión se marca con 's: Tom's.`),
 ],
};
