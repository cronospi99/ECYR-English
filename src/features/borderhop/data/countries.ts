/**
 * Border Hop — países y territorios jugables (166). Clave = código ISO 3166 numérico del mapa
 * /vendor/countries-110m.json (world-atlas); Kosovo no tiene código en el mapa y usa "XKX".
 * name: nombre en inglés que se muestra; es: nombre en español (pistas); aliases: otras formas aceptadas.
 * facts: 3 datos curiosos en inglés (A2–B1) que aparecen al azar cuando el país "cae".
 */
export type Continent = 'AF' | 'AS' | 'EU' | 'NA' | 'SA' | 'OC';

export interface CountryInfo {
  code: string;
  name: string;
  es: string;
  continent: Continent;
  aliases: string[];
  facts: readonly [string, string, string];
}

export const COUNTRIES: readonly CountryInfo[] = [
  { code: "004", name: "Afghanistan", es: "Afganistán", continent: "AS", aliases: [], facts: [
    "The high Hindu Kush mountains cover a large part of Afghanistan.",
    "Kabuli pulao, rice with carrots, raisins and meat, is the national dish of Afghanistan.",
    "Lapis lazuli, a bright blue stone, has been mined in Afghanistan for thousands of years.",
  ] },
  { code: "008", name: "Albania", es: "Albania", continent: "EU", aliases: [], facts: [
    "The flag of Albania shows a black eagle with two heads on a red background.",
    "Butrint, in Albania, has ruins of an ancient Greek and Roman city.",
    "The Albanian Riviera has beautiful beaches on the clear blue Ionian Sea.",
  ] },
  { code: "012", name: "Algeria", es: "Argelia", continent: "AF", aliases: [], facts: [
    "Algeria is the largest country in Africa and also the largest in the Arab world.",
    "More than 80 percent of Algeria is covered by the Sahara Desert.",
    "Tassili n'Ajjer in Algeria has thousands of ancient rock paintings of animals and people.",
  ] },
  { code: "024", name: "Angola", es: "Angola", continent: "AF", aliases: [], facts: [
    "Kalandula Falls in Angola is one of the largest waterfalls in Africa.",
    "Angola has a long coast on the Atlantic Ocean, and its capital, Luanda, is next to the sea.",
    "A strange desert plant called welwitschia grows in southern Angola and can live for more than 1,000 years.",
  ] },
  { code: "032", name: "Argentina", es: "Argentina", continent: "SA", aliases: [], facts: [
    "Aconcagua in Argentina is the highest mountain in the Americas, at almost 7,000 meters.",
    "The tango, a famous dance, was born in Buenos Aires, Argentina, and around the Rio de la Plata.",
    "In Argentina, many people drink mate, a hot herbal drink shared from a cup with a metal straw.",
  ] },
  { code: "051", name: "Armenia", es: "Armenia", continent: "AS", aliases: [], facts: [
    "Armenia has its own alphabet, created in the year 405 by a scholar named Mesrop Mashtots.",
    "The duduk, a traditional flute made of apricot wood, is a famous instrument of Armenia.",
    "In Armenia, children learn chess as a subject at school.",
  ] },
  { code: "036", name: "Australia", es: "Australia", continent: "OC", aliases: [], facts: [
    "Australia is the only country that is also a whole continent.",
    "Kangaroos and koalas are famous animals of Australia.",
    "The Great Barrier Reef, off the coast of Australia, is the largest coral reef system in the world.",
  ] },
  { code: "040", name: "Austria", es: "Austria", continent: "EU", aliases: [], facts: [
    "The famous composer Mozart was born in Salzburg, Austria, in 1756.",
    "Wiener schnitzel, a thin breaded piece of veal, comes from Vienna, the capital of Austria.",
    "Most of Austria is covered by the Alps, so skiing is very popular there.",
  ] },
  { code: "031", name: "Azerbaijan", es: "Azerbaiyán", continent: "AS", aliases: [], facts: [
    "Azerbaijan is called the Land of Fire because natural gas makes fires burn on some hills.",
    "The Caspian Sea, the largest lake on Earth, is on the east coast of Azerbaijan.",
    "Carpet weaving is a very old tradition in Azerbaijan, and its carpets are famous for bright patterns.",
  ] },
  { code: "050", name: "Bangladesh", es: "Bangladés", continent: "AS", aliases: [], facts: [
    "The Sundarbans, shared by Bangladesh and India, is the largest mangrove forest in the world and home to Bengal tigers.",
    "Cox's Bazar in Bangladesh has one of the longest natural sea beaches in the world.",
    "Dhaka, the capital of Bangladesh, is famous for its colorful cycle rickshaws.",
  ] },
  { code: "112", name: "Belarus", es: "Bielorrusia", continent: "EU", aliases: [], facts: [
    "Belovezhskaya Pushcha, an old forest in Belarus, is home to European bison.",
    "Belarus has more than 10,000 lakes and many large forests.",
    "Draniki, potato pancakes, are the national dish of Belarus.",
  ] },
  { code: "056", name: "Belgium", es: "Bélgica", continent: "EU", aliases: [], facts: [
    "Belgium is famous for its chocolate, waffles and fries.",
    "The saxophone was invented by Adolphe Sax, a man from Belgium.",
    "The Smurfs and the comic hero Tintin were both created in Belgium.",
  ] },
  { code: "084", name: "Belize", es: "Belice", continent: "NA", aliases: [], facts: [
    "Belize is the only country in Central America where English is the official language.",
    "The Great Blue Hole in Belize is a giant round hole in the sea, popular with divers.",
    "Jaguars live in the forests of Belize, and the country has a special reserve to protect them.",
  ] },
  { code: "204", name: "Benin", es: "Benín", continent: "AF", aliases: [], facts: [
    "Ganvie, a village in Benin, is built on wooden stilts in the middle of a lake.",
    "The Royal Palaces of Abomey in Benin are a UNESCO World Heritage Site.",
    "In Benin, the official language is French, but people also speak local languages like Fon.",
  ] },
  { code: "064", name: "Bhutan", es: "Bután", continent: "AS", aliases: [], facts: [
    "Bhutan measures the happiness of its people, using an idea called Gross National Happiness.",
    "Bhutan is called the Land of the Thunder Dragon, and a white dragon appears on its flag.",
    "Ema datshi, hot chili peppers cooked with cheese, is the national dish of Bhutan.",
  ] },
  { code: "068", name: "Bolivia", es: "Bolivia", continent: "SA", aliases: [], facts: [
    "The Salar de Uyuni in Bolivia is the largest salt flat in the world.",
    "Bolivia shares Lake Titicaca with Peru; it is one of the highest lakes in the world for boats.",
    "La Paz, in Bolivia, uses cable cars as public transport high above the city.",
  ] },
  { code: "070", name: "Bosnia and Herzegovina", es: "Bosnia y Herzegovina", continent: "EU", aliases: ["Bosnia","Bosnia and Herz.","Bosnia-Herzegovina"], facts: [
    "In Mostar, Bosnia and Herzegovina, brave divers jump from the Old Bridge into the river below.",
    "Cevapi, small grilled meat rolls served in flatbread, are a famous food in Bosnia and Herzegovina.",
    "Bosnia and Herzegovina has a very short coastline, only about 20 kilometers long, at the town of Neum.",
  ] },
  { code: "072", name: "Botswana", es: "Botsuana", continent: "AF", aliases: [], facts: [
    "The Okavango Delta in Botswana is a large river delta that never reaches the sea.",
    "Botswana has more elephants than any other country in Africa.",
    "The Kalahari Desert, home to meerkats and lions, covers most of Botswana.",
  ] },
  { code: "076", name: "Brazil", es: "Brasil", continent: "SA", aliases: ["Brasil"], facts: [
    "Brazil is the largest country in South America, and its official language is Portuguese.",
    "Brazil is famous for its Carnival, especially in Rio de Janeiro, with samba music and colorful parades.",
    "Most of the Amazon rainforest, the largest rainforest on Earth, is in Brazil.",
  ] },
  { code: "096", name: "Brunei", es: "Brunéi", continent: "AS", aliases: [], facts: [
    "Brunei is on the island of Borneo, which it shares with Malaysia and Indonesia.",
    "Kampong Ayer, in Brunei, is a large village built on stilts over the water.",
    "Most of Brunei is covered by thick tropical rainforest.",
  ] },
  { code: "100", name: "Bulgaria", es: "Bulgaria", continent: "EU", aliases: [], facts: [
    "In Bulgaria, people nod their head to say no and shake it to say yes.",
    "The Rose Valley in Bulgaria produces a lot of rose oil for perfumes.",
    "A type of bacteria used to make yogurt is called bulgaricus, after Bulgaria.",
  ] },
  { code: "854", name: "Burkina Faso", es: "Burkina Faso", continent: "AF", aliases: [], facts: [
    "The name Burkina Faso means land of honest people.",
    "Burkina Faso hosts FESPACO, the largest film festival in Africa, in the city of Ouagadougou.",
    "Burkina Faso is a landlocked country in West Africa with six neighbors.",
  ] },
  { code: "108", name: "Burundi", es: "Burundi", continent: "AF", aliases: [], facts: [
    "Burundi is famous for its traditional royal drummers, who play huge drums and dance.",
    "Lake Tanganyika, one of the deepest lakes in the world, is on the border of Burundi.",
    "A small pyramid in Burundi marks one of the most southern sources of the Nile River.",
  ] },
  { code: "116", name: "Cambodia", es: "Camboya", continent: "AS", aliases: [], facts: [
    "Angkor Wat in Cambodia is the largest religious monument in the world, and it appears on the flag.",
    "Fish amok, fish in coconut curry cooked in banana leaves, is a famous dish of Cambodia.",
    "In Cambodia, the Tonle Sap River changes direction during the rainy season.",
  ] },
  { code: "120", name: "Cameroon", es: "Camerún", continent: "AF", aliases: [], facts: [
    "Cameroon is called Africa in miniature because it has deserts, mountains, rainforests and beaches.",
    "Mount Cameroon is an active volcano and the highest mountain in West and Central Africa.",
    "In Cameroon, both French and English are official languages.",
  ] },
  { code: "124", name: "Canada", es: "Canadá", continent: "NA", aliases: [], facts: [
    "Canada has the longest coastline of any country in the world.",
    "Canada produces most of the world's maple syrup, and a red maple leaf is on its flag.",
    "Basketball was invented in 1891 by James Naismith, a teacher from Canada.",
  ] },
  { code: "140", name: "Central African Republic", es: "República Centroafricana", continent: "AF", aliases: ["Central African Rep.","CAR"], facts: [
    "The Central African Republic is almost in the middle of the African continent.",
    "The Dzanga-Sangha reserve in the Central African Republic is home to forest elephants and gorillas.",
    "In the Central African Republic, the official languages are French and Sango.",
  ] },
  { code: "148", name: "Chad", es: "Chad", continent: "AF", aliases: [], facts: [
    "Chad takes its name from Lake Chad, a large lake on its western border.",
    "The Ennedi Plateau in Chad has amazing natural rock arches and very old rock paintings.",
    "Emi Koussi, a volcano in Chad, is the highest mountain in the Sahara Desert.",
  ] },
  { code: "152", name: "Chile", es: "Chile", continent: "SA", aliases: [], facts: [
    "Chile is one of the longest and narrowest countries in the world, more than 4,000 kilometers long.",
    "The Atacama Desert in Chile is one of the driest places on Earth.",
    "Easter Island, famous for its giant stone heads called moai, belongs to Chile.",
  ] },
  { code: "156", name: "China", es: "China", continent: "AS", aliases: [], facts: [
    "The Great Wall of China is thousands of kilometers long.",
    "Paper, the compass, printing and gunpowder were all invented in China.",
    "Giant pandas live in the wild only in China.",
  ] },
  { code: "170", name: "Colombia", es: "Colombia", continent: "SA", aliases: [], facts: [
    "Colombia has coasts on two seas: the Pacific Ocean and the Caribbean Sea.",
    "Colombia has more kinds of birds than any other country in the world.",
    "Colombia is famous for its coffee, grown in the mountains of the Coffee Triangle region.",
  ] },
  { code: "188", name: "Costa Rica", es: "Costa Rica", continent: "NA", aliases: [], facts: [
    "Costa Rica has had no army since 1948.",
    "In Costa Rica, people often say pura vida, which means pure life, to say that everything is good.",
    "Costa Rica is famous for its rainforests, volcanoes and animals like sloths and toucans.",
  ] },
  { code: "191", name: "Croatia", es: "Croacia", continent: "EU", aliases: [], facts: [
    "The necktie comes from Croatia, and the word cravat comes from the word Croat.",
    "Dalmatian dogs, white with black spots, are named after Dalmatia, a region of Croatia.",
    "Plitvice Lakes National Park in Croatia has 16 lakes connected by waterfalls.",
  ] },
  { code: "192", name: "Cuba", es: "Cuba", continent: "NA", aliases: [], facts: [
    "Cuba is the largest island in the Caribbean Sea.",
    "The bee hummingbird, the smallest bird in the world, lives in Cuba.",
    "In Havana, the capital of Cuba, many old American cars from the 1950s are still on the streets.",
  ] },
  { code: "196", name: "Cyprus", es: "Chipre", continent: "EU", aliases: [], facts: [
    "Halloumi, a cheese that you can grill or fry, comes from Cyprus.",
    "According to Greek legend, the goddess Aphrodite was born from the sea near Paphos, in Cyprus.",
    "Cyprus is the third largest island in the Mediterranean Sea.",
  ] },
  { code: "203", name: "Czechia", es: "Chequia", continent: "EU", aliases: ["Czech Republic"], facts: [
    "The astronomical clock in Prague, Czechia, was built in 1410 and still works today.",
    "The word robot was first used in a 1920 play by Karel Capek, a writer from what is now Czechia.",
    "Prague Castle in Czechia is one of the largest castle complexes in the world.",
  ] },
  { code: "208", name: "Denmark", es: "Dinamarca", continent: "EU", aliases: [], facts: [
    "LEGO comes from Denmark; its name comes from the Danish words leg godt, meaning play well.",
    "Greenland, the largest island in the world, is part of the Kingdom of Denmark.",
    "In Denmark, hygge means a cozy feeling, like candles, warm drinks and time with friends.",
  ] },
  { code: "262", name: "Djibouti", es: "Yibuti", continent: "AF", aliases: [], facts: [
    "Lake Assal in Djibouti is the lowest point in Africa, about 155 meters below sea level.",
    "Every winter, whale sharks come to the warm waters off the coast of Djibouti.",
    "In Djibouti, the official languages are French and Arabic.",
  ] },
  { code: "214", name: "Dominican Republic", es: "República Dominicana", continent: "NA", aliases: ["Dominican Rep.","DR"], facts: [
    "Santo Domingo, the capital of the Dominican Republic, is the oldest city founded by Europeans in the Americas.",
    "Merengue and bachata, two popular dances, come from the Dominican Republic.",
    "Baseball is very popular in the Dominican Republic, and many of its players play in the US major leagues.",
  ] },
  { code: "180", name: "DR Congo", es: "República Democrática del Congo", continent: "AF", aliases: ["Democratic Republic of the Congo","Dem. Rep. Congo","DRC","Congo-Kinshasa","Congo Kinshasa","Zaire"], facts: [
    "The Congo River in DR Congo is the deepest river in the world, more than 200 meters deep in places.",
    "Bonobos, close relatives of chimpanzees, live in the wild only in DR Congo.",
    "DR Congo is the second largest country in Africa, after Algeria.",
  ] },
  { code: "218", name: "Ecuador", es: "Ecuador", continent: "SA", aliases: [], facts: [
    "Ecuador is named after the equator, the imaginary line that crosses the country.",
    "The Galapagos Islands, famous for giant tortoises, belong to Ecuador.",
    "The famous Panama hat is actually made in Ecuador, not in Panama.",
  ] },
  { code: "818", name: "Egypt", es: "Egipto", continent: "AF", aliases: [], facts: [
    "The Great Pyramid of Giza, in Egypt, is the only one of the Seven Wonders of the Ancient World still standing.",
    "The Nile, one of the longest rivers in the world, flows through Egypt to the Mediterranean Sea.",
    "Ancient Egyptians wrote with hieroglyphs, a system of writing that uses pictures.",
  ] },
  { code: "222", name: "El Salvador", es: "El Salvador", continent: "NA", aliases: ["Salvador"], facts: [
    "El Salvador is the smallest country in Central America.",
    "Pupusas, thick corn tortillas filled with cheese, beans or pork, are the national dish of El Salvador.",
    "El Salvador is the only country in Central America without a coast on the Caribbean Sea.",
  ] },
  { code: "226", name: "Equatorial Guinea", es: "Guinea Ecuatorial", continent: "AF", aliases: ["Eq. Guinea"], facts: [
    "Equatorial Guinea is the only country in Africa where Spanish is an official language.",
    "Equatorial Guinea has a part on the mainland and several islands, including Bioko.",
    "Bioko Island in Equatorial Guinea is home to rare monkeys, like the drill.",
  ] },
  { code: "232", name: "Eritrea", es: "Eritrea", continent: "AF", aliases: [], facts: [
    "Asmara, the capital of Eritrea, is famous for its modern Italian-style buildings from the 1930s.",
    "Eritrea has a long coast on the Red Sea, with the beautiful Dahlak Islands.",
    "Eritrea has nine recognized ethnic groups, and people speak many languages, like Tigrinya.",
  ] },
  { code: "233", name: "Estonia", es: "Estonia", continent: "EU", aliases: [], facts: [
    "Skype, the video call program, was created by engineers in Estonia.",
    "Estonia has more than 2,000 islands in the Baltic Sea.",
    "Tallinn, the capital of Estonia, has a very well-preserved medieval old town.",
  ] },
  { code: "748", name: "Eswatini", es: "Esuatini", continent: "AF", aliases: ["eSwatini","Swaziland"], facts: [
    "Eswatini changed its name from Swaziland in 2018.",
    "Eswatini is one of the smallest countries in Africa.",
    "Umhlanga, the Reed Dance, is a famous yearly festival in Eswatini.",
  ] },
  { code: "231", name: "Ethiopia", es: "Etiopía", continent: "AF", aliases: [], facts: [
    "Coffee comes from Ethiopia; a legend says a goat herder named Kaldi discovered it.",
    "Ethiopia has its own calendar, with 13 months in a year.",
    "Injera, a soft and sour flatbread, is eaten with almost every meal in Ethiopia.",
  ] },
  { code: "246", name: "Finland", es: "Finlandia", continent: "EU", aliases: [], facts: [
    "Finland has about 188,000 lakes, so it is called the land of a thousand lakes.",
    "Sauna is a Finnish word, and there are millions of saunas in Finland.",
    "Rovaniemi, in the Lapland region of Finland, is known as the official hometown of Santa Claus.",
  ] },
  { code: "250", name: "France", es: "Francia", continent: "EU", aliases: ["French Guiana"], facts: [
    "The Eiffel Tower in Paris, France, was built for a world fair in 1889.",
    "France makes hundreds of different kinds of cheese, like brie and camembert.",
    "French Guiana, in South America, is part of France, and European rockets are launched from there.",
  ] },
  { code: "266", name: "Gabon", es: "Gabón", continent: "AF", aliases: [], facts: [
    "Almost 90 percent of Gabon is covered by rainforest.",
    "In Loango National Park in Gabon, hippos sometimes walk on the beach and swim in the ocean.",
    "Gabon is home to many forest elephants, which are smaller than savanna elephants.",
  ] },
  { code: "270", name: "Gambia", es: "Gambia", continent: "AF", aliases: ["The Gambia"], facts: [
    "The Gambia is the smallest country on mainland Africa.",
    "The Gambia is almost completely surrounded by Senegal, except for its short Atlantic coast.",
    "Many tourists visit The Gambia to watch its hundreds of kinds of colorful birds.",
  ] },
  { code: "268", name: "Georgia", es: "Georgia", continent: "AS", aliases: [], facts: [
    "People in Georgia have made wine in big clay pots called qvevri for about 8,000 years.",
    "Georgia, in the Caucasus, has its own unique alphabet with round, curly letters.",
    "Khachapuri, bread filled with melted cheese and sometimes an egg, is a famous dish in Georgia.",
  ] },
  { code: "276", name: "Germany", es: "Alemania", continent: "EU", aliases: [], facts: [
    "Germany has more than a thousand different kinds of sausages.",
    "In the 1400s, Johannes Gutenberg made a printing press in Germany that changed how books were made.",
    "Oktoberfest, a famous festival with music and traditional clothes, takes place every year in Munich, Germany.",
  ] },
  { code: "288", name: "Ghana", es: "Ghana", continent: "AF", aliases: [], facts: [
    "Ghana is one of the largest producers of cocoa, the bean used to make chocolate.",
    "Lake Volta in Ghana is one of the largest artificial lakes in the world.",
    "Kente, a colorful cloth woven in bright strips, comes from Ghana.",
  ] },
  { code: "300", name: "Greece", es: "Grecia", continent: "EU", aliases: [], facts: [
    "The Olympic Games started in ancient Greece, in a place called Olympia.",
    "Greece has thousands of islands, including Crete and Santorini.",
    "Feta, a white cheese made from sheep's or goat's milk, comes from Greece.",
  ] },
  { code: "304", name: "Greenland", es: "Groenlandia", continent: "NA", aliases: [], facts: [
    "Greenland is the largest island in the world, and it is part of the Kingdom of Denmark.",
    "About 80 percent of Greenland is covered by a thick sheet of ice.",
    "In Greenland, some people still use dog sleds to travel across the snow and ice.",
  ] },
  { code: "320", name: "Guatemala", es: "Guatemala", continent: "NA", aliases: [], facts: [
    "Tikal, in the rainforest of Guatemala, is one of the largest ancient Maya cities.",
    "The quetzal is the national bird of Guatemala, and it is also the name of its money.",
    "Lake Atitlan in Guatemala is surrounded by three tall volcanoes.",
  ] },
  { code: "324", name: "Guinea", es: "Guinea", continent: "AF", aliases: ["Guinea-Conakry"], facts: [
    "Guinea is called the water tower of West Africa because big rivers like the Niger start there.",
    "Guinea has a lot of bauxite, the rock used to make aluminum.",
    "In Guinea, the official language is French, but people also speak Fula, Malinke and Susu.",
  ] },
  { code: "624", name: "Guinea-Bissau", es: "Guinea-Bisáu", continent: "AF", aliases: ["Guinea Bissau"], facts: [
    "The Bijagos Islands of Guinea-Bissau are home to rare hippos that swim in salt water.",
    "In Guinea-Bissau, the official language is Portuguese, but many people speak a Creole language called Kriol.",
    "Cashew nuts are the most important product that Guinea-Bissau sells to other countries.",
  ] },
  { code: "328", name: "Guyana", es: "Guyana", continent: "SA", aliases: [], facts: [
    "Guyana is the only country in South America where English is the official language.",
    "Kaieteur Falls in Guyana is one of the most powerful single-drop waterfalls in the world.",
    "The name Guyana is often said to mean land of many waters.",
  ] },
  { code: "332", name: "Haiti", es: "Haití", continent: "NA", aliases: [], facts: [
    "Haiti shares the island of Hispaniola with the Dominican Republic.",
    "In Haiti, people speak Haitian Creole and French, the two official languages.",
    "In Haiti, many families eat soup joumou, a pumpkin soup, on New Year's Day.",
  ] },
  { code: "340", name: "Honduras", es: "Honduras", continent: "NA", aliases: [], facts: [
    "Copan, in Honduras, has beautiful ruins of an ancient Maya city.",
    "The Bay Islands of Honduras are famous for diving and colorful coral reefs.",
    "Baleadas, flour tortillas filled with beans, cheese and cream, are a popular food in Honduras.",
  ] },
  { code: "348", name: "Hungary", es: "Hungría", continent: "EU", aliases: [], facts: [
    "The Rubik's Cube was invented in Hungary by Erno Rubik in 1974.",
    "Budapest, the capital of Hungary, is famous for its many hot thermal baths.",
    "In Hungary, paprika, a red pepper spice, is very important in dishes like goulash.",
  ] },
  { code: "352", name: "Iceland", es: "Islandia", continent: "EU", aliases: [], facts: [
    "Iceland has many volcanoes and hot springs, and most homes there are heated with hot water from the ground.",
    "In Iceland, you can often see the northern lights in the sky on dark winter nights.",
    "In Iceland, most last names come from the father's first name, like Jonsson or Jonsdottir.",
  ] },
  { code: "356", name: "India", es: "India", continent: "AS", aliases: [], facts: [
    "The Taj Mahal, in Agra, India, is made of white marble and was finished in the 1600s.",
    "Chess probably started in India about 1,500 years ago, as a game called chaturanga.",
    "India makes more films than any other country, and Bollywood movies are famous for songs and dances.",
  ] },
  { code: "360", name: "Indonesia", es: "Indonesia", continent: "AS", aliases: [], facts: [
    "Indonesia is made of more than 17,000 islands, including Java, Sumatra and Bali.",
    "The Komodo dragon, the largest lizard in the world, lives in the wild only in Indonesia.",
    "Borobudur, on the island of Java in Indonesia, is the largest Buddhist temple in the world.",
  ] },
  { code: "364", name: "Iran", es: "Irán", continent: "AS", aliases: [], facts: [
    "Persian carpets from Iran are famous all over the world for their beautiful patterns.",
    "Iran produces most of the world's saffron, a very expensive red spice.",
    "Persepolis, the ruins of an ancient royal city, is in Iran.",
  ] },
  { code: "368", name: "Iraq", es: "Irak", continent: "AS", aliases: [], facts: [
    "Iraq is in ancient Mesopotamia, the land between two rivers, the Tigris and the Euphrates.",
    "One of the first systems of writing, called cuneiform, was invented in what is now Iraq.",
    "Iraq has millions of date palm trees, and dates are a traditional food there.",
  ] },
  { code: "372", name: "Ireland", es: "Irlanda", continent: "EU", aliases: [], facts: [
    "The harp is the national symbol of Ireland, and it appears on Irish euro coins.",
    "Halloween comes from Samhain, an old Celtic festival in Ireland.",
    "There are no wild snakes in Ireland, and a legend says Saint Patrick sent them away.",
  ] },
  { code: "376", name: "Israel", es: "Israel", continent: "AS", aliases: [], facts: [
    "The Dead Sea, on the border of Israel and Jordan, is the lowest place on land on Earth.",
    "In Israel, hummus and falafel are very popular foods.",
    "In Israel, Hebrew, a very old language, became an everyday spoken language again.",
  ] },
  { code: "380", name: "Italy", es: "Italia", continent: "EU", aliases: [], facts: [
    "Italy has two tiny countries inside it: Vatican City and San Marino.",
    "Pizza as we know it today was first made in Naples, Italy.",
    "Venice, in Italy, is built on more than 100 small islands connected by bridges.",
  ] },
  { code: "384", name: "Ivory Coast", es: "Costa de Marfil", continent: "AF", aliases: ["Côte d'Ivoire","Cote d'Ivoire","Cote dIvoire"], facts: [
    "Ivory Coast produces more cocoa beans than any other country in the world.",
    "Yamoussoukro is the official capital of Ivory Coast, but Abidjan is the biggest city.",
    "Attieke, made from cassava, is a popular side dish in Ivory Coast, often eaten with fish.",
  ] },
  { code: "388", name: "Jamaica", es: "Jamaica", continent: "NA", aliases: [], facts: [
    "Reggae music, made famous by Bob Marley, comes from Jamaica.",
    "Usain Bolt, one of the fastest runners in history, is from Jamaica.",
    "Ackee and saltfish is the national dish of Jamaica.",
  ] },
  { code: "392", name: "Japan", es: "Japón", continent: "AS", aliases: [], facts: [
    "Japan is made of four main islands and thousands of smaller ones.",
    "Mount Fuji, a volcano with a snowy top, is the highest mountain in Japan.",
    "In Japan, bullet trains called Shinkansen can travel at about 300 kilometers per hour.",
  ] },
  { code: "400", name: "Jordan", es: "Jordania", continent: "AS", aliases: [], facts: [
    "Petra, in Jordan, is an ancient city carved into pink rock.",
    "The Wadi Rum desert in Jordan has red sand, and it was used to film movies about Mars.",
    "Mansaf, lamb cooked in a yogurt sauce and served with rice, is the national dish of Jordan.",
  ] },
  { code: "398", name: "Kazakhstan", es: "Kazajistán", continent: "AS", aliases: ["Kazakstan"], facts: [
    "Kazakhstan is the largest landlocked country in the world, so it has no coast on the open ocean.",
    "In 1961, Yuri Gagarin started his trip to space from the Baikonur Cosmodrome in Kazakhstan.",
    "Wild apples first grew in Kazakhstan, and the name of the city Almaty comes from the Kazakh word for apple.",
  ] },
  { code: "404", name: "Kenya", es: "Kenia", continent: "AF", aliases: [], facts: [
    "Kenya is famous for its long-distance runners, who often win big marathons around the world.",
    "The equator crosses Kenya, so the country is in both the northern and southern hemispheres.",
    "The Maasai Mara reserve in Kenya is famous for lions, elephants and huge herds of wildebeest.",
  ] },
  { code: "XKX", name: "Kosovo", es: "Kosovo", continent: "EU", aliases: [], facts: [
    "Kosovo is in the Balkans, surrounded by mountains, and it has no coast on the sea.",
    "Flija, made of many thin layers of batter baked slowly over hot coals, is a traditional dish in Kosovo.",
    "The Marble Cave in Gadime, Kosovo, is famous for its white and colorful rock formations.",
  ] },
  { code: "414", name: "Kuwait", es: "Kuwait", continent: "AS", aliases: [], facts: [
    "The Kuwait Towers, three towers with big blue balls, are a famous symbol of Kuwait City.",
    "Kuwait has no rivers, so it gets most of its fresh water from the sea.",
    "Machboos, spiced rice with chicken or lamb, is a favorite dish in Kuwait.",
  ] },
  { code: "417", name: "Kyrgyzstan", es: "Kirguistán", continent: "AS", aliases: ["Kyrgyz Republic"], facts: [
    "Issyk-Kul in Kyrgyzstan is a huge mountain lake that does not freeze in winter.",
    "The flag of Kyrgyzstan shows the top of a yurt, a traditional round tent.",
    "The Epic of Manas, from Kyrgyzstan, is one of the longest poems in the world.",
  ] },
  { code: "418", name: "Laos", es: "Laos", continent: "AS", aliases: [], facts: [
    "Laos is the only landlocked country in Southeast Asia.",
    "The Plain of Jars in Laos has thousands of mysterious ancient stone jars.",
    "Sticky rice is the main food in Laos, and people often eat it with their hands.",
  ] },
  { code: "428", name: "Latvia", es: "Letonia", continent: "EU", aliases: [], facts: [
    "Riga, the capital of Latvia, has hundreds of beautiful Art Nouveau buildings.",
    "About half of Latvia is covered by forests.",
    "Latvia's Song and Dance Festival brings together thousands of singers and dancers.",
  ] },
  { code: "422", name: "Lebanon", es: "Líbano", continent: "AS", aliases: [], facts: [
    "A green cedar tree appears in the middle of the flag of Lebanon.",
    "Tabbouleh, a salad with parsley, tomatoes and bulgur wheat, comes from Lebanon.",
    "Jeita Grotto in Lebanon has beautiful underground caves with a river inside.",
  ] },
  { code: "426", name: "Lesotho", es: "Lesoto", continent: "AF", aliases: [], facts: [
    "Lesotho is completely surrounded by another country, South Africa.",
    "All of Lesotho is more than 1,000 meters above sea level, so it is called the Kingdom in the Sky.",
    "A traditional cone-shaped straw hat, called the mokorotlo, appears on the flag of Lesotho.",
  ] },
  { code: "430", name: "Liberia", es: "Liberia", continent: "AF", aliases: [], facts: [
    "The flag of Liberia looks like the flag of the United States, but it has only one star.",
    "Monrovia, the capital of Liberia, is named after James Monroe, a US president.",
    "Pygmy hippos, small hippos that live in forests, can be found in Liberia.",
  ] },
  { code: "434", name: "Libya", es: "Libia", continent: "AF", aliases: [], facts: [
    "More than 90 percent of Libya is desert.",
    "The Great Man-Made River in Libya carries water from under the desert to the cities.",
    "Leptis Magna, in Libya, has amazing ruins of an ancient Roman city.",
  ] },
  { code: "440", name: "Lithuania", es: "Lituania", continent: "EU", aliases: [], facts: [
    "Basketball is the most popular sport in Lithuania.",
    "Lithuanian is one of the oldest living languages in Europe.",
    "Cepelinai, big potato dumplings shaped like airships, are the national dish of Lithuania.",
  ] },
  { code: "442", name: "Luxembourg", es: "Luxemburgo", continent: "EU", aliases: [], facts: [
    "Luxembourg is one of the smallest countries in Europe.",
    "In 2020, Luxembourg made buses and trains free for everyone in the country.",
    "Luxembourg has three official languages: Luxembourgish, French and German.",
  ] },
  { code: "450", name: "Madagascar", es: "Madagascar", continent: "AF", aliases: [], facts: [
    "Lemurs, animals with big eyes and long tails, live naturally only in Madagascar.",
    "Madagascar is the fourth largest island in the world.",
    "Madagascar produces most of the world's vanilla, used in ice cream and cakes.",
  ] },
  { code: "454", name: "Malawi", es: "Malaui", continent: "AF", aliases: [], facts: [
    "Lake Malawi has more kinds of fish than any other lake in the world.",
    "Malawi is called the warm heart of Africa because its people are very friendly.",
    "Malawi grows a lot of tea, especially in the green hills of the south.",
  ] },
  { code: "458", name: "Malaysia", es: "Malasia", continent: "AS", aliases: [], facts: [
    "The Petronas Twin Towers in Kuala Lumpur, Malaysia, were the tallest buildings in the world from 1998 to 2004.",
    "Rafflesia, a giant flower that smells very bad, grows in the rainforests of Malaysia.",
    "Malaysia is in two parts: one on the Malay Peninsula and one on the island of Borneo.",
  ] },
  { code: "466", name: "Mali", es: "Malí", continent: "AF", aliases: [], facts: [
    "The Great Mosque of Djenne in Mali is the largest mud-brick building in the world.",
    "Timbuktu, in Mali, was an important city of trade and learning hundreds of years ago.",
    "Mali is famous for its music, and the kora is a traditional instrument like a harp.",
  ] },
  { code: "478", name: "Mauritania", es: "Mauritania", continent: "AF", aliases: [], facts: [
    "Mauritania has one of the longest trains in the world, carrying iron ore across the Sahara.",
    "The Richat Structure in Mauritania, called the Eye of the Sahara, is a giant circle you can see from space.",
    "Most of Mauritania is covered by the Sahara Desert.",
  ] },
  { code: "484", name: "Mexico", es: "México", continent: "NA", aliases: [], facts: [
    "The Aztecs and the Maya in Mexico drank chocolate long before it arrived in Europe.",
    "Mexico City is built on an old lake, where the Aztec city of Tenochtitlan once stood.",
    "Every winter, millions of monarch butterflies fly from Canada and the US to forests in Mexico.",
  ] },
  { code: "498", name: "Moldova", es: "Moldavia", continent: "EU", aliases: [], facts: [
    "Moldova has huge underground wine cellars at Milestii Mici, with tunnels many kilometers long.",
    "Moldova is a landlocked country between Romania and Ukraine.",
    "Mamaliga, a thick corn porridge, is a traditional dish in Moldova.",
  ] },
  { code: "496", name: "Mongolia", es: "Mongolia", continent: "AS", aliases: [], facts: [
    "Mongolia is the country with the fewest people per square kilometer in the world.",
    "Many people in Mongolia live in gers, round tents that are easy to move.",
    "The Gobi Desert in Mongolia is famous for dinosaur fossils and even dinosaur eggs.",
  ] },
  { code: "499", name: "Montenegro", es: "Montenegro", continent: "EU", aliases: [], facts: [
    "The name Montenegro means black mountain, after its dark, forest-covered mountains.",
    "The Bay of Kotor in Montenegro looks like a fjord, surrounded by high mountains.",
    "The Tara River Canyon in Montenegro is one of the deepest canyons in Europe.",
  ] },
  { code: "504", name: "Morocco", es: "Marruecos", continent: "AF", aliases: [], facts: [
    "The University of al-Qarawiyyin in Fez, Morocco, started in 859 and is often called the oldest university still open.",
    "Chefchaouen, a town in Morocco, is famous for its blue streets and houses.",
    "In Morocco, tajine is a stew cooked slowly in a clay pot with a tall cone-shaped lid.",
  ] },
  { code: "508", name: "Mozambique", es: "Mozambique", continent: "AF", aliases: [], facts: [
    "Mozambique has a long coast on the Indian Ocean, with beautiful islands like the Bazaruto Archipelago.",
    "The Island of Mozambique, a small island with old colorful buildings, gave the country its name.",
    "Piri-piri, a spicy chili sauce, is very popular in the food of Mozambique.",
  ] },
  { code: "104", name: "Myanmar", es: "Myanmar", continent: "AS", aliases: ["Burma"], facts: [
    "The Shwedagon Pagoda in Yangon, Myanmar, is covered in gold.",
    "Bagan, in Myanmar, has more than 2,000 ancient temples on a wide plain.",
    "In Myanmar, many people put thanaka, a yellow paste made from tree bark, on their faces.",
  ] },
  { code: "516", name: "Namibia", es: "Namibia", continent: "AF", aliases: [], facts: [
    "The Namib Desert in Namibia is one of the oldest deserts in the world.",
    "Namibia has some of the tallest sand dunes in the world, near Sossusvlei.",
    "The Hoba meteorite in Namibia is the largest known meteorite on Earth, and it is still where it fell.",
  ] },
  { code: "524", name: "Nepal", es: "Nepal", continent: "AS", aliases: [], facts: [
    "Mount Everest, the highest mountain in the world, is on the border of Nepal and China.",
    "The flag of Nepal is the only national flag that is not a rectangle.",
    "Momos, small dumplings filled with meat or vegetables, are a favorite snack in Nepal.",
  ] },
  { code: "528", name: "Netherlands", es: "Países Bajos", continent: "EU", aliases: ["The Netherlands","Holland"], facts: [
    "About a quarter of the Netherlands is below sea level.",
    "There are more bicycles than people in the Netherlands.",
    "The Netherlands is famous for its windmills and huge fields of colorful tulips.",
  ] },
  { code: "554", name: "New Zealand", es: "Nueva Zelanda", continent: "OC", aliases: [], facts: [
    "The kiwi, a bird that cannot fly, is a national symbol of New Zealand.",
    "The Lord of the Rings films were made in New Zealand.",
    "The haka is a traditional Maori dance, and New Zealand's rugby team performs it before games.",
  ] },
  { code: "558", name: "Nicaragua", es: "Nicaragua", continent: "NA", aliases: [], facts: [
    "Nicaragua is the largest country in Central America.",
    "Lake Nicaragua is a freshwater lake, but bull sharks can swim into it from the sea.",
    "Nicaragua is often called the land of lakes and volcanoes.",
  ] },
  { code: "562", name: "Niger", es: "Níger", continent: "AF", aliases: [], facts: [
    "Niger is named after the Niger River, which flows through the southwest of the country.",
    "Most of Niger is covered by the Sahara Desert.",
    "Nigersaurus, a dinosaur with hundreds of small teeth, is named after Niger, where its fossils were found.",
  ] },
  { code: "566", name: "Nigeria", es: "Nigeria", continent: "AF", aliases: [], facts: [
    "Nigeria has the largest population of any country in Africa.",
    "Nigeria's film industry, called Nollywood, is one of the biggest in the world.",
    "Jollof rice, cooked with tomatoes, peppers and spices, is a very popular dish in Nigeria.",
  ] },
  { code: "408", name: "North Korea", es: "Corea del Norte", continent: "AS", aliases: [], facts: [
    "Mount Paektu, a volcano with a lake on top, is the highest mountain in North Korea.",
    "Naengmyeon, cold buckwheat noodles, is a famous dish from North Korea, especially from Pyongyang.",
    "In North Korea, people speak Korean and write with the Korean alphabet.",
  ] },
  { code: "807", name: "North Macedonia", es: "Macedonia del Norte", continent: "EU", aliases: ["Macedonia"], facts: [
    "Lake Ohrid, in North Macedonia, is one of the oldest and deepest lakes in Europe.",
    "Mother Teresa was born in Skopje, the capital of North Macedonia.",
    "Tavce gravce, baked beans in a clay pot, is a national dish of North Macedonia.",
  ] },
  { code: "578", name: "Norway", es: "Noruega", continent: "EU", aliases: [], facts: [
    "Norway has many fjords, long and narrow arms of the sea between high mountains.",
    "In the north of Norway, the sun does not set for weeks in summer; this is called the midnight sun.",
    "The cheese slicer, a simple kitchen tool, was invented in Norway in 1925.",
  ] },
  { code: "512", name: "Oman", es: "Omán", continent: "AS", aliases: [], facts: [
    "Frankincense, a resin with a sweet smell, has been collected from trees in Oman for thousands of years.",
    "Oman has hundreds of old forts and castles, such as the round tower of Nizwa Fort.",
    "Green sea turtles lay their eggs on the beaches of Ras al Jinz in Oman.",
  ] },
  { code: "586", name: "Pakistan", es: "Pakistán", continent: "AS", aliases: [], facts: [
    "The Indus River, one of the longest rivers in Asia, flows through the whole length of Pakistan.",
    "Cricket is the most popular sport in Pakistan.",
    "Mohenjo-daro, in Pakistan, has the ruins of a very old city from the Indus Valley civilization.",
  ] },
  { code: "275", name: "Palestine", es: "Palestina", continent: "AS", aliases: ["State of Palestine","Palestinian Territories"], facts: [
    "Olive trees are very important in Palestine, and olive oil is used in many dishes.",
    "Musakhan, chicken with onions and sumac on flatbread, is a traditional dish in Palestine.",
    "Tatreez is traditional embroidery from Palestine, with colorful patterns on dresses.",
  ] },
  { code: "591", name: "Panama", es: "Panamá", continent: "NA", aliases: [], facts: [
    "The Panama Canal in Panama lets ships travel between the Atlantic and Pacific Oceans.",
    "Panama connects Central America with South America, and in one part it is only about 50 kilometers wide.",
    "In Panama, the money is called the balboa, but people also use the US dollar.",
  ] },
  { code: "598", name: "Papua New Guinea", es: "Papúa Nueva Guinea", continent: "OC", aliases: ["PNG"], facts: [
    "People in Papua New Guinea speak more than 800 languages, more than in any other country.",
    "A bird of paradise, a bird with very colorful feathers, appears on the flag of Papua New Guinea.",
    "Papua New Guinea shares the big island of New Guinea with Indonesia.",
  ] },
  { code: "600", name: "Paraguay", es: "Paraguay", continent: "SA", aliases: [], facts: [
    "Most people in Paraguay speak two languages: Spanish and Guarani.",
    "The Itaipu Dam, shared by Paraguay and Brazil, is one of the largest hydroelectric dams in the world.",
    "In Paraguay, people love terere, a cold herbal drink like mate.",
  ] },
  { code: "604", name: "Peru", es: "Perú", continent: "SA", aliases: [], facts: [
    "Machu Picchu, an old Inca city high in the Andes mountains, is the most famous place in Peru.",
    "Potatoes were first grown in the Andes, and Peru has thousands of different kinds of potatoes.",
    "Ceviche, raw fish cooked in lime juice with onion and chili, is a famous dish from Peru.",
  ] },
  { code: "608", name: "Philippines", es: "Filipinas", continent: "AS", aliases: ["The Philippines"], facts: [
    "The Philippines is made of more than 7,000 islands.",
    "The Chocolate Hills in the Philippines are round hills that turn brown in the dry season.",
    "In the Philippines, colorful jeepneys are a popular and cheap way to travel.",
  ] },
  { code: "616", name: "Poland", es: "Polonia", continent: "EU", aliases: [], facts: [
    "Marie Curie, the first woman to win a Nobel Prize, was born in Poland.",
    "The Wieliczka Salt Mine in Poland has rooms and statues made completely of salt.",
    "Pierogi, dumplings filled with potato, cheese or meat, are a favorite food in Poland.",
  ] },
  { code: "620", name: "Portugal", es: "Portugal", continent: "EU", aliases: [], facts: [
    "Portugal produces about half of the world's cork, used to close wine bottles.",
    "Pasteis de nata, small custard tarts, are a famous sweet from Lisbon, Portugal.",
    "Fado, a style of sad and beautiful music, comes from Portugal.",
  ] },
  { code: "630", name: "Puerto Rico", es: "Puerto Rico", continent: "NA", aliases: [], facts: [
    "Puerto Rico is a Caribbean island linked to the United States, and its people are US citizens.",
    "Puerto Rico has special bays where the water glows blue at night because of tiny living things.",
    "The coqui, a tiny frog that sings ko-KEE at night, is a symbol of Puerto Rico.",
  ] },
  { code: "634", name: "Qatar", es: "Catar", continent: "AS", aliases: [], facts: [
    "Qatar is a small peninsula, and its only land border is with Saudi Arabia.",
    "Qatar hosted the 2022 FIFA World Cup, the first World Cup in the Middle East.",
    "In Qatar, at Khor Al Adaid, big sand dunes go right down to the sea.",
  ] },
  { code: "178", name: "Republic of the Congo", es: "República del Congo", continent: "AF", aliases: ["Congo","Congo-Brazzaville","Congo Brazzaville","Republic of Congo"], facts: [
    "Brazzaville, capital of the Republic of the Congo, faces Kinshasa across the river; they are very close capitals.",
    "Odzala-Kokoua National Park in the Republic of the Congo is home to many western lowland gorillas.",
    "The equator crosses the Republic of the Congo.",
  ] },
  { code: "642", name: "Romania", es: "Rumania", continent: "EU", aliases: [], facts: [
    "Bran Castle in Romania is famous as Dracula's Castle.",
    "The Palace of the Parliament in Bucharest, Romania, is one of the heaviest buildings in the world.",
    "The Danube Delta in Romania is home to pelicans and hundreds of kinds of birds.",
  ] },
  { code: "643", name: "Russia", es: "Rusia", continent: "EU", aliases: ["Russian Federation"], facts: [
    "Russia is the largest country in the world, and it has 11 time zones.",
    "Lake Baikal in Russia is the deepest lake in the world, more than 1,600 meters deep.",
    "The Trans-Siberian Railway in Russia goes from Moscow to Vladivostok, more than 9,000 kilometers.",
  ] },
  { code: "646", name: "Rwanda", es: "Ruanda", continent: "AF", aliases: [], facts: [
    "Rwanda is called the land of a thousand hills.",
    "Rwanda banned plastic bags in 2008, and its streets are known for being very clean.",
    "Mountain gorillas live in Volcanoes National Park, in the north of Rwanda.",
  ] },
  { code: "682", name: "Saudi Arabia", es: "Arabia Saudita", continent: "AS", aliases: [], facts: [
    "Saudi Arabia has no permanent rivers, only dry valleys called wadis.",
    "The Rub' al Khali, or Empty Quarter, in Saudi Arabia is one of the largest sand deserts in the world.",
    "In Saudi Arabia, people traditionally offer guests dates and Arabic coffee.",
  ] },
  { code: "686", name: "Senegal", es: "Senegal", continent: "AF", aliases: [], facts: [
    "Dakar, the capital of Senegal, is the most western city of mainland Africa.",
    "Lake Retba in Senegal is famous for its pink water.",
    "Thieboudienne, fish with rice and vegetables, is the national dish of Senegal.",
  ] },
  { code: "688", name: "Serbia", es: "Serbia", continent: "EU", aliases: [], facts: [
    "Belgrade, the capital of Serbia, is where the Sava and Danube rivers meet.",
    "Serbia is one of the biggest producers of raspberries in the world.",
    "Novak Djokovic, one of the best tennis players in history, is from Serbia.",
  ] },
  { code: "694", name: "Sierra Leone", es: "Sierra Leona", continent: "AF", aliases: [], facts: [
    "The name Sierra Leone comes from Portuguese words meaning lion mountains.",
    "Freetown, the capital of Sierra Leone, is between green hills and the Atlantic Ocean.",
    "In Sierra Leone, many people speak Krio, a language based on English.",
  ] },
  { code: "703", name: "Slovakia", es: "Eslovaquia", continent: "EU", aliases: [], facts: [
    "Spis Castle in Slovakia is one of the largest castle sites in Central Europe.",
    "The High Tatras are the highest mountains in Slovakia, popular for hiking and skiing.",
    "Bryndzove halusky, small potato dumplings with sheep cheese, is the national dish of Slovakia.",
  ] },
  { code: "705", name: "Slovenia", es: "Eslovenia", continent: "EU", aliases: [], facts: [
    "More than half of Slovenia is covered by forests.",
    "Postojna Cave in Slovenia is home to the olm, a blind salamander that lives in dark water.",
    "Lake Bled in Slovenia has a tiny island with a church in the middle of the lake.",
  ] },
  { code: "706", name: "Somalia", es: "Somalia", continent: "AF", aliases: ["Somaliland"], facts: [
    "Somalia has the longest coastline of any country on mainland Africa.",
    "Camels are very important in Somalia, and camel milk is a popular drink there.",
    "In Somalia, many people eat canjeero, a soft bread like a thin pancake, for breakfast.",
  ] },
  { code: "710", name: "South Africa", es: "Sudáfrica", continent: "AF", aliases: [], facts: [
    "South Africa has three capital cities: Pretoria, Cape Town and Bloemfontein.",
    "South Africa has many official languages, including Zulu, Xhosa, Afrikaans and English.",
    "In South Africa, you can see African penguins on beaches near Cape Town.",
  ] },
  { code: "410", name: "South Korea", es: "Corea del Sur", continent: "AS", aliases: ["Korea"], facts: [
    "Hangul, the Korean alphabet used in South Korea, was created by King Sejong in the 1400s.",
    "Kimchi, spicy fermented cabbage, is served with almost every meal in South Korea.",
    "Taekwondo, a martial art with fast high kicks, comes from South Korea.",
  ] },
  { code: "728", name: "South Sudan", es: "Sudán del Sur", continent: "AF", aliases: ["S. Sudan"], facts: [
    "South Sudan became an independent country in 2011.",
    "The Sudd, in South Sudan, is one of the largest wetlands in the world.",
    "In South Sudan, huge herds of antelopes called white-eared kob make one of the biggest animal migrations on Earth.",
  ] },
  { code: "724", name: "Spain", es: "España", continent: "EU", aliases: [], facts: [
    "Ceuta and Melilla are two cities of Spain on the coast of North Africa.",
    "Every August, people throw tomatoes at each other at La Tomatina festival in Bunol, Spain.",
    "The Sagrada Familia church in Barcelona, Spain, was designed by Antoni Gaudi, and building work started in 1882.",
  ] },
  { code: "144", name: "Sri Lanka", es: "Sri Lanka", continent: "AS", aliases: [], facts: [
    "Sri Lanka is famous for its tea, which is often called Ceylon tea.",
    "Sigiriya, in Sri Lanka, is a giant rock with the ruins of an ancient palace on top.",
    "In the dry season, hundreds of wild elephants gather at Minneriya National Park in Sri Lanka.",
  ] },
  { code: "729", name: "Sudan", es: "Sudán", continent: "AF", aliases: [], facts: [
    "Sudan has more ancient pyramids than Egypt; they were built by the kings of Kush.",
    "In Khartoum, the capital of Sudan, the Blue Nile and the White Nile meet to form one river.",
    "Much of the world's gum arabic, used in sweets and soft drinks, comes from acacia trees in Sudan.",
  ] },
  { code: "740", name: "Suriname", es: "Surinam", continent: "SA", aliases: ["Surinam"], facts: [
    "Suriname is the smallest independent country in South America.",
    "In Suriname, the official language is Dutch, but many people also speak Sranan Tongo.",
    "Most of Suriname is covered by thick tropical rainforest.",
  ] },
  { code: "752", name: "Sweden", es: "Suecia", continent: "EU", aliases: [], facts: [
    "IKEA, the famous furniture company, was started in Sweden in 1943.",
    "The Icehotel in northern Sweden is built again from ice and snow every winter.",
    "In Sweden, people love fika, a coffee break with cake or cinnamon buns.",
  ] },
  { code: "756", name: "Switzerland", es: "Suiza", continent: "EU", aliases: [], facts: [
    "Switzerland has four national languages: German, French, Italian and Romansh.",
    "Milk chocolate was invented in Switzerland in the 1870s.",
    "The Swiss Army knife, a small tool with many blades, comes from Switzerland.",
  ] },
  { code: "760", name: "Syria", es: "Siria", continent: "AS", aliases: [], facts: [
    "Damascus, the capital of Syria, is one of the oldest cities in the world where people still live.",
    "Aleppo soap, made with olive oil and laurel oil, comes from Syria.",
    "Damask, a type of fabric with patterns, is named after Damascus in Syria.",
  ] },
  { code: "158", name: "Taiwan", es: "Taiwán", continent: "AS", aliases: [], facts: [
    "Bubble tea, a sweet drink with chewy tapioca balls, was invented in Taiwan in the 1980s.",
    "Taipei 101, a skyscraper in Taiwan, was the tallest building in the world from 2004 to 2010.",
    "Taiwan has many night markets, famous for street food like fried chicken and stinky tofu.",
  ] },
  { code: "762", name: "Tajikistan", es: "Tayikistán", continent: "AS", aliases: [], facts: [
    "More than 90 percent of Tajikistan is covered by mountains.",
    "The Pamir Highway, one of the highest roads in the world, crosses Tajikistan.",
    "Qurutob, bread with a yogurt sauce, onions and tomatoes, is a national dish of Tajikistan.",
  ] },
  { code: "834", name: "Tanzania", es: "Tanzania", continent: "AF", aliases: [], facts: [
    "Mount Kilimanjaro in Tanzania is the highest mountain in Africa, at almost 5,900 meters.",
    "In Tanzania, the Serengeti is famous for the great migration of millions of wildebeest and zebras.",
    "Zanzibar, an island of Tanzania, is called the Spice Island because it grows cloves and other spices.",
  ] },
  { code: "764", name: "Thailand", es: "Tailandia", continent: "AS", aliases: [], facts: [
    "Bangkok, the capital of Thailand, has a very long ceremonial name, one of the longest place names in the world.",
    "The elephant is the national animal of Thailand.",
    "Pad thai, fried rice noodles with egg, peanuts and lime, is a famous dish from Thailand.",
  ] },
  { code: "626", name: "Timor-Leste", es: "Timor Oriental", continent: "AS", aliases: ["East Timor","Timor Leste"], facts: [
    "Timor-Leste shares the island of Timor with Indonesia.",
    "In Timor-Leste, the two official languages are Tetum and Portuguese.",
    "Timor-Leste grows coffee in its mountains, and it is one of the country's most famous products.",
  ] },
  { code: "768", name: "Togo", es: "Togo", continent: "AF", aliases: [], facts: [
    "Togo is a long, narrow country with a coast of only about 56 kilometers.",
    "In the north of Togo, the Batammariba people build tall mud houses that look like small castles.",
    "Fufu, a soft dough made from yams or cassava, is a popular food in Togo.",
  ] },
  { code: "788", name: "Tunisia", es: "Túnez", continent: "AF", aliases: [], facts: [
    "Some Star Wars scenes were filmed in Tunisia, and the planet Tatooine is named after the town of Tataouine.",
    "The ruins of the ancient city of Carthage are near Tunis, the capital of Tunisia.",
    "Harissa, a spicy red chili paste, comes from Tunisia.",
  ] },
  { code: "792", name: "Turkey", es: "Turquía", continent: "AS", aliases: ["Türkiye","Turkiye"], facts: [
    "Istanbul, in Turkey, is a city on two continents, Europe and Asia.",
    "Tulips were grown in Turkey long before they became famous in the Netherlands.",
    "Cappadocia, in Turkey, is famous for hot-air balloons and tall rock towers called fairy chimneys.",
  ] },
  { code: "795", name: "Turkmenistan", es: "Turkmenistán", continent: "AS", aliases: [], facts: [
    "The Karakum Desert, a large desert of sand and dunes, covers most of Turkmenistan.",
    "Akhal-Teke horses, famous for their shiny golden coats, come from Turkmenistan.",
    "The flag of Turkmenistan shows five traditional carpet designs.",
  ] },
  { code: "800", name: "Uganda", es: "Uganda", continent: "AF", aliases: [], facts: [
    "About half of the world's mountain gorillas live in Uganda, in the Bwindi forest.",
    "The Nile River starts its long journey from Lake Victoria, near the town of Jinja in Uganda.",
    "The flag of Uganda shows a grey crowned crane, a bird with a gold crown of feathers.",
  ] },
  { code: "804", name: "Ukraine", es: "Ucrania", continent: "EU", aliases: [], facts: [
    "Borscht, a red soup made with beets, is a famous dish from Ukraine.",
    "Ukraine is the largest country that is completely in Europe.",
    "Ukraine has huge fields of sunflowers, and the sunflower is a symbol of the country.",
  ] },
  { code: "784", name: "United Arab Emirates", es: "Emiratos Árabes Unidos", continent: "AS", aliases: ["UAE","Emirates"], facts: [
    "The Burj Khalifa in Dubai, in the United Arab Emirates, is more than 800 meters tall.",
    "The United Arab Emirates is made of seven emirates, including Abu Dhabi and Dubai.",
    "Falconry, hunting with trained falcons, is a popular tradition in the United Arab Emirates.",
  ] },
  { code: "826", name: "United Kingdom", es: "Reino Unido", continent: "EU", aliases: ["UK","U.K.","Great Britain","Britain","England"], facts: [
    "The United Kingdom is made of four countries: England, Scotland, Wales and Northern Ireland.",
    "In London, in the United Kingdom, Big Ben is the name of the big bell, not the tower.",
    "The first official rules of modern football were written in England in 1863.",
  ] },
  { code: "840", name: "United States", es: "Estados Unidos", continent: "NA", aliases: ["United States of America","USA","US","U.S.","U.S.A.","America","The United States"], facts: [
    "The United States has 50 states, and its flag has one white star for each state.",
    "Yellowstone, in the United States, became the first national park in the world in 1872.",
    "The Grand Canyon in the United States was made by the Colorado River over millions of years.",
  ] },
  { code: "858", name: "Uruguay", es: "Uruguay", continent: "SA", aliases: [], facts: [
    "Uruguay won the first football World Cup in 1930, and it was also the host country.",
    "In Uruguay, many people carry a thermos of hot water so they can drink mate all day.",
    "Uruguay has many more cows than people, and beef is a big part of its food.",
  ] },
  { code: "860", name: "Uzbekistan", es: "Uzbekistán", continent: "AS", aliases: [], facts: [
    "Uzbekistan is one of only two doubly landlocked countries, so its neighbors have no ocean coast either.",
    "The beautiful city of Samarkand in Uzbekistan was an important stop on the ancient Silk Road.",
    "Plov, a rice dish with meat, carrots and onions, is the national dish of Uzbekistan.",
  ] },
  { code: "862", name: "Venezuela", es: "Venezuela", continent: "SA", aliases: [], facts: [
    "Angel Falls in Venezuela is the highest waterfall in the world, at 979 meters.",
    "Arepas, round corn cakes filled with cheese, meat or beans, are a favorite food in Venezuela.",
    "The name Venezuela means little Venice, because explorers saw houses built over the water.",
  ] },
  { code: "704", name: "Vietnam", es: "Vietnam", continent: "AS", aliases: ["Viet Nam"], facts: [
    "Ha Long Bay in Vietnam has more than a thousand limestone islands rising from green water.",
    "Vietnam is one of the largest coffee producers in the world.",
    "Pho, a noodle soup with herbs and beef or chicken, is a famous dish from Vietnam.",
  ] },
  { code: "732", name: "Western Sahara", es: "Sahara Occidental", continent: "AF", aliases: ["W. Sahara","Sahrawi Republic"], facts: [
    "Western Sahara is mostly desert, with very little rain and a long coast on the Atlantic Ocean.",
    "In Western Sahara, people traditionally drink sweet green tea with mint, served in three small glasses.",
    "Camels are very important in Western Sahara, and people drink their milk and use them to travel.",
  ] },
  { code: "887", name: "Yemen", es: "Yemen", continent: "AS", aliases: [], facts: [
    "Shibam, in Yemen, has tall old mud-brick houses and is called the Manhattan of the desert.",
    "Socotra Island, part of Yemen, has strange dragon's blood trees that grow nowhere else.",
    "Mocha coffee is named after the old port of Mocha in Yemen.",
  ] },
  { code: "894", name: "Zambia", es: "Zambia", continent: "AF", aliases: [], facts: [
    "At Victoria Falls in Zambia, brave visitors swim in the Devil's Pool, right at the edge of the waterfall.",
    "South Luangwa National Park in Zambia is famous for walking safaris.",
    "Zambia is named after the Zambezi River, which flows through the country.",
  ] },
  { code: "716", name: "Zimbabwe", es: "Zimbabue", continent: "AF", aliases: [], facts: [
    "Victoria Falls, on the border of Zimbabwe and Zambia, is called the smoke that thunders.",
    "Great Zimbabwe, an old city made of stone walls, gave the country its name.",
    "Lake Kariba, between Zimbabwe and Zambia, is one of the largest artificial lakes in the world.",
  ] },
];
