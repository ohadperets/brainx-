// "חזרה למבחן" — grade 6 English (EFL) practice exams 1–3. Original texts and items written for BrainX
// (nothing copied from any exam or textbook). Each exam: two reading texts of different types,
// vocabulary (Lexical Band I Core II), grammar (Grammar Band I, grade-6 level) and sentence writing.
// No listening and no picture items (the app has no audio/images in exams).
//
// Calibration sources (structure, text types, length and item style only):
//   - English Curriculum 2020, Elementary: https://meyda.education.gov.il/files/Mazkirut_Pedagogit/English/curriculum2020Elementary.pdf
//   - Lexical Band I (Core II): https://meyda.education.gov.il/files/Mazkirut_Pedagogit/English/CurriculumFilesAugust21/LexicalBand1.pdf
//   - Grammar Band I: https://meyda.education.gov.il/files/Mazkirut_Pedagogit/English/CurriculumFilesAugust21/GrammarBandI.pdf
//   - RAMA Tnufa grade-6 English specification 2027: https://meyda.education.gov.il/files/Rama/Mifrat_Eng_LangH_6_2027.pdf
//   - RAMA grade-6 English 2026 page: https://rama.gov.il/assessments/tnufa-eng-6-2026
// Curriculum topics (references/curriculum/english/grade-6.md): english-6-reading-comprehension,
//   english-6-text-types, english-6-inference-critical-thinking, english-6-vocabulary-band1-core2,
//   english-6-lexical-chunks-phrasal-verbs, english-6-past-simple, english-6-past-to-be,
//   english-6-present-simple, english-6-present-progressive, english-6-future-will-going-to,
//   english-6-modals-can-must, english-6-comparatives, english-6-superlatives,
//   english-6-quantifiers-countable, english-6-possessives-pronouns, english-6-questions-wh,
//   english-6-there-is-are, english-6-conjunctions-because, english-6-prepositions, english-6-adverbs,
//   english-6-writing-sentences, english-6-spelling-punctuation.
// Build: node tools/build-exam-review.mjs
import { custom } from '../../tools/exam-kit.mjs';

export default [
// ===================== Test 1 =====================
{ id: 'g6-eng-1', title: 'Test 1', subtitle: 'Reading · Vocabulary · Grammar', parts: [
  { id: 'a', title: 'חלק א: Reading – An Email', passage: { title: 'A Trip to the Forest', text:
`Hi Maya,

Guess what! Last Thursday my class went on a trip to the Carmel forest. We left school at eight o'clock in the morning, and the bus ride took almost two hours. I sat next to Dana, and we played word games all the way.

When we arrived, our guide, Avi, told us to be careful because the path was narrow and wet. We climbed for an hour, and then we stopped near a small river for lunch. I ate a cheese sandwich and an apple. Itai forgot his lunch at home, so I gave him half of my sandwich. He was very thankful!

In the afternoon, it started to rain. We didn't have umbrellas, so we ran into a big cave (מערה). It was dark and a little scary, but Avi turned on his flashlight (פנס) and showed us some bats (עטלפים) sleeping on the rocks above us. Dana was afraid of them, but I thought they were wonderful.

We got home at six o'clock, wet and tired but very happy. Next month we are going to visit the science museum in Jerusalem. I can't wait!

Write back soon and tell me about your new school.

Love,
Noa` }, questions: [
    custom('Why did Noa write this email?', 'To tell Maya about her class trip',
      ['To invite Maya to the museum', 'To ask Maya about homework', 'To tell Maya about her new school'],
      'רוב המייל מתאר את הטיול ליער (Last Thursday my class went on a trip…). מאיה היא זו שעברה לבית ספר חדש – נועה רק שואלת עליו בסוף.'),
    custom('How long was the bus ride?', 'A little less than two hours',
      ['More than two hours', 'About one hour', 'Six hours'],
      'כתוב: the bus ride took almost two hours. almost = כמעט, כלומר קצת פחות משעתיים.'),
    custom('Why did Avi tell the children to be careful?', 'The path was narrow and wet.',
      ['It was raining hard.', 'There were bats on the path.', 'The river was very deep.'],
      'כתוב: to be careful because the path was narrow and wet. הגשם התחיל רק אחר הצהריים.'),
    custom('"He was very thankful!" Who does "He" refer to?', 'Itai',
      ['Avi', 'Noa\'s teacher', 'The bus driver'],
      'המשפט הקודם: Itai forgot his lunch… so I gave him half of my sandwich. איתי קיבל חצי כריך, ולכן הוא היה אסיר תודה.'),
    custom('Which sentence is TRUE according to the email?', 'Noa shared her lunch with a classmate.',
      ['Dana loved the bats.', 'The children took umbrellas.', 'The class got home at eight.'],
      'נועה נתנה לאיתי חצי מהכריך שלה. דנה פחדה מהעטלפים, לא היו להם מטריות (We didn\'t have umbrellas), והם חזרו בשש.'),
    custom('How did Noa feel at the end of the day?', 'Tired but happy',
      ['Bored and hungry', 'Scared and unhappy', 'Angry with Dana'],
      'כתוב: We got home at six o\'clock, wet and tired but very happy.'),
    custom('What is Noa\'s class going to do next month?', 'Visit a science museum',
      ['Go back to the forest', 'Visit Maya\'s school', 'Sleep in a cave'],
      'are going to = תוכנית לעתיד: Next month we are going to visit the science museum in Jerusalem.'),
  ] },
  { id: 'b', title: 'חלק ב: Reading – A Notice', passage: { title: 'Sunny Days Summer Camp', text:
`Are you between 9 and 12 years old? Do you love sports, art and nature? Then Sunny Days Summer Camp is the place for you!

When: July 3 – July 27, Sunday to Thursday, 8:30 a.m. – 1:30 p.m.
Where: Oak Hill School, 14 Rose Street

What can you do at camp?
Every morning starts with a swimming lesson in the school pool. After that, campers choose one activity: football, painting, drama or cooking. On Thursdays, we go on a short trip to the beach, the zoo or the forest.

What do you need to bring?
Bring a hat, a water bottle, a towel and a healthy snack. Please don't bring phones or money. You must wear sports shoes every day.

How much does it cost?
One week costs 450 shekels. If you join for all four weeks, you pay only 1,500 shekels. Brothers and sisters get a 10% discount (הנחה).

How do I join?
Fill in the form on our website before June 15. Places are limited, so don't wait!

Questions? Call Ronit at 03-555-0123 between 4 and 7 p.m.` }, questions: [
    custom('Who is this notice for?', 'Children aged 9 to 12',
      ['Parents of babies', 'Teachers at Oak Hill', 'Children under 9'],
      'השורה הראשונה: Are you between 9 and 12 years old? … the place for you!'),
    custom('What do all campers do first every morning?', 'Have a swimming lesson',
      ['Play football', 'Go to the beach', 'Cook a snack'],
      'כתוב: Every morning starts with a swimming lesson. כדורגל ובישול הם פעילויות בחירה אחר כך.'),
    custom('On which day do campers go on trips?', 'Thursday',
      ['Sunday', 'Friday', 'Every day'],
      'כתוב: On Thursdays, we go on a short trip. ביום שישי אין קייטנה (Sunday to Thursday).'),
    custom('What must campers NOT bring?', 'A phone',
      ['A hat', 'A towel', 'A water bottle'],
      'כתוב: Please don\'t bring phones or money. כובע, מגבת ובקבוק מים צריך להביא.'),
    custom('Yoav is going to camp for all four weeks. How much will he pay?', '1,500 shekels',
      ['1,800 shekels', '450 shekels', '1,350 shekels'],
      'מי שנרשם לכל ארבעת השבועות משלם only 1,500 shekels (ולא 4 × 450 = 1,800). ההנחה של 10% היא רק לאחים.'),
    custom('"Places are limited, so don\'t wait!" What does "limited" mean here?', 'There aren\'t many places.',
      ['The places are free.', 'The places are far away.', 'There are a lot of places.'],
      'limited = מוגבל. אם אין הרבה מקומות, כדאי להירשם מהר – so don\'t wait!'),
    custom('When can you call Ronit?', 'At 5 p.m.',
      ['At 9 a.m.', 'At 1:30 p.m.', 'At 8 p.m.'],
      'אפשר להתקשר between 4 and 7 p.m. – בין 4 ל-7 אחר הצהריים. רק 5 p.m. נמצא בטווח.'),
  ] },
  { id: 'c', title: 'חלק ג: Vocabulary', questions: [
    custom('I\'m not hungry anymore. My stomach is ___.', 'full',
      ['empty', 'lazy', 'narrow'],
      'full = מלא. מי שלא רעב – הבטן שלו מלאה. empty = ריקה (ההפך).'),
    custom('Please ___ the light. It\'s too dark in here.', 'turn on',
      ['turn off', 'put away', 'take off'],
      'turn on = להדליק. כשחשוך מדליקים את האור. turn off = לכבות.'),
    custom('The opposite of "noisy" is ___.', 'quiet',
      ['loud', 'strange', 'huge'],
      'noisy = רועש, וההפך שלו quiet = שקט. loud דומה במשמעות ל-noisy.'),
    custom('My grandmother can\'t see well without her ___.', 'glasses',
      ['suitcase', 'umbrella', 'pocket'],
      'glasses = משקפיים – צריך אותם כדי לראות טוב.'),
    custom('Don\'t forget to ___ your suitcase. We are flying to Rome tonight.', 'pack',
      ['feed', 'steal', 'kick'],
      'pack = לארוז. לפני טיסה אורזים את המזוודה (suitcase).'),
    custom('I made a ___ in my homework, so my teacher asked me to fix it.', 'mistake',
      ['message', 'notice', 'ruler'],
      'mistake = טעות. מתקנים (fix) טעות.'),
  ] },
  { id: 'd', title: 'חלק ד: Grammar', questions: [
    custom('Yesterday we ___ to the beach with our cousins.', 'went',
      ['go', 'goes', 'going'],
      'Yesterday = עבר. הפועל go אינו רגיל, ובעבר פשוט הוא went: Yesterday we went to the beach.'),
    custom('Look! The baby ___ right now.', 'is sleeping',
      ['sleeps', 'slept', 'sleep'],
      'Look! ו-right now מראים שזה קורה עכשיו – Present Progressive: is + sleeping.'),
    custom('My brother ___ like spinach.', 'doesn\'t',
      ['don\'t', 'isn\'t', 'not'],
      'שלילה בהווה פשוט עם he/she/it (my brother = he): doesn\'t + פועל: My brother doesn\'t like spinach.'),
    custom('Our English lesson starts ___ eight o\'clock.', 'at',
      ['in', 'on', 'to'],
      'לפני שעה משתמשים ב-at: at eight o\'clock. (on לימים, in לחודשים ולחלקי היום).'),
    custom('An elephant is ___ than a horse.', 'bigger',
      ['more big', 'biggest', 'big'],
      'השוואה בין שניים עם than: big → bigger (מכפילים את ה-g ומוסיפים er). more משתמשים רק עם מילים ארוכות.'),
    custom('"___ did you get home last night?" – "At ten o\'clock."', 'What time',
      ['Where', 'Who', 'How many'],
      'התשובה היא שעה (At ten o\'clock), ולכן השאלה היא What time…?'),
    custom('Dana and I ___ at home last Saturday.', 'were',
      ['was', 'are', 'is'],
      'last Saturday = עבר. Dana and I = we, ועם we משתמשים ב-were.'),
    custom('You ___ wear a helmet when you ride a bike. It\'s the rule.', 'must',
      ['mustn\'t', 'can\'t', 'doesn\'t'],
      'must = חייבים. It\'s the rule – זה כלל, ולכן חובה לחבוש קסדה.'),
  ] },
  { id: 'e', title: 'חלק ה: Writing – Sentences', questions: [
    custom('Choose the correct sentence.', 'My sister always walks to school.',
      ['My sister walks always to school.', 'Always my sister walk to school.', 'My sister always walk to school.'],
      'תואר תדירות (always) בא לפני הפועל, ועם she/he מוסיפים s לפועל: always walks.'),
    custom('I wanted to play outside, ___ it was raining.', 'but',
      ['because', 'so', 'or'],
      'but = אבל – מחבר שני רעיונות מנוגדים: רציתי לשחק בחוץ, אבל ירד גשם.'),
    custom('Choose the correct question.', 'Where does your father work?',
      ['Where your father works?', 'Where does your father works?', 'Where do your father work?'],
      'שאלה בהווה פשוט עם he: Where + does + he + פועל בלי s: Where does your father work?'),
    custom('Itai was hungry, ___ he made a sandwich.', 'so',
      ['but', 'because', 'or'],
      'so = לכן – תוצאה: איתי היה רעב, לכן הכין כריך.'),
  ] },
] },

// ===================== Test 2 =====================
{ id: 'g6-eng-2', title: 'Test 2', subtitle: 'Reading · Vocabulary · Grammar', parts: [
  { id: 'a', title: 'חלק א: Reading – A Diary Entry', passage: { title: 'The Lost Key', text:
`Friday, March 14

Dear Diary,

Today was a really strange day. This morning Mom left for work early, and she asked me to look after my little brother, Ido. "Lock the door when you leave," she said, and she gave me the house key.

At ten o'clock Ido and I went to the park. We played football, fed the ducks and ate ice cream. When we got home, I put my hand in my pocket, but the key wasn't there! I checked all my pockets twice. Nothing. Ido started to cry because he was hungry and wanted to go inside.

I didn't want to call Mom at work, so I decided to go back to the park. We walked slowly and looked everywhere: under the benches, near the pond (בריכה), next to the ice cream stand. We didn't find it.

Then I remembered something. When we played football, I took off my jacket and put it on the grass. I ran back and found my jacket under a tree. The key was in the jacket pocket all the time!

When Mom came home, I told her the whole story. She laughed and said, "Next time, maybe you should keep the key on a string around your neck."

Tomorrow I'm going to buy a key ring. I'm never going to lose that key again!` }, questions: [
    custom('What did Mom ask the writer to do?', 'Look after his brother',
      ['Buy a key ring', 'Clean the house', 'Feed the ducks'],
      'look after = לשמור על / להשגיח: she asked me to look after my little brother, Ido.'),
    custom('Why did Ido cry?', 'He was hungry and wanted to go in.',
      ['He lost his ball in the park.', 'He was afraid of the ducks.', 'He wanted more ice cream.'],
      'כתוב: Ido started to cry because he was hungry and wanted to go inside.'),
    custom('"I checked all my pockets twice." What does "twice" mean?', 'Two times',
      ['Three times', 'Very slowly', 'Only one time'],
      'twice = פעמיים (two times). once = פעם אחת.'),
    custom('Why didn\'t the writer call Mom?', 'He didn\'t want to call her at work.',
      ['He didn\'t have a phone.', 'Mom told him not to call.', 'Ido took his phone.'],
      'כתוב במפורש: I didn\'t want to call Mom at work, so I decided to go back to the park.'),
    custom('Where was the key in the end?', 'In his jacket pocket',
      ['Under a bench', 'Near the pond', 'In Ido\'s pocket'],
      'כתוב: The key was in the jacket pocket all the time! הוא חיפש ליד הספסלים והבריכה ולא מצא.'),
    custom('What is the writer going to do tomorrow?', 'Buy a key ring',
      ['Lose the key again', 'Go back to the pond', 'Call Mom at work'],
      'going to = תוכנית: Tomorrow I\'m going to buy a key ring.'),
    custom('What did the writer learn from this day?', 'To keep important things safe',
      ['Never to go to the park', 'That ducks are dangerous', 'That brothers aren\'t fun'],
      'שאלת הסקה: המפתח כמעט אבד, והוא מחליט לקנות מחזיק מפתחות כדי לא לאבד אותו שוב – כלומר לשמור על דברים חשובים.'),
  ] },
  { id: 'b', title: 'חלק ב: Reading – An Informative Text', passage: { title: 'Busy Bees', text:
`Honeybees are small insects (חרקים), but they do a very big job. They live together in large groups called colonies. One colony can have more than 50,000 bees!

Every colony has one queen. She is bigger than the other bees, and her only job is to lay eggs – up to 2,000 eggs a day. Most of the other bees are workers. The workers are all female. They clean the hive (כוורת), feed the young bees, protect the colony and collect food.

Worker bees fly from flower to flower to collect nectar, a sweet liquid. They carry it back to the hive and turn it into honey. To make just one spoon of honey, a bee must visit thousands of flowers!

Bees are also very important for people. When a bee visits a flower, it carries pollen (אבקה) to the next flower. This helps plants grow fruit and vegetables. Bees help us get many of the apples, tomatoes and cucumbers that we eat.

Sadly, there are fewer bees in the world today than in the past. You can help them: plant flowers in your garden or on your balcony, and never kill a bee. Remember, bees usually sting (עוקצות) only when they are afraid.` }, questions: [
    custom('What is the main idea of the text?', 'Bees are small but very important.',
      ['Bees are dangerous to people.', 'Honey is good for your health.', 'Queens are bigger than workers.'],
      'הרעיון המרכזי מופיע כבר במשפט הראשון: they do a very big job, והטקסט מסביר את עבודתן וחשיבותן. "Queens are bigger" הוא פרט קטן, לא הרעיון המרכזי.'),
    custom('What is the queen\'s job?', 'To lay eggs',
      ['To collect nectar', 'To clean the hive', 'To protect the colony'],
      'כתוב: her only job is to lay eggs. את שאר העבודות עושות הפועלות (workers).'),
    custom('How many eggs can a queen lay in one day?', 'Up to 2,000',
      ['50,000', 'Exactly 200', '20,000'],
      'כתוב: up to 2,000 eggs a day. 50,000 הוא מספר הדבורים במושבה.'),
    custom('"They clean the hive, feed the young bees…" Who does "They" refer to?', 'The workers',
      ['The queens', 'The flowers', 'People'],
      'המשפט הקודם: The workers are all female. They clean the hive… – They = the workers.'),
    custom('Which sentence is TRUE according to the text?', 'All worker bees are female.',
      ['A colony has many queens.', 'One flower gives a spoon of honey.', 'Bees sting all the time.'],
      'כתוב: The workers are all female. בכל מושבה יש מלכה אחת, לכפית דבש צריך אלפי פרחים, ודבורים עוקצות רק כשהן מפחדות.'),
    custom('How do bees help plants grow fruit?', 'They carry pollen between flowers.',
      ['They lay eggs on the plants.', 'They give honey to the plants.', 'They clean the plants.'],
      'כתוב: it carries pollen to the next flower. This helps plants grow fruit and vegetables.'),
    custom('Which sentence from the text gives advice to the reader?', 'Plant flowers in your garden.',
      ['Every colony has one queen.', 'Honeybees are small insects.', 'The workers are all female.'],
      'עצה (advice) אומרת לקורא מה לעשות – בצורת ציווי: plant flowers… never kill a bee. שאר המשפטים הם עובדות.'),
  ] },
  { id: 'c', title: 'חלק ג: Vocabulary', questions: [
    custom('Please be ___ with that glass. It can break easily.', 'careful',
      ['lazy', 'famous', 'empty'],
      'careful = זהיר. כשמשהו יכול להישבר, צריך להיות זהירים.'),
    custom('My little sister is ___ of the dark, so she sleeps with the light on.', 'afraid',
      ['ready', 'full', 'quiet'],
      'afraid of = מפחד מ-. היא מפחדת מהחושך, ולכן ישנה עם אור דלוק.'),
    custom('Can you ___ my dog while I\'m on vacation?', 'look after',
      ['find out', 'get off', 'turn off'],
      'look after = לשמור על / לטפל ב-. find out = לגלות, get off = לרדת (מאוטובוס), turn off = לכבות.'),
    custom('The opposite of "wide" is ___.', 'narrow',
      ['deep', 'huge', 'long'],
      'wide = רחב, וההפך שלו narrow = צר.'),
    custom('We keep milk and cheese cold in the ___.', 'refrigerator',
      ['stove', 'roof', 'bathroom'],
      'refrigerator (fridge) = מקרר – שומר על אוכל קר. stove = כיריים (מחממות).'),
    custom('Dan didn\'t study at all, so he ___ the exam.', 'failed',
      ['passed', 'joined', 'invited'],
      'fail = להיכשל. so = לכן: הוא לא למד, לכן נכשל. pass = לעבור בהצלחה – לא מתאים כאן.'),
  ] },
  { id: 'd', title: 'חלק ד: Grammar', questions: [
    custom('Last summer my family ___ in a hotel near the sea.', 'stayed',
      ['stays', 'stay', 'is staying'],
      'Last summer = עבר. stay הוא פועל רגיל: מוסיפים ed → stayed.'),
    custom('___ you see the football game last night?', 'Did',
      ['Do', 'Were', 'Are'],
      'שאלה בעבר פשוט: Did + you + פועל בצורת הבסיס: Did you see…? (last night = עבר).'),
    custom('I ___ go to the party tomorrow. I have to visit my grandmother.', 'am not going to',
      ['am going to', 'not going', 'don\'t going'],
      'שלילה של be going to: I am not going to + פועל. היא צריכה לבקר את סבתא, ולכן לא תלך למסיבה.'),
    custom('This is ___ book in the library. Everyone wants to read it!', 'the most popular',
      ['the more popular', 'most popular', 'the popularest'],
      'popular היא מילה ארוכה, ולכן הדרגה העליונה היא the most popular. חייבים the לפני most.'),
    custom('There ___ some apples on the table.', 'are',
      ['is', 'has', 'have'],
      'apples ברבים, ולכן There are. (There is – ליחיד. לא אומרים "It has / There has" במובן "יש").'),
    custom('We don\'t have ___ bread. Can you buy some?', 'any',
      ['some', 'a', 'many'],
      'במשפט שלילה משתמשים ב-any: We don\'t have any bread. bread אינו ספיר, ולכן לא a ולא many.'),
    custom('Yoav reads very ___. He reads every word carefully.', 'slowly',
      ['slow', 'slower', 'slowest'],
      'תואר הפועל (איך הוא קורא?) נוצר עם ly: slow → slowly.'),
    custom('___ name is Dana. She is my best friend.', 'Her',
      ['She', 'His', 'Hers'],
      'לפני שם עצם (name) בא כינוי שייכות: Her name (השם שלה). She הוא כינוי גוף, His – שלו.'),
  ] },
  { id: 'e', title: 'חלק ה: Writing – Sentences', questions: [
    custom('Choose the correct sentence.', 'There are three people in my family.',
      ['There is three people in my family.', 'It has three people in my family.', 'There are three peoples in my family.'],
      'people הוא רבים (בלי s), ולכן There are three people. "It has" הוא תרגום מילולי מעברית ואינו נכון.'),
    custom('I stayed at home ___ I was sick.', 'because',
      ['but', 'so', 'or'],
      'because = כי – סיבה: נשארתי בבית כי הייתי חולה.'),
    custom('Put the words in order: always / breakfast / eats / Maya / at seven', 'Maya always eats breakfast at seven.',
      ['Maya eats always breakfast at seven.', 'Always Maya breakfast eats at seven.', 'Maya always breakfast eats at seven.'],
      'סדר המשפט: נושא (Maya) + always + פועל (eats) + מושא (breakfast) + זמן (at seven).'),
    custom('Which sentence uses capital letters correctly?', 'On Monday, Noa and I visited Tel Aviv.',
      ['On monday, Noa and I visited tel aviv.', 'on Monday, noa and i visited Tel Aviv.', 'On Monday, Noa and i visited Tel aviv.'],
      'אות גדולה: בתחילת משפט, בימי השבוע (Monday), בשמות של אנשים ומקומות (Noa, Tel Aviv) ובמילה I.'),
  ] },
] },

// ===================== Test 3 (challenge) =====================
{ id: 'g6-eng-3', title: 'Test 3', subtitle: 'Challenge ★', challenge: true, parts: [
  { id: 'a', title: 'חלק א: Reading – An Interview', passage: { title: 'Meet a Young Artist', text:
`This week our school newspaper talked to Shira Levi, a sixth-grade student who won first prize in a national painting competition (תחרות).

Q: Shira, congratulations! When did you start painting?
A: Thank you! I started when I was five. My grandfather is an artist, and he gave me my first box of paints. Every Friday I visited him, and we painted together in his garden.

Q: What did you paint for the competition?
A: I painted the view from my bedroom window: the roofs of our neighborhood, a few palm trees and the sea far away. I wanted to show that ordinary places can be beautiful too.

Q: Was it difficult?
A: Yes, very! It took me almost three months. Twice I wanted to stop because I wasn't happy with the colors. But my grandfather said, "A good painting needs patience (סבלנות)." So I continued.

Q: What are you going to do with the prize money?
A: I'm going to buy better brushes, and I'm going to give some of the money to an art club for children in my town.

Q: Do you have any advice for other kids?
A: Don't worry about mistakes. Some of my favorite paintings started as mistakes!` }, questions: [
    custom('Who is Shira?', 'A sixth-grade student',
      ['An art teacher', 'A newspaper writer', 'A famous old artist'],
      'כתוב: Shira Levi, a sixth-grade student who won first prize. הסבא שלה הוא האמן.'),
    custom('What did Shira\'s painting show?', 'The view from her window',
      ['Her grandfather\'s garden', 'Her school', 'The art club'],
      'כתוב: I painted the view from my bedroom window. בגן של סבא הם ציירו יחד בימי שישי.'),
    custom('Why did Shira almost stop twice?', 'She wasn\'t happy with the colors.',
      ['She didn\'t have enough time.', 'Her grandfather was sick.', 'She lost her brushes.'],
      'כתוב: Twice I wanted to stop because I wasn\'t happy with the colors.'),
    custom('What does the grandfather mean: "A good painting needs patience"?', 'Work slowly and don\'t give up.',
      ['You must paint quickly.', 'Only old people can paint.', 'You need expensive paints.'],
      'patience = סבלנות. ציור טוב לוקח זמן, ולכן צריך להמשיך ולא לוותר – ושירה אכן המשיכה (So I continued).'),
    custom('What is Shira going to do with some of the prize money?', 'Give it to an art club',
      ['Buy a new phone', 'Pay for a trip', 'Give it to her grandfather'],
      'כתוב: I\'m going to give some of the money to an art club for children in my town.'),
    custom('"Ordinary places can be beautiful too." What does "ordinary" mean?', 'Normal, everyday',
      ['Famous', 'Far away', 'Very old'],
      'ordinary = רגיל, יומיומי. היא ציירה את הנוף הרגיל מהחלון שלה כדי להראות שגם מקום רגיל יכול להיות יפה.'),
    custom('Which sentence best describes Shira?', 'She doesn\'t give up easily.',
      ['She paints very quickly.', 'She is afraid of mistakes.', 'She doesn\'t like her town.'],
      'שאלת הסקה: היא רצתה להפסיק פעמיים אבל המשיכה שלושה חודשים, והיא אומרת "Don\'t worry about mistakes" – כלומר אינה מוותרת ואינה פוחדת מטעויות.'),
  ] },
  { id: 'b', title: 'חלק ב: Reading – A News Report', passage: { title: 'Kids Turn a Dirty Beach into a Clean One', text:
`Last Friday, more than 120 students from Hadar Elementary School in Haifa spent their morning on the beach – but they didn't go there to swim. They went there to clean it.

The idea came from a sixth-grade class. During a science lesson about the sea, the students learned that plastic bags and bottles hurt fish, turtles and birds. "We were shocked," said Tamar, 11. "Many sea animals think plastic is food. We decided to do something about it."

The students wore gloves and worked in small groups. In just three hours, they collected 85 bags of garbage. They found bottles, caps, old shoes, toys, and even a broken chair! Volunteers (מתנדבים) from the city helped them carry the heavy bags to the trucks.

The mayor (ראש העיר) of Haifa visited the beach and thanked the children. "You are an example for the whole city," he said.

The students are not going to stop here. Next month they are going to put up signs on the beach that ask people to take their garbage home. They also want to visit other schools and teach them about the problem.

"Cleaning the beach is good," said their teacher, Mr. Amir, "but it is even better when people don't make it dirty."` }, questions: [
    custom('Why did the students go to the beach?', 'To clean it',
      ['To swim', 'To have a science lesson', 'To meet the mayor'],
      'כתוב: they didn\'t go there to swim. They went there to clean it.'),
    custom('Why is plastic dangerous for sea animals?', 'They think it is food.',
      ['It makes the water hot.', 'It is too heavy for them.', 'It breaks their homes.'],
      'תמר אומרת: Many sea animals think plastic is food.'),
    custom('How many bags of garbage did the students collect?', '85',
      ['120', '3', '58'],
      'כתוב: they collected 85 bags of garbage. 120 הוא מספר התלמידים, 3 – מספר השעות.'),
    custom('"Volunteers from the city helped them carry the heavy bags." Who does "them" refer to?', 'The students',
      ['The volunteers', 'The bags', 'The fish'],
      'המתנדבים עזרו לתלמידים לסחוב את השקים – them = the students (בפסקה מדובר על The students…).'),
    custom('Which sentence is an OPINION, not a fact?', 'Cleaning the beach is good.',
      ['The students collected 85 bags.', 'The students wore gloves.', 'The mayor visited the beach.'],
      'עובדה (fact) אפשר לבדוק. דעה (opinion) אומרת מה מישהו חושב: "Cleaning the beach is good" – זו דעתו של המורה.'),
    custom('What are the students going to do next month?', 'Put up signs on the beach',
      ['Clean a beach in Eilat', 'Visit the mayor\'s office', 'Go swimming together'],
      'כתוב: Next month they are going to put up signs on the beach.'),
    custom('What does Mr. Amir think?', 'It\'s best not to make the beach dirty.',
      ['Kids shouldn\'t clean beaches.', 'The beach is clean forever now.', 'Plastic doesn\'t hurt fish.'],
      'הוא אומר: it is even better when people don\'t make it dirty – עדיף שלא ילכלכו מלכתחילה.'),
  ] },
  { id: 'c', title: 'חלק ג: Vocabulary – Words and Phrases', questions: [
    custom('I don\'t know what time the movie starts. Let\'s ___.', 'find out',
      ['look after', 'put away', 'give out'],
      'find out = לברר / לגלות. כשלא יודעים משהו – מבררים.'),
    custom('Please ___ your shoes before you come into the house.', 'take off',
      ['turn on', 'wake up', 'get on'],
      'take off = להוריד (בגד, נעליים). turn on = להדליק, wake up = להתעורר, get on = לעלות (לאוטובוס).'),
    custom('When the train stopped at our station, we ___ and walked to the hotel.', 'got off',
      ['got on', 'turned off', 'woke up'],
      'get off = לרדת מכלי תחבורה. ירדו מהרכבת והלכו למלון. got on = עלו – לא מתאים.'),
    custom('"Sorry, can I sit here?" – "Sure, I don\'t ___."', 'mind',
      ['agree', 'believe', 'remember'],
      'I don\'t mind = לא אכפת לי / אין לי בעיה – תשובה מנומסת לבקשה.'),
    custom('It\'s very hot today. You ___ drink a lot of water.', 'had better',
      ['had better not', 'better had', 'have better'],
      'had better + פועל = כדאי לך (עצה). כשחם – כדאי לשתות הרבה מים. had better not = כדאי שלא.'),
    custom('Which word means "almost"?', 'nearly',
      ['exactly', 'instead', 'alone'],
      'nearly = almost = כמעט. exactly = בדיוק (כמעט ההפך).'),
  ] },
  { id: 'd', title: 'חלק ד: Grammar', questions: [
    custom('Water ___ at 100 degrees.', 'boils',
      ['is boiling', 'boiled', 'boil'],
      'עובדה כללית (general truth) – הווה פשוט, ועם it (water) מוסיפים s: Water boils at 100 degrees.'),
    custom('Noa usually walks to school, but look – right now she ___ the bus.', 'is taking',
      ['takes', 'take', 'taking'],
      'usually = הרגל (הווה פשוט), אבל right now = עכשיו → Present Progressive: she is taking. בלי is זה לא נכון.'),
    custom('"___ will you come back from your trip?" – "Next Sunday."', 'When',
      ['Who', 'What', 'Where'],
      'התשובה היא זמן (Next Sunday), ולכן שואלים When will you…?'),
    custom('My new phone is ___ than my old one.', 'more expensive',
      ['expensiver', 'most expensive', 'more expensiver'],
      'expensive היא מילה ארוכה: בהשוואה עם than אומרים more expensive (לא מוסיפים er).'),
    custom('How ___ sugar do you want in your tea?', 'much',
      ['many', 'any', 'some'],
      'sugar אינו ספיר (uncountable), ולכן How much. How many – רק לדברים שאפשר לספור (How many cookies).'),
    custom('Itai is ___ boy in our class. He is 1.70 meters tall!', 'the tallest',
      ['taller', 'the taller', 'tallest'],
      'הכי גבוה מכל הכיתה – דרגה עליונה: the + tall + est = the tallest.'),
    custom('My birthday is ___ May 5th.', 'on',
      ['in', 'at', 'to'],
      'לפני תאריך או יום משתמשים ב-on: on May 5th, on Monday. (in May – רק חודש).'),
    custom('My grandparents live in Eilat. I visit ___ every summer.', 'them',
      ['they', 'their', 'theirs'],
      'אחרי הפועל (visit) בא כינוי מושא: them (אותם). they – כינוי גוף בתחילת משפט.'),
  ] },
  { id: 'e', title: 'חלק ה: Writing – Sentences', questions: [
    custom('Choose the correct sentence.', 'She didn\'t go to school yesterday.',
      ['She didn\'t went to school yesterday.', 'She not went to school yesterday.', 'She doesn\'t went to school yesterday.'],
      'שלילה בעבר פשוט: didn\'t + פועל בצורת הבסיס (go, לא went): She didn\'t go.'),
    custom('Choose the correct question.', 'Are you going to visit Eilat?',
      ['Do you going to visit Eilat?', 'Are you go to visit Eilat?', 'You are going visit Eilat?'],
      'שאלה עם be going to: Are + you + going to + פועל: Are you going to visit…?'),
    custom('I wanted the blue shirt, ___ it was too expensive, ___ I bought the red one.', 'but … so',
      ['so … but', 'because … so', 'and … because'],
      'but – ניגוד (רציתי, אבל היא הייתה יקרה מדי); so – תוצאה (לכן קניתי את האדומה).'),
    custom('"What does your mother do?" Choose the best answer.', 'She is a nurse.',
      ['She is cooking now.', 'Yes, she does.', 'She does fine.'],
      'What does your mother do? שואלת על מקצוע (מה אמא שלך עושה בעבודה). התשובה: She is a nurse. "Yes, she does" עונה רק על שאלת כן/לא.'),
  ] },
] },
];
