import React, { useState, useRef } from 'react';
import {
  CheckCircle2,
  XCircle,
  ArrowRight,
  RotateCcw,
  Lightbulb,
  Trophy,
  Shuffle,
  Award,
  Flag,
  Home,
} from 'lucide-react';

type QuizFilter = 'all' | 'tenses' | 'modals' | 'misc';
type OptionKey = 'A' | 'B' | 'C' | 'D';

interface QuizOption {
  key: OptionKey;
  text: string;
}

interface GrammarQuestion {
  id: number;
  category: Exclude<QuizFilter, 'all'>;
  question: string;
  options: QuizOption[];
  correct: OptionKey;
  explanation: string;
}

const GRAMMAR_QUESTIONS: GrammarQuestion[] = [
  // ===================== ZAMANLAR (15 SORU) =====================
  {
    id: 1,
    category: 'tenses',
    question: 'Water ______ at 100 degrees Celsius under normal pressure.',
    options: [
      { key: 'A', text: 'is boiling' },
      { key: 'B', text: 'boils' },
      { key: 'C', text: 'boiled' },
      { key: 'D', text: 'has boiled' },
    ],
    correct: 'B',
    explanation: 'Bilimsel gerçekler için Simple Present Tense (V1/V-s) kullanılır.',
  },
  {
    id: 2,
    category: 'tenses',
    question: 'My father ______ to work by bus every morning, except on weekends.',
    options: [
      { key: 'A', text: 'goes' },
      { key: 'B', text: 'is going' },
      { key: 'C', text: 'went' },
      { key: 'D', text: 'has gone' },
    ],
    correct: 'A',
    explanation: '"Every morning" düzenli rutini gösterir; Simple Present Tense kullanılır.',
  },
  {
    id: 3,
    category: 'tenses',
    question: 'Please be quiet! The baby ______ in the bedroom right now.',
    options: [
      { key: 'A', text: 'sleeps' },
      { key: 'B', text: 'slept' },
      { key: 'C', text: 'is sleeping' },
      { key: 'D', text: 'has slept' },
    ],
    correct: 'C',
    explanation:
      '"Right now" eylemin şu an sürdüğünü gösterir; Present Continuous (am/is/are + V-ing) kullanılır.',
  },
  {
    id: 4,
    category: 'tenses',
    question: 'She usually lives in Ankara, but she ______ in Istanbul this month for a project.',
    options: [
      { key: 'A', text: 'stays' },
      { key: 'B', text: 'stayed' },
      { key: 'C', text: 'is staying' },
      { key: 'D', text: 'had stayed' },
    ],
    correct: 'C',
    explanation: '"This month" gibi geçici durumlarda Present Continuous Tense kullanılır.',
  },
  {
    id: 5,
    category: 'tenses',
    question: 'We ______ a great documentary about space last night.',
    options: [
      { key: 'A', text: 'watch' },
      { key: 'B', text: 'watched' },
      { key: 'C', text: 'have watched' },
      { key: 'D', text: 'were watching' },
    ],
    correct: 'B',
    explanation: '"Last night" belirli geçmiş zaman zarfıdır; Simple Past Tense (V2) kullanılır.',
  },
  {
    id: 6,
    category: 'tenses',
    question: 'Alexander Fleming ______ penicillin by accident in 1928.',
    options: [
      { key: 'A', text: 'discovers' },
      { key: 'B', text: 'has discovered' },
      { key: 'C', text: 'discovered' },
      { key: 'D', text: 'was discovering' },
    ],
    correct: 'C',
    explanation: 'Geçmişte kesin tarihte (in 1928) bitmiş olaylar için Simple Past kullanılır.',
  },
  {
    id: 7,
    category: 'tenses',
    question: "At 9 o'clock yesterday evening, I ______ dinner with my family.",
    options: [
      { key: 'A', text: 'had' },
      { key: 'B', text: 'was having' },
      { key: 'C', text: 'have had' },
      { key: 'D', text: 'am having' },
    ],
    correct: 'B',
    explanation:
      'Geçmişte belirli bir saatte devam eden eylem için Past Continuous (was/were + V-ing) kullanılır.',
  },
  {
    id: 8,
    category: 'tenses',
    question: 'While Sarah ______ in the park, she found a lost wallet.',
    options: [
      { key: 'A', text: 'walked' },
      { key: 'B', text: 'was walking' },
      { key: 'C', text: 'has walked' },
      { key: 'D', text: 'is walking' },
    ],
    correct: 'B',
    explanation: '"While" ile geçmişte süren uzun eylem anlatılırken Past Continuous kullanılır.',
  },
  {
    id: 9,
    category: 'tenses',
    question: '"The phone is ringing." — "Don\'t worry, I ______ it."',
    options: [
      { key: 'A', text: 'am going to answer' },
      { key: 'B', text: 'will answer' },
      { key: 'C', text: 'answered' },
      { key: 'D', text: 'have answered' },
    ],
    correct: 'B',
    explanation: 'Konuşma anında verilen ani karar ve tekliflerde "will + V1" kullanılır.',
  },
  {
    id: 10,
    category: 'tenses',
    question: 'Look at those dark clouds! It ______ very soon.',
    options: [
      { key: 'A', text: 'is going to rain' },
      { key: 'B', text: 'rains' },
      { key: 'C', text: 'rained' },
      { key: 'D', text: 'was raining' },
    ],
    correct: 'A',
    explanation: 'Somut kanıta (kara bulutlar) dayalı yakın tahminlerde "be going to + V1" kullanılır.',
  },
  {
    id: 11,
    category: 'tenses',
    question: '______ you ever ______ sushi in a Japanese restaurant?',
    options: [
      { key: 'A', text: 'Did / eat' },
      { key: 'B', text: 'Have / eaten' },
      { key: 'C', text: 'Are / eating' },
      { key: 'D', text: 'Do / eat' },
    ],
    correct: 'B',
    explanation:
      'Zamanı belirsiz yaşam deneyimlerinde "ever" ile Present Perfect (Have/Has + V3) kullanılır.',
  },
  {
    id: 12,
    category: 'tenses',
    question: "I can't go out with you because I ______ my homework yet.",
    options: [
      { key: 'A', text: "didn't finish" },
      { key: 'B', text: "haven't finished" },
      { key: 'C', text: "don't finish" },
      { key: 'D', text: "hadn't finished" },
    ],
    correct: 'B',
    explanation:
      '"Yet" (henüz) olumsuz cümlelerde Present Perfect (haven\'t/hasn\'t + V3) ile kullanılır.',
  },
  {
    id: 13,
    category: 'tenses',
    question: 'We ______ each other since we started university in 2022.',
    options: [
      { key: 'A', text: 'know' },
      { key: 'B', text: 'knew' },
      { key: 'C', text: 'have known' },
      { key: 'D', text: 'have been knowing' },
    ],
    correct: 'C',
    explanation:
      '"Since" ile geçmişten bugüne süren durumlarda Present Perfect kullanılır; "know" -ing almaz.',
  },
  {
    id: 14,
    category: 'tenses',
    question: 'It ______ heavily since early this morning, and the streets are flooded.',
    options: [
      { key: 'A', text: 'is raining' },
      { key: 'B', text: 'rained' },
      { key: 'C', text: 'has been raining' },
      { key: 'D', text: 'had rained' },
    ],
    correct: 'C',
    explanation:
      'Geçmişte başlayıp hala süren eylemi vurgulamak için Present Perfect Continuous (have/has been + V-ing) kullanılır.',
  },
  {
    id: 15,
    category: 'tenses',
    question: 'You look exhausted! ______ you ______ all day?',
    options: [
      { key: 'A', text: 'Have / been working' },
      { key: 'B', text: 'Did / work' },
      { key: 'C', text: 'Are / working' },
      { key: 'D', text: 'Had / worked' },
    ],
    correct: 'A',
    explanation:
      'Süregelen eylemin şu anki fiziksel etkisini açıklarken Present Perfect Continuous kullanılır.',
  },

  // ===================== MODALS (10 SORU) =====================
  {
    id: 16,
    category: 'modals',
    question: 'My little brother is only five, but he ______ read simple English books.',
    options: [
      { key: 'A', text: 'can' },
      { key: 'B', text: 'must to' },
      { key: 'C', text: 'should to' },
      { key: 'D', text: 'might to' },
    ],
    correct: 'A',
    explanation: 'Şu anki yeteneklerde "can + V1" kullanılır; modal fiillerden sonra "to" gelmez.',
  },
  {
    id: 17,
    category: 'modals',
    question: 'You ______ park your car in front of the hospital entrance; it is strictly forbidden.',
    options: [
      { key: 'A', text: "don't have to" },
      { key: 'B', text: "mustn't" },
      { key: 'C', text: "needn't" },
      { key: 'D', text: "couldn't" },
    ],
    correct: 'B',
    explanation: 'Kesin yasak ve kuralları ifade ederken "mustn\'t + V1" kullanılır.',
  },
  {
    id: 18,
    category: 'modals',
    question: 'All passengers ______ fasten their seatbelts during takeoff and landing.',
    options: [
      { key: 'A', text: 'must' },
      { key: 'B', text: "can't" },
      { key: 'C', text: 'might not' },
      { key: 'D', text: 'used to' },
    ],
    correct: 'A',
    explanation: 'Güvenlik kurallarından doğan güçlü zorunluluklarda "must + V1" kullanılır.',
  },
  {
    id: 19,
    category: 'modals',
    question: 'Entrance to the museum is free on Sundays, so visitors ______ buy a ticket.',
    options: [
      { key: 'A', text: "mustn't" },
      { key: 'B', text: "don't have to" },
      { key: 'C', text: "can't" },
      { key: 'D', text: "shouldn't" },
    ],
    correct: 'B',
    explanation: 'Zorunluluk olmadığını ("gerek yok") anlatmak için "don\'t have to + V1" kullanılır.',
  },
  {
    id: 20,
    category: 'modals',
    question: 'Tom works on Saturdays, so he ______ wake up at 6:30 every weekend.',
    options: [
      { key: 'A', text: 'has to' },
      { key: 'B', text: 'have to' },
      { key: 'C', text: 'must to' },
      { key: 'D', text: 'had better to' },
    ],
    correct: 'A',
    explanation: 'Dış zorunluluklarda tekil özneler (he/she/it) ile "has to + V1" kullanılır.',
  },
  {
    id: 21,
    category: 'modals',
    question: 'You look very pale and tired. I think you ______ see a doctor.',
    options: [
      { key: 'A', text: 'should' },
      { key: 'B', text: "mustn't" },
      { key: 'C', text: 'used to' },
      { key: 'D', text: 'shall' },
    ],
    correct: 'A',
    explanation: 'Tavsiye ve öneride bulunurken "should + V1" kullanılır.',
  },
  {
    id: 22,
    category: 'modals',
    question: 'Mozart ______ compose music when he was only five years old.',
    options: [
      { key: 'A', text: 'can' },
      { key: 'B', text: 'could' },
      { key: 'C', text: 'may' },
      { key: 'D', text: 'must' },
    ],
    correct: 'B',
    explanation: 'Geçmişteki genel yetenekleri anlatmak için "could + V1" kullanılır.',
  },
  {
    id: 23,
    category: 'modals',
    question: '______ you pass me the salt, please?',
    options: [
      { key: 'A', text: 'Must' },
      { key: 'B', text: 'Could' },
      { key: 'C', text: 'Shall' },
      { key: 'D', text: 'Should' },
    ],
    correct: 'B',
    explanation: 'Nazikçe ricada bulunurken "Could you + V1...?" kalıbı kullanılır.',
  },
  {
    id: 24,
    category: 'modals',
    question: "Don't throw away that old phone; it ______ be useful one day.",
    options: [
      { key: 'A', text: 'might' },
      { key: 'B', text: "mustn't" },
      { key: 'C', text: 'has to' },
      { key: 'D', text: 'used to' },
    ],
    correct: 'A',
    explanation: 'Geleceğe yönelik ihtimal bildirirken "might + V1" kullanılır.',
  },
  {
    id: 25,
    category: 'modals',
    question: 'Excuse me, sir. ______ I ask you a quick question about the exam?',
    options: [
      { key: 'A', text: 'May' },
      { key: 'B', text: 'Must' },
      { key: 'C', text: 'Should' },
      { key: 'D', text: 'Would' },
    ],
    correct: 'A',
    explanation: 'Resmi ve kibar şekilde izin isterken "May I + V1...?" yapısı kullanılır.',
  },

  // ===================== DİĞER (25 SORU) =====================
  {
    id: 26,
    category: 'misc',
    question: 'We cancelled the picnic ______ the weather forecast predicted a heavy storm.',
    options: [
      { key: 'A', text: 'although' },
      { key: 'B', text: 'because' },
      { key: 'C', text: 'despite' },
      { key: 'D', text: 'however' },
    ],
    correct: 'B',
    explanation: 'İkinci cümle nedeni açıkladığı için sebep bağlacı "because" kullanılır.',
  },
  {
    id: 27,
    category: 'misc',
    question: 'The flight was delayed for two hours ______ the thick fog at the airport.',
    options: [
      { key: 'A', text: 'because' },
      { key: 'B', text: 'because of' },
      { key: 'C', text: 'although' },
      { key: 'D', text: 'so' },
    ],
    correct: 'B',
    explanation: '"The thick fog" isim tamlaması olduğu için "because of" kullanılır.',
  },
  {
    id: 28,
    category: 'misc',
    question: 'It was snowing heavily, ______ all schools in the city were closed.',
    options: [
      { key: 'A', text: 'because' },
      { key: 'B', text: 'although' },
      { key: 'C', text: 'so' },
      { key: 'D', text: 'despite' },
    ],
    correct: 'C',
    explanation: 'İlk cümlenin sonucunu bildirmek için virgülden sonra "so" (bu yüzden) kullanılır.',
  },
  {
    id: 29,
    category: 'misc',
    question: "He didn't prepare well for the interview; ______, he didn't get the job.",
    options: [
      { key: 'A', text: 'therefore' },
      { key: 'B', text: 'although' },
      { key: 'C', text: 'because' },
      { key: 'D', text: 'despite' },
    ],
    correct: 'A',
    explanation: 'İki cümle arasında resmi sonuç ilişkisi ("dolayısıyla") kurmak için "therefore" kullanılır.',
  },
  {
    id: 30,
    category: 'misc',
    question: '______ he was injured in the first half, he continued playing until the end.',
    options: [
      { key: 'A', text: 'Despite' },
      { key: 'B', text: 'Because' },
      { key: 'C', text: 'Although' },
      { key: 'D', text: 'Therefore' },
    ],
    correct: 'C',
    explanation: 'Arkasından tam cümle (özne + fiil) gelerek zıtlık bildiren bağlaç "Although"dur.',
  },
  {
    id: 31,
    category: 'misc',
    question: '______ his lack of experience, he managed to complete the project successfully.',
    options: [
      { key: 'A', text: 'Although' },
      { key: 'B', text: 'Even though' },
      { key: 'C', text: 'Despite' },
      { key: 'D', text: 'However' },
    ],
    correct: 'C',
    explanation: 'İsim tamlamasından önce "-e rağmen" anlamında "Despite" kullanılır.',
  },
  {
    id: 32,
    category: 'misc',
    question: '______ waking up late, she arrived at the office on time.',
    options: [
      { key: 'A', text: 'Although' },
      { key: 'B', text: 'In spite of' },
      { key: 'C', text: 'Because' },
      { key: 'D', text: 'So' },
    ],
    correct: 'B',
    explanation: 'Fiilimsi (V-ing) ile zıtlık kurmak için "In spite of" veya "Despite" kullanılır.',
  },
  {
    id: 33,
    category: 'misc',
    question: 'The restaurant is quite small; ______, its food is famous all over the city.',
    options: [
      { key: 'A', text: 'however' },
      { key: 'B', text: 'because' },
      { key: 'C', text: 'so' },
      { key: 'D', text: 'despite' },
    ],
    correct: 'A',
    explanation: 'İki bağımsız cümle arasında karşıtlık ("ancak") kurmak için "however" kullanılır.',
  },
  {
    id: 34,
    category: 'misc',
    question: 'I wanted to buy that jacket, ______ it was far too expensive for my budget.',
    options: [
      { key: 'A', text: 'so' },
      { key: 'B', text: 'but' },
      { key: 'C', text: 'because' },
      { key: 'D', text: 'in order to' },
    ],
    correct: 'B',
    explanation: 'İki zıt düşünceyi tek cümlede bağlamak için "but" kullanılır.',
  },
  {
    id: 35,
    category: 'misc',
    question: "Hurry up! We don't have ______ time before the train departs.",
    options: [
      { key: 'A', text: 'many' },
      { key: 'B', text: 'much' },
      { key: 'C', text: 'a few' },
      { key: 'D', text: 'few' },
    ],
    correct: 'B',
    explanation: '"Time" sayılamayan isim olduğu için olumsuz cümlede "much" kullanılır.',
  },
  {
    id: 36,
    category: 'misc',
    question: 'How ______ foreign languages can your sister speak fluently?',
    options: [
      { key: 'A', text: 'much' },
      { key: 'B', text: 'many' },
      { key: 'C', text: 'a little' },
      { key: 'D', text: 'little' },
    ],
    correct: 'B',
    explanation: '"Languages" sayılabilen çoğul isim olduğu için soruda "many" kullanılır.',
  },
  {
    id: 37,
    category: 'misc',
    question: 'There are ______ interesting museums to visit in Istanbul.',
    options: [
      { key: 'A', text: 'a lot of' },
      { key: 'B', text: 'much' },
      { key: 'C', text: 'a little' },
      { key: 'D', text: 'little' },
    ],
    correct: 'A',
    explanation: 'Olumlu cümlelerde sayılabilen çoğul isimlerle "a lot of" kullanılır.',
  },
  {
    id: 38,
    category: 'misc',
    question: 'I still have ______ close friends from high school that I meet every month.',
    options: [
      { key: 'A', text: 'a little' },
      { key: 'B', text: 'a few' },
      { key: 'C', text: 'much' },
      { key: 'D', text: 'little' },
    ],
    correct: 'B',
    explanation: 'Sayılabilen çoğul isimlerle olumlu anlamda "birkaç" demek için "a few" kullanılır.',
  },
  {
    id: 39,
    category: 'misc',
    question: 'Could you put ______ sugar in my coffee, please? Just half a spoon.',
    options: [
      { key: 'A', text: 'a few' },
      { key: 'B', text: 'a little' },
      { key: 'C', text: 'many' },
      { key: 'D', text: 'few' },
    ],
    correct: 'B',
    explanation: '"Sugar" sayılamayan isim olduğu için "biraz" anlamında "a little" kullanılır.',
  },
  {
    id: 40,
    category: 'misc',
    question: 'The question was so hard that very ______ students could solve it.',
    options: [
      { key: 'A', text: 'few' },
      { key: 'B', text: 'a little' },
      { key: 'C', text: 'much' },
      { key: 'D', text: 'a lot' },
    ],
    correct: 'A',
    explanation:
      'Başında "a" olmadan "few", sayılabilen isimlerle miktarın yetersiz ("neredeyse hiç") olduğunu vurgular.',
  },
  {
    id: 41,
    category: 'misc',
    question: 'We must save water because there is very ______ rain in summer.',
    options: [
      { key: 'A', text: 'few' },
      { key: 'B', text: 'little' },
      { key: 'C', text: 'many' },
      { key: 'D', text: 'a few' },
    ],
    correct: 'B',
    explanation: '"Rain" sayılamayan isimdir; çok az ve yetersiz miktarı vurgulamak için "little" kullanılır.',
  },
  {
    id: 42,
    category: 'misc',
    question: 'I bought ______ fresh apples and oranges from the market this morning.',
    options: [
      { key: 'A', text: 'any' },
      { key: 'B', text: 'some' },
      { key: 'C', text: 'much' },
      { key: 'D', text: 'a little' },
    ],
    correct: 'B',
    explanation: 'Olumlu cümlelerde sayılabilen çoğul ve sayılamayan isimlerle "some" kullanılır.',
  },
  {
    id: 43,
    category: 'misc',
    question: 'Schools in Turkey usually open ______ September and close ______ June.',
    options: [
      { key: 'A', text: 'on / on' },
      { key: 'B', text: 'in / in' },
      { key: 'C', text: 'at / at' },
      { key: 'D', text: 'on / in' },
    ],
    correct: 'B',
    explanation: 'Aylardan, yıllardan ve mevsimlerden önce her zaman "in" edatı kullanılır.',
  },
  {
    id: 44,
    category: 'misc',
    question: 'We are having a big family dinner ______ Sunday evening.',
    options: [
      { key: 'A', text: 'in' },
      { key: 'B', text: 'on' },
      { key: 'C', text: 'at' },
      { key: 'D', text: 'to' },
    ],
    correct: 'B',
    explanation: 'Gün isimleri ve günün bölümü birlikte kullanıldığında ("Sunday evening") "on" gelir.',
  },
  {
    id: 45,
    category: 'misc',
    question: 'The last train to Ankara leaves ______ midnight.',
    options: [
      { key: 'A', text: 'in' },
      { key: 'B', text: 'on' },
      { key: 'C', text: 'at' },
      { key: 'D', text: 'from' },
    ],
    correct: 'C',
    explanation: 'Tam saatler, "at night", "at noon" ve "at midnight" ifadeleriyle "at" kullanılır.',
  },
  {
    id: 46,
    category: 'misc',
    question: 'My grandfather always reads his newspaper ______ the morning.',
    options: [
      { key: 'A', text: 'on' },
      { key: 'B', text: 'at' },
      { key: 'C', text: 'in' },
      { key: 'D', text: 'to' },
    ],
    correct: 'C',
    explanation: 'Günün genel bölümleriyle ("in the morning/afternoon/evening") "in" kullanılır.',
  },
  {
    id: 47,
    category: 'misc',
    question: 'Düzce is located ______ the Western Black Sea region of Turkey.',
    options: [
      { key: 'A', text: 'on' },
      { key: 'B', text: 'at' },
      { key: 'C', text: 'in' },
      { key: 'D', text: 'into' },
    ],
    correct: 'C',
    explanation: 'Şehir, bölge ve ülke gibi geniş alanların içinde bulunmayı belirtirken "in" kullanılır.',
  },
  {
    id: 48,
    category: 'misc',
    question: 'There is a beautiful painting hanging ______ the living room wall.',
    options: [
      { key: 'A', text: 'in' },
      { key: 'B', text: 'on' },
      { key: 'C', text: 'at' },
      { key: 'D', text: 'through' },
    ],
    correct: 'B',
    explanation: 'Duvar, masa, tavan gibi yüzeylerin üzerindeki nesneler için "on" edatı kullanılır.',
  },
  {
    id: 49,
    category: 'misc',
    question: 'I will meet you ______ the entrance of the shopping mall at 4 pm.',
    options: [
      { key: 'A', text: 'in' },
      { key: 'B', text: 'on' },
      { key: 'C', text: 'at' },
      { key: 'D', text: 'into' },
    ],
    correct: 'C',
    explanation: 'Giriş kapısı, durak gibi belirli buluşma noktalarında "at" edatı kullanılır.',
  },
  {
    id: 50,
    category: 'misc',
    question: 'She opened the door and walked quietly ______ the dark room.',
    options: [
      { key: 'A', text: 'on' },
      { key: 'B', text: 'into' },
      { key: 'C', text: 'at' },
      { key: 'D', text: 'across' },
    ],
    correct: 'B',
    explanation: 'Dışarıdan kapalı bir alanın içine doğru yönelme hareketini anlatmak için "into" kullanılır.',
  },

  // ===================== ZAMANLAR (+15 SORU — TOPLAM 30) =====================
  {
    id: 51,
    category: 'tenses',
    question: 'How many pages of the novel ______ so far?',
    options: [
      { key: 'A', text: 'have you been reading' },
      { key: 'B', text: 'have you read' },
      { key: 'C', text: 'did you read' },
      { key: 'D', text: 'are you reading' },
    ],
    correct: 'B',
    explanation:
      'Tamamlanan miktar ve sayıya ("How many pages") odaklanıldığında Present Perfect (have/has + V3) kullanılır.',
  },
  {
    id: 52,
    category: 'tenses',
    question: 'How long ______ for the bus at this stop?',
    options: [
      { key: 'A', text: 'have you been waiting' },
      { key: 'B', text: 'did you wait' },
      { key: 'C', text: 'do you wait' },
      { key: 'D', text: 'had you waited' },
    ],
    correct: 'A',
    explanation:
      'Şu ana kadar devam eden süreyi ("How long") sorarken Present Perfect Continuous tercih edilir.',
  },
  {
    id: 53,
    category: 'tenses',
    question: 'When I got home, I realized that I ______ my keys at the office.',
    options: [
      { key: 'A', text: 'left' },
      { key: 'B', text: 'have left' },
      { key: 'C', text: 'had left' },
      { key: 'D', text: 'was leaving' },
    ],
    correct: 'C',
    explanation:
      'Eve varmadan daha önce gerçekleşen olayı ("geçmişin geçmişi") anlatmak için Past Perfect (had + V3) kullanılır.',
  },
  {
    id: 54,
    category: 'tenses',
    question: 'By the time the ambulance arrived, the injured man ______ conscious.',
    options: [
      { key: 'A', text: 'lost' },
      { key: 'B', text: 'had lost' },
      { key: 'C', text: 'has lost' },
      { key: 'D', text: 'loses' },
    ],
    correct: 'B',
    explanation:
      '"By the time + Simple Past" kalıbında önceki tamamlanmış eylem için Past Perfect kullanılır.',
  },
  {
    id: 55,
    category: 'tenses',
    question: 'She ______ snow before she visited Erzurum last winter.',
    options: [
      { key: 'A', text: 'has never seen' },
      { key: 'B', text: 'never saw' },
      { key: 'C', text: 'had never seen' },
      { key: 'D', text: 'was never seeing' },
    ],
    correct: 'C',
    explanation:
      'Geçmişteki bir ana kadar hiç yaşanmamış deneyimleri ifade ederken Past Perfect kullanılır.',
  },
  {
    id: 56,
    category: 'tenses',
    question: 'They ______ for over three hours before they finally reached the summit.',
    options: [
      { key: 'A', text: 'have been climbing' },
      { key: 'B', text: 'had been climbing' },
      { key: 'C', text: 'are climbing' },
      { key: 'D', text: 'climb' },
    ],
    correct: 'B',
    explanation:
      'Geçmişteki bir olaydan (reached) önce belirli süre devam eden eylem için Past Perfect Continuous (had been + V-ing) kullanılır.',
  },
  {
    id: 57,
    category: 'tenses',
    question: 'Her eyes were red because she ______ onions in the kitchen.',
    options: [
      { key: 'A', text: 'has been cutting' },
      { key: 'B', text: 'had been cutting' },
      { key: 'C', text: 'is cutting' },
      { key: 'D', text: 'cuts' },
    ],
    correct: 'B',
    explanation:
      'Geçmişteki bir sonucun öncesindeki süregelen nedeni açıklamak için Past Perfect Continuous kullanılır.',
  },
  {
    id: 58,
    category: 'tenses',
    question: 'This time next week, we ______ on a sunny beach in Bodrum.',
    options: [
      { key: 'A', text: 'will relax' },
      { key: 'B', text: 'will be relaxing' },
      { key: 'C', text: 'relaxed' },
      { key: 'D', text: 'have relaxed' },
    ],
    correct: 'B',
    explanation:
      '"This time next week" gelecekte belirli bir anda sürecek eylemi gösterir; Future Continuous (will be + V-ing) kullanılır.',
  },
  {
    id: 59,
    category: 'tenses',
    question: "Don't call me between 8 and 9 tonight; I ______ an online class.",
    options: [
      { key: 'A', text: 'will be teaching' },
      { key: 'B', text: 'taught' },
      { key: 'C', text: 'have taught' },
      { key: 'D', text: 'teach' },
    ],
    correct: 'A',
    explanation:
      'Gelecekte belirli zaman aralığında devam edecek eylemler için Future Continuous kullanılır.',
  },
  {
    id: 60,
    category: 'tenses',
    question: 'By the end of this year, engineers ______ the new bridge.',
    options: [
      { key: 'A', text: 'will complete' },
      { key: 'B', text: 'will have completed' },
      { key: 'C', text: 'completed' },
      { key: 'D', text: 'are completing' },
    ],
    correct: 'B',
    explanation:
      '"By the end of this year" gelecekte bir tarihe kadar bitmiş olacak eylemi gösterir; Future Perfect (will have + V3) kullanılır.',
  },
  {
    id: 61,
    category: 'tenses',
    question: 'By the time you wake up tomorrow, my plane ______ in London.',
    options: [
      { key: 'A', text: 'will have landed' },
      { key: 'B', text: 'lands' },
      { key: 'C', text: 'was landing' },
      { key: 'D', text: 'has landed' },
    ],
    correct: 'A',
    explanation:
      '"By the time + geniş zaman" yapısında gelecekte önce tamamlanacak eylem için Future Perfect kullanılır.',
  },
  {
    id: 62,
    category: 'tenses',
    question: "I ______ what you mean, so you don't need to explain it again.",
    options: [
      { key: 'A', text: 'am understanding' },
      { key: 'B', text: 'understand' },
      { key: 'C', text: 'have been understanding' },
      { key: 'D', text: 'was understanding' },
    ],
    correct: 'B',
    explanation:
      '"Understand" durum fiili (stative verb) olduğu için Simple Present Tense ile kullanılır.',
  },
  {
    id: 63,
    category: 'tenses',
    question: 'My sister ______ to Germany in 2021 and she still lives there.',
    options: [
      { key: 'A', text: 'has moved' },
      { key: 'B', text: 'moved' },
      { key: 'C', text: 'moves' },
      { key: 'D', text: 'had moved' },
    ],
    correct: 'B',
    explanation:
      'Cümlede "in 2021" gibi kesin geçmiş zaman zarfı verildiği için Simple Past Tense kullanılır.',
  },
  {
    id: 64,
    category: 'tenses',
    question: 'While the teacher was explaining the topic, two students ______ notes.',
    options: [
      { key: 'A', text: 'were taking' },
      { key: 'B', text: 'have taken' },
      { key: 'C', text: 'take' },
      { key: 'D', text: 'had taken' },
    ],
    correct: 'A',
    explanation:
      'Geçmişte aynı anda paralel devam eden iki eylem için Past Continuous kullanılır.',
  },
  {
    id: 65,
    category: 'tenses',
    question: 'We ______ all the preparations by Friday afternoon.',
    options: [
      { key: 'A', text: 'will have finished' },
      { key: 'B', text: 'finish' },
      { key: 'C', text: 'were finishing' },
      { key: 'D', text: 'have finished' },
    ],
    correct: 'A',
    explanation:
      '"By + gelecek zaman" (by Friday afternoon) tamamlanmışlık bildirdiği için Future Perfect kullanılır.',
  },

  // ===================== MODALS (+10 SORU — TOPLAM 20) =====================
  {
    id: 66,
    category: 'modals',
    question: 'With regular practice, you ______ speak English fluently in a year.',
    options: [
      { key: 'A', text: 'can to' },
      { key: 'B', text: 'will be able to' },
      { key: 'C', text: 'could to' },
      { key: 'D', text: 'must to' },
    ],
    correct: 'B',
    explanation:
      '"Can" yapısının gelecek çekimi olmadığı için gelecekteki yeteneklerde "will be able to + V1" kullanılır.',
  },
  {
    id: 67,
    category: 'modals',
    question: 'The rescue team ______ reach the village yet because of the heavy snow.',
    options: [
      { key: 'A', text: "hasn't been able to" },
      { key: 'B', text: "couldn't to" },
      { key: 'C', text: "can't to" },
      { key: 'D', text: "won't able to" },
    ],
    correct: 'A',
    explanation:
      'Present Perfect ("yet") ile yapabilme becerisini ifade etmek için "be able to" kullanılır.',
  },
  {
    id: 68,
    category: 'modals',
    question: 'My grandfather ______ be a teacher before he retired ten years ago.',
    options: [
      { key: 'A', text: 'used to' },
      { key: 'B', text: 'use to' },
      { key: 'C', text: 'is used to' },
      { key: 'D', text: 'was used' },
    ],
    correct: 'A',
    explanation:
      'Geçmişte var olan ama artık sona ermiş durum ve meslekleri anlatmak için "used to + V1" kullanılır.',
  },
  {
    id: 69,
    category: 'modals',
    question: 'People ______ have smartphones in the 1990s; they used public payphones.',
    options: [
      { key: 'A', text: "didn't used to" },
      { key: 'B', text: "didn't use to" },
      { key: 'C', text: "weren't use to" },
      { key: 'D', text: "don't use to" },
    ],
    correct: 'B',
    explanation:
      'Olumsuz cümlede "didn\'t" geldiği için "use to" yalın halde (-d takısı olmadan) yazılır.',
  },
  {
    id: 70,
    category: 'modals',
    question: '______ you ______ play outside with your friends when you were a child?',
    options: [
      { key: 'A', text: 'Did / used to' },
      { key: 'B', text: 'Did / use to' },
      { key: 'C', text: 'Were / use to' },
      { key: 'D', text: 'Do / used to' },
    ],
    correct: 'B',
    explanation:
      'Geçmiş alışkanlıkları sorarken "Did + özne + use to + V1?" kalıbı kullanılır.',
  },
  {
    id: 71,
    category: 'modals',
    question: 'The roads are completely icy today. You ______ drive carefully or you will have an accident.',
    options: [
      { key: 'A', text: 'had better' },
      { key: 'B', text: 'used to' },
      { key: 'C', text: 'might not' },
      { key: 'D', text: "don't have to" },
    ],
    correct: 'A',
    explanation:
      'Yapılmadığında olumsuz sonuç doğuracak güçlü uyarılarda "had better + V1" kullanılır.',
  },
  {
    id: 72,
    category: 'modals',
    question: "You ______ forget your passport at home; otherwise, they won't let you on the flight.",
    options: [
      { key: 'A', text: 'had better not' },
      { key: 'B', text: "don't have to" },
      { key: 'C', text: "didn't use to" },
      { key: 'D', text: "couldn't" },
    ],
    correct: 'A',
    explanation: '"Had better" yapısının olumsuzu "had better not + V1" şeklindedir.',
  },
  {
    id: 73,
    category: "modals",
    question: "It's getting dark in here. ______ I turn on the lights?",
    options: [
      { key: 'A', text: 'Will' },
      { key: 'B', text: 'Shall' },
      { key: 'C', text: 'Must' },
      { key: 'D', text: 'Would' },
    ],
    correct: 'B',
    explanation: '"I" öznesiyle nazikçe yardım teklifinde bulunurken "Shall I + V1?" kullanılır.',
  },
  {
    id: 74,
    category: 'modals',
    question: 'Where ______ we go for dinner tonight? Do you have any suggestions?',
    options: [
      { key: 'A', text: 'shall' },
      { key: 'B', text: "mustn't" },
      { key: 'C', text: 'ought' },
      { key: 'D', text: 'used to' },
    ],
    correct: 'A',
    explanation: '"We" öznesiyle ortak karar ve öneri sorarken "Shall we + V1?" kullanılır.',
  },
  {
    id: 75,
    category: 'modals',
    question: "She isn't answering the door. She ______ have gone out for a walk.",
    options: [
      { key: 'A', text: 'may' },
      { key: 'B', text: 'can' },
      { key: 'C', text: 'shall' },
      { key: 'D', text: 'used to' },
    ],
    correct: 'A',
    explanation: 'Geçmişe yönelik ihtimal yürütürken "may/might + have + V3" yapısı kullanılır.',
  },

  // ===================== DİĞER (+25 SORU — TOPLAM 50) =====================
  {
    id: 76,
    category: 'misc',
    question: 'She saved money for two years ______ buy her first car.',
    options: [
      { key: 'A', text: 'so that' },
      { key: 'B', text: 'in order to' },
      { key: 'C', text: 'because' },
      { key: 'D', text: 'although' },
    ],
    correct: 'B',
    explanation:
      'Amaç bildirirken fiilin yalın halinden (buy) önce "in order to" (-mek amacıyla) kullanılır.',
  },
  {
    id: 77,
    category: 'misc',
    question: "I wrote the date in my calendar ______ I wouldn't forget the appointment.",
    options: [
      { key: 'A', text: 'in order to' },
      { key: 'B', text: 'so that' },
      { key: 'C', text: 'despite' },
      { key: 'D', text: 'because of' },
    ],
    correct: 'B',
    explanation: 'Amaç bildirirken arkasından özne + fiil (tam cümle) geliyorsa "so that" kullanılır.',
  },
  {
    id: 78,
    category: 'misc',
    question: 'He walked quietly into the house ______ wake the sleeping baby.',
    options: [
      { key: 'A', text: 'in order not to' },
      { key: 'B', text: 'so that' },
      { key: 'C', text: 'although' },
      { key: 'D', text: 'therefore' },
    ],
    correct: 'A',
    explanation:
      'Olumsuz amaç ("uyandırmamak için") bildirirken "in order not to + V1" kalıbı kullanılır.',
  },
  {
    id: 79,
    category: 'misc',
    question: '______ you are already here, you can help me carry these boxes.',
    options: [
      { key: 'A', text: 'Since' },
      { key: 'B', text: 'Despite' },
      { key: 'C', text: 'However' },
      { key: 'D', text: 'Although' },
    ],
    correct: 'A',
    explanation:
      'Cümle başında "-dığına göre / madem ki" anlamıyla sebep bildirirken "Since" veya "As" kullanılır.',
  },
  {
    id: 80,
    category: 'misc',
    question: '______ the exam was very difficult, almost all students passed.',
    options: [
      { key: 'A', text: 'Despite' },
      { key: 'B', text: 'Even though' },
      { key: 'C', text: 'Because of' },
      { key: 'D', text: 'So' },
    ],
    correct: 'B',
    explanation:
      'Beklenmedik zıtlığı vurgulamak ve ardından tam cümle getirmek için "Even though" kullanılır.',
  },
  {
    id: 81,
    category: 'misc',
    question: 'Some people prefer living in big cities, ______ others enjoy small towns.',
    options: [
      { key: 'A', text: 'while' },
      { key: 'B', text: 'because' },
      { key: 'C', text: 'therefore' },
      { key: 'D', text: 'in order to' },
    ],
    correct: 'A',
    explanation:
      'İki farklı durumu doğrudan kıyaslayıp zıtlık kurarken "while" ("oysa") kullanılır.',
  },
  {
    id: 82,
    category: 'misc',
    question: 'We stayed indoors all afternoon ______ it was pouring with rain outside.',
    options: [
      { key: 'A', text: 'as' },
      { key: 'B', text: 'so' },
      { key: 'C', text: 'although' },
      { key: 'D', text: 'despite' },
    ],
    correct: 'A',
    explanation: '"As" bağlacı cümle ortasında "because" ile aynı anlamda ("çünkü") neden bildirir.',
  },
  {
    id: 83,
    category: 'misc',
    question: 'The traffic was terrible this morning; ______, many employees arrived late.',
    options: [
      { key: 'A', text: 'although' },
      { key: 'B', text: 'as a result' },
      { key: 'C', text: 'despite' },
      { key: 'D', text: 'in order to' },
    ],
    correct: 'B',
    explanation:
      'İlk cümledeki durumun doğal sonucunu ("sonuç olarak") belirtmek için "as a result" kullanılır.',
  },
  {
    id: 84,
    category: 'misc',
    question: 'Would you like ______ tea or coffee while you wait?',
    options: [
      { key: 'A', text: 'any' },
      { key: 'B', text: 'some' },
      { key: 'C', text: 'many' },
      { key: 'D', text: 'few' },
    ],
    correct: 'B',
    explanation: 'İkram ve rica sorularında "any" yerine "some" tercih edilir.',
  },
  {
    id: 85,
    category: 'misc',
    question: "I checked the fridge, and there isn't ______ milk left for breakfast.",
    options: [
      { key: 'A', text: 'some' },
      { key: 'B', text: 'any' },
      { key: 'C', text: 'many' },
      { key: 'D', text: 'a few' },
    ],
    correct: 'B',
    explanation: 'Olumsuz cümlelerde ("isn\'t") sayılamayan ve çoğul isimlerle "any" kullanılır.',
  },
  {
    id: 86,
    category: 'misc',
    question: 'There is ______ need to worry; everything is completely under control.',
    options: [
      { key: 'A', text: 'any' },
      { key: 'B', text: 'no' },
      { key: 'C', text: 'many' },
      { key: 'D', text: 'few' },
    ],
    correct: 'B',
    explanation:
      'Fiil olumlu ("There is") olduğunda cümleye olumsuz anlam ("hiç gerek yok") katmak için "no" kullanılır.',
  },
  {
    id: 87,
    category: 'misc',
    question: 'This math problem is ______ difficult for a first-grade student to solve.',
    options: [
      { key: 'A', text: 'enough' },
      { key: 'B', text: 'too' },
      { key: 'C', text: 'many' },
      { key: 'D', text: 'a few' },
    ],
    correct: 'B',
    explanation: 'Sıfattan önce gelerek "gereğinden fazla / aşırı" anlamı katan belirteç "too"dur.',
  },
  {
    id: 88,
    category: 'misc',
    question: 'Is the water warm ______ for the children to swim in?',
    options: [
      { key: 'A', text: 'too' },
      { key: 'B', text: 'enough' },
      { key: 'C', text: 'much' },
      { key: 'D', text: 'many' },
    ],
    correct: 'B',
    explanation: '"Enough" (yeterince) kelimesi sıfatlardan ("warm") mutlaka sonra gelir.',
  },
  {
    id: 89,
    category: 'misc',
    question: "We don't have ______ chairs for all the guests in the living room.",
    options: [
      { key: 'A', text: 'too' },
      { key: 'B', text: 'enough' },
      { key: 'C', text: 'much' },
      { key: 'D', text: 'a little' },
    ],
    correct: 'B',
    explanation: '"Enough" kelimesi isimlerden ("chairs") önce gelerek "yeterli sayıda" anlamı verir.',
  },
  {
    id: 90,
    category: 'misc',
    question: '______ my parents are teachers at the same high school.',
    options: [
      { key: 'A', text: 'Both' },
      { key: 'B', text: 'Either' },
      { key: 'C', text: 'Neither' },
      { key: 'D', text: 'Every' },
    ],
    correct: 'A',
    explanation:
      'İki kişiden veya şeyden birlikte bahsederken "Both" (her ikisi de) çoğul fiil ile kullanılır.',
  },
  {
    id: 91,
    category: 'misc',
    question: '______ of the two answers is correct; you need to try again.',
    options: [
      { key: 'A', text: 'Both' },
      { key: 'B', text: 'Neither' },
      { key: 'C', text: 'All' },
      { key: 'D', text: 'Many' },
    ],
    correct: 'B',
    explanation: 'İki seçenekten "hiçbiri" derken olumlu fiil ile "Neither" kullanılır.',
  },
  {
    id: 92,
    category: 'misc',
    question: 'You can take ______ the bus or the train; both go to the city center.',
    options: [
      { key: 'A', text: 'neither' },
      { key: 'B', text: 'either' },
      { key: 'C', text: 'both' },
      { key: 'D', text: 'none' },
    ],
    correct: 'B',
    explanation: 'İki seçenekten birini tercih etme durumunda "either ... or" kalıbı kullanılır.',
  },
  {
    id: 93,
    category: 'misc',
    question: 'The bridge allows pedestrians to walk safely ______ the busy river.',
    options: [
      { key: 'A', text: 'into' },
      { key: 'B', text: 'across' },
      { key: 'C', text: 'at' },
      { key: 'D', text: 'on' },
    ],
    correct: 'B',
    explanation:
      'Bir nehrin veya caddenin bir ucundan karşı ucuna geçmeyi ifade ederken "across" kullanılır.',
  },
  {
    id: 94,
    category: 'misc',
    question: 'The train passed ______ a long dark tunnel under the mountain.',
    options: [
      { key: 'A', text: 'on' },
      { key: 'B', text: 'through' },
      { key: 'C', text: 'at' },
      { key: 'D', text: 'into' },
    ],
    correct: 'B',
    explanation:
      'Tünel veya orman gibi kapalı/çevrili bir alanın içinden geçip çıkmayı belirtirken "through" kullanılır.',
  },
  {
    id: 95,
    category: 'misc',
    question: 'Many students are interested ______ learning how to code mobile apps.',
    options: [
      { key: 'A', text: 'at' },
      { key: 'B', text: 'on' },
      { key: 'C', text: 'in' },
      { key: 'D', text: 'for' },
    ],
    correct: 'C',
    explanation: 'Bir şeye ilgi duymak anlamına gelen sabit sıfat + edat kalıbı "interested in"dir.',
  },
  {
    id: 96,
    category: 'misc',
    question: 'Amasra is famous ______ its fresh fish restaurants and historical castle.',
    options: [
      { key: 'A', text: 'with' },
      { key: 'B', text: 'for' },
      { key: 'C', text: 'at' },
      { key: 'D', text: 'in' },
    ],
    correct: 'B',
    explanation: 'Bir özelliği ile ünlü olmayı ifade eden sabit kalıp "famous for"dur.',
  },
  {
    id: 97,
    category: 'misc',
    question: "Don't worry, I will look ______ your cat while you are on holiday.",
    options: [
      { key: 'A', text: 'at' },
      { key: 'B', text: 'after' },
      { key: 'C', text: 'for' },
      { key: 'D', text: 'on' },
    ],
    correct: 'B',
    explanation: 'Birine veya bir canlıya bakmak, ilgilenmek anlamına gelen fiil kalıbı "look after"dır.',
  },
  {
    id: 98,
    category: 'misc',
    question: 'Whether we go camping this weekend depends ______ the weather.',
    options: [
      { key: 'A', text: 'in' },
      { key: 'B', text: 'at' },
      { key: 'C', text: 'on' },
      { key: 'D', text: 'for' },
    ],
    correct: 'C',
    explanation: '"Depend" fiili her zaman "on" edatı ile ("depend on" = -e bağlı olmak) kullanılır.',
  },
  {
    id: 99,
    category: 'misc',
    question: 'He apologized ______ being late to the morning meeting.',
    options: [
      { key: 'A', text: 'to' },
      { key: 'B', text: 'for' },
      { key: 'C', text: 'at' },
      { key: 'D', text: 'in' },
    ],
    correct: 'B',
    explanation: 'Bir şey için özür dilemek anlamında "apologize for + V-ing" kalıbı kullanılır.',
  },
  {
    id: 100,
    category: 'misc',
    question: 'She is extremely afraid ______ spiders and snakes.',
    options: [
      { key: 'A', text: 'from' },
      { key: 'B', text: 'of' },
      { key: 'C', text: 'at' },
      { key: 'D', text: 'with' },
    ],
    correct: 'B',
    explanation: 'Bir şeyden korkmak anlamına gelen sabit sıfat + edat kalıbı "afraid of" şeklindedir.',
  },

  // ===================== ZAMANLAR (+30 YENİ SORU — TOPLAM 60) =====================
  {
    id: 101,
    category: 'tenses',
    question: 'The museum ______ at 9:00 AM every Tuesday and closes at 6:00 PM.',
    options: [
      { key: 'A', text: 'is opening' },
      { key: 'B', text: 'opens' },
      { key: 'C', text: 'opened' },
      { key: 'D', text: 'has opened' },
    ],
    correct: 'B',
    explanation:
      'Müze, uçak veya ders programı gibi sabit tarifeler için Simple Present Tense (V1/V-s) kullanılır.',
  },
  {
    id: 102,
    category: 'tenses',
    question: 'Mark rarely ______ fast food because he prefers home-cooked meals.',
    options: [
      { key: 'A', text: 'eats' },
      { key: 'B', text: 'is eating' },
      { key: 'C', text: 'ate' },
      { key: 'D', text: 'has eaten' },
    ],
    correct: 'A',
    explanation:
      '"Rarely" (nadiren) sıklık zarfı genel alışkanlıkları bildirir; Simple Present Tense kullanılır.',
  },
  {
    id: 103,
    category: 'tenses',
    question: 'Look! Those mechanics ______ the broken engine right now.',
    options: [
      { key: 'A', text: 'repair' },
      { key: 'B', text: 'repaired' },
      { key: 'C', text: 'are repairing' },
      { key: 'D', text: 'have repaired' },
    ],
    correct: 'C',
    explanation:
      '"Look!" ve "right now" eylemin konuşma anında sürdüğünü gösterir; Present Continuous (am/is/are + V-ing) kullanılır.',
  },
  {
    id: 104,
    category: 'tenses',
    question: 'Electric cars ______ more and more popular around the world nowadays.',
    options: [
      { key: 'A', text: 'become' },
      { key: 'B', text: 'became' },
      { key: 'C', text: 'are becoming' },
      { key: 'D', text: 'had become' },
    ],
    correct: 'C',
    explanation:
      '"Nowadays" (bugünlerde) ile anlatılan değişen ve gelişen durumlarda Present Continuous kullanılır.',
  },
  {
    id: 105,
    category: 'tenses',
    question: 'Our neighbors ______ a renovated farmhouse in the countryside two months ago.',
    options: [
      { key: 'A', text: 'buy' },
      { key: 'B', text: 'bought' },
      { key: 'C', text: 'have bought' },
      { key: 'D', text: 'are buying' },
    ],
    correct: 'B',
    explanation:
      '"Two months ago" geçmişte kesin bir zamanı belirttiği için Simple Past Tense (V2) kullanılır.',
  },
  {
    id: 106,
    category: 'tenses',
    question: 'What time ______ the concert ______ at the stadium last Saturday?',
    options: [
      { key: 'A', text: 'did / start' },
      { key: 'B', text: 'does / start' },
      { key: 'C', text: 'has / started' },
      { key: 'D', text: 'was / starting' },
    ],
    correct: 'A',
    explanation:
      '"Last Saturday" belirli geçmiş zaman zarfıdır; geçmiş zaman sorularında "Did + özne + V1" kullanılır.',
  },
  {
    id: 107,
    category: 'tenses',
    question: 'I ______ a shower when the electricity suddenly went out.',
    options: [
      { key: 'A', text: 'took' },
      { key: 'B', text: 'was taking' },
      { key: 'C', text: 'have taken' },
      { key: 'D', text: 'take' },
    ],
    correct: 'B',
    explanation:
      'Geçmişte devam eden bir eylem başka bir olayla (went out) kesildiğinde süren eylem için Past Continuous (was/were + V-ing) kullanılır.',
  },
  {
    id: 108,
    category: 'tenses',
    question: 'Yesterday afternoon at 3:30, the board members ______ the annual budget.',
    options: [
      { key: 'A', text: 'discussed' },
      { key: 'B', text: 'were discussing' },
      { key: 'C', text: 'have discussed' },
      { key: 'D', text: 'discuss' },
    ],
    correct: 'B',
    explanation:
      'Geçmişte tam bir saatte (yesterday at 3:30) yapılmakta olan eylemler için Past Continuous kullanılır.',
  },
  {
    id: 109,
    category: 'tenses',
    question: 'I think humans ______ on Mars within the next fifty years.',
    options: [
      { key: 'A', text: 'land' },
      { key: 'B', text: 'are landing' },
      { key: 'C', text: 'will land' },
      { key: 'D', text: 'landed' },
    ],
    correct: 'C',
    explanation:
      '"I think" ile ifade edilen kişisel gelecek öngörüleri ve tahminlerinde "will + V1" kullanılır.',
  },
  {
    id: 110,
    category: 'tenses',
    question: 'We have already bought the paint; we ______ the living room walls this weekend.',
    options: [
      { key: 'A', text: 'will paint' },
      { key: 'B', text: 'are going to paint' },
      { key: 'C', text: 'painted' },
      { key: 'D', text: 'have painted' },
    ],
    correct: 'B',
    explanation:
      'Önceden hazırlığı yapılmış (boya alınmış) kesin plan ve niyetlerde "be going to + V1" kullanılır.',
  },
  {
    id: 111,
    category: 'tenses',
    question: '"Would you like some lunch?" — "No thanks, I ______ just ______ a big sandwich."',
    options: [
      { key: 'A', text: 'have / had' },
      { key: 'B', text: 'did / have' },
      { key: 'C', text: 'am / having' },
      { key: 'D', text: 'had / had' },
    ],
    correct: 'A',
    explanation:
      '"Just" (az önce) zarfı yakın zamanda tamamlanmış ve etkisi süren eylemlerde Present Perfect (have/has + V3) ile kullanılır.',
  },
  {
    id: 112,
    category: 'tenses',
    question: 'Mr. Yılmaz ______ the manager of this bank branch for fifteen years.',
    options: [
      { key: 'A', text: 'is' },
      { key: 'B', text: 'was' },
      { key: 'C', text: 'has been' },
      { key: 'D', text: 'is being' },
    ],
    correct: 'C',
    explanation:
      'Geçmişte başlayıp hala devam eden bir durumu ("for fifteen years") anlatırken Present Perfect (has been) kullanılır.',
  },
  {
    id: 113,
    category: 'tenses',
    question: 'Someone ______ the front window, and there is glass all over the floor.',
    options: [
      { key: 'A', text: 'broke' },
      { key: 'B', text: 'has broken' },
      { key: 'C', text: 'breaks' },
      { key: 'D', text: 'was breaking' },
    ],
    correct: 'B',
    explanation:
      'Zamanı verilmeyen geçmiş bir eylemin sonucu şu an gözle görülüyorsa (yerdeki camlar) Present Perfect kullanılır.',
  },
  {
    id: 114,
    category: 'tenses',
    question: 'The scientists ______ this rare species of bird in the Amazon since 2019.',
    options: [
      { key: 'A', text: 'study' },
      { key: 'B', text: 'studied' },
      { key: 'C', text: 'have been studying' },
      { key: 'D', text: 'had studied' },
    ],
    correct: 'C',
    explanation:
      '"Since 2019" ile geçmişten bugüne kesintisiz süren eylemi vurgulamak için Present Perfect Continuous (have/has been + V-ing) kullanılır.',
  },
  {
    id: 115,
    category: 'tenses',
    question: 'Why is your jacket all wet? ______ you ______ in the rain without an umbrella?',
    options: [
      { key: 'A', text: 'Have / been walking' },
      { key: 'B', text: 'Did / walk' },
      { key: 'C', text: 'Are / walking' },
      { key: 'D', text: 'Do / walk' },
    ],
    correct: 'A',
    explanation:
      'Şu anki fiziksel bir durumun (ceketin ıslak olması) ardındaki süregelen eylemi sorarken Present Perfect Continuous kullanılır.',
  },
  {
    id: 116,
    category: 'tenses',
    question: 'She ______ five cups of coffee today, so she might have trouble sleeping.',
    options: [
      { key: 'A', text: 'has been drinking' },
      { key: 'B', text: 'has drunk' },
      { key: 'C', text: 'drank' },
      { key: 'D', text: 'is drinking' },
    ],
    correct: 'B',
    explanation:
      'Tamamlanan sayı ve adede ("five cups of coffee") odaklanıldığında Present Perfect (has + V3) kullanılır.',
  },
  {
    id: 117,
    category: 'tenses',
    question: 'My back hurts because I ______ heavy boxes in the garage all afternoon.',
    options: [
      { key: 'A', text: 'lift' },
      { key: 'B', text: 'lifted' },
      { key: 'C', text: 'have been lifting' },
      { key: 'D', text: 'had lifted' },
    ],
    correct: 'C',
    explanation:
      '"All afternoon" boyunca süren ve etkisi şu an hissedilen (sırt ağrısı) eylemde Present Perfect Continuous kullanılır.',
  },
  {
    id: 118,
    category: 'tenses',
    question: 'After the guests ______, we started cleaning up the dining room.',
    options: [
      { key: 'A', text: 'leave' },
      { key: 'B', text: 'have left' },
      { key: 'C', text: 'had left' },
      { key: 'D', text: 'are leaving' },
    ],
    correct: 'C',
    explanation:
      'Geçmişte yaşanan iki olaydan daha önce gerçekleşeni ("geçmişin geçmişi") anlatmak için "After" ile Past Perfect (had + V3) kullanılır.',
  },
  {
    id: 119,
    category: 'tenses',
    question: "David couldn't enter the building because he ______ his ID badge at home.",
    options: [
      { key: 'A', text: 'forgets' },
      { key: 'B', text: 'has forgotten' },
      { key: 'C', text: 'had forgotten' },
      { key: 'D', text: 'is forgetting' },
    ],
    correct: 'C',
    explanation:
      'Geçmişteki bir engelin (binaya girememesi) daha önceki sebebini açıklarken Past Perfect kullanılır.',
  },
  {
    id: 120,
    category: 'tenses',
    question: 'Before the Wright brothers flew in 1903, nobody ______ a powered aircraft.',
    options: [
      { key: 'A', text: 'has built' },
      { key: 'B', text: 'had built' },
      { key: 'C', text: 'builds' },
      { key: 'D', text: 'was building' },
    ],
    correct: 'B',
    explanation:
      '"Before + geçmiş zaman" yapısında, o tarihten önceki süreci anlatmak için Past Perfect kullanılır.',
  },
  {
    id: 121,
    category: 'tenses',
    question: 'The orchestra ______ for six months before they gave their first live performance.',
    options: [
      { key: 'A', text: 'has been rehearsing' },
      { key: 'B', text: 'had been rehearsing' },
      { key: 'C', text: 'is rehearsing' },
      { key: 'D', text: 'rehearses' },
    ],
    correct: 'B',
    explanation:
      'Geçmişteki bir olaydan (gave) önce belirli bir süre devam eden hazırlık sürecini vurgulamak için Past Perfect Continuous (had been + V-ing) kullanılır.',
  },
  {
    id: 122,
    category: 'tenses',
    question: 'The ground was covered in white because it ______ all night long.',
    options: [
      { key: 'A', text: 'has been snowing' },
      { key: 'B', text: 'had been snowing' },
      { key: 'C', text: 'is snowing' },
      { key: 'D', text: 'snows' },
    ],
    correct: 'B',
    explanation:
      'Geçmişteki bir görüntünün (yerlerin karla kaplı olması) öncesindeki süregelen nedeni için Past Perfect Continuous kullanılır.',
  },
  {
    id: 123,
    category: 'tenses',
    question: 'At midnight tonight, most people in the city ______ peacefully.',
    options: [
      { key: 'A', text: 'will sleep' },
      { key: 'B', text: 'will be sleeping' },
      { key: 'C', text: 'slept' },
      { key: 'D', text: 'have slept' },
    ],
    correct: 'B',
    explanation:
      '"At midnight tonight" gelecekte belirli bir anda devam etmekte olacak eylemi gösterir; Future Continuous (will be + V-ing) kullanılır.',
  },
  {
    id: 124,
    category: 'tenses',
    question: '______ you ______ past the post office on your way home this afternoon?',
    options: [
      { key: 'A', text: 'Will / be passing' },
      { key: 'B', text: 'Do / pass' },
      { key: 'C', text: 'Did / pass' },
      { key: 'D', text: 'Have / passed' },
    ],
    correct: 'A',
    explanation:
      'Gelecekte planlı olarak gerçekleşecek bir eylemi kibar bir şekilde sorarken Future Continuous kullanılır.',
  },
  {
    id: 125,
    category: 'tenses',
    question: 'By 2030, the city council ______ a brand-new metro line.',
    options: [
      { key: 'A', text: 'will build' },
      { key: 'B', text: 'will have built' },
      { key: 'C', text: 'built' },
      { key: 'D', text: 'is building' },
    ],
    correct: 'B',
    explanation:
      '"By 2030" gelecekte belirli bir tarihe kadar tamamlanmış olacak eylemi bildirir; Future Perfect (will have + V3) kullanılır.',
  },
  {
    id: 126,
    category: 'tenses',
    question: "Don't worry; I ______ the report before the manager asks for it.",
    options: [
      { key: 'A', text: 'will have written' },
      { key: 'B', text: 'write' },
      { key: 'C', text: 'was writing' },
      { key: 'D', text: 'have written' },
    ],
    correct: 'A',
    explanation:
      'Gelecekteki başka bir olaydan (asks) önce bitmiş olacak eylemler için Future Perfect kullanılır.',
  },
  {
    id: 127,
    category: 'tenses',
    question: 'This luxury sports car ______ over two hundred thousand dollars.',
    options: [
      { key: 'A', text: 'is costing' },
      { key: 'B', text: 'costs' },
      { key: 'C', text: 'has been costing' },
      { key: 'D', text: 'was costing' },
    ],
    correct: 'B',
    explanation:
      '"Cost" (mal olmak/fiyatı olmak) durum bildiren bir fiil (stative verb) olduğu için Simple Present Tense ile kullanılır.',
  },
  {
    id: 128,
    category: 'tenses',
    question: 'William Shakespeare ______ thirty-seven plays during his lifetime.',
    options: [
      { key: 'A', text: 'has written' },
      { key: 'B', text: 'wrote' },
      { key: 'C', text: 'writes' },
      { key: 'D', text: 'had written' },
    ],
    correct: 'B',
    explanation:
      'Hayatı sona ermiş kişilerle ilgili tamamlanmış geçmiş olaylarda Present Perfect değil Simple Past Tense (V2) kullanılır.',
  },
  {
    id: 129,
    category: 'tenses',
    question: 'The tourists ______ along the ancient ruins when it suddenly started to hail.',
    options: [
      { key: 'A', text: 'strolled' },
      { key: 'B', text: 'were strolling' },
      { key: 'C', text: 'have strolled' },
      { key: 'D', text: 'stroll' },
    ],
    correct: 'B',
    explanation:
      'Geçmişte devam eden eylem ("were strolling") aniden başlayan başka bir olayla ("started") kesilmiştir.',
  },
  {
    id: 130,
    category: 'tenses',
    question: 'I promise I ______ anyone your secret; you can completely trust me.',
    options: [
      { key: 'A', text: 'am not going to tell' },
      { key: 'B', text: "won't tell" },
      { key: 'C', text: "didn't tell" },
      { key: 'D', text: "haven't told" },
    ],
    correct: 'B',
    explanation: 'Söz verme (promise) ifadelerinde her zaman "will / won\'t + V1" kullanılır.',
  },

  // ===================== MODALS (+20 YENİ SORU — TOPLAM 40) =====================
  {
    id: 131,
    category: 'modals',
    question: 'That light in the kitchen ______ be on; everyone left the house an hour ago.',
    options: [
      { key: 'A', text: 'must' },
      { key: 'B', text: "can't" },
      { key: 'C', text: 'should' },
      { key: 'D', text: 'may' },
    ],
    correct: 'B',
    explanation:
      'Güçlü kanıta dayalı olumsuz çıkarımlarda ("olamaz / mümkün değil") "can\'t + V1" kullanılır.',
  },
  {
    id: 132,
    category: 'modals',
    question: '______ I borrow your charger for ten minutes? My phone battery is at 2%.',
    options: [
      { key: 'A', text: 'Must' },
      { key: 'B', text: 'Can' },
      { key: 'C', text: 'Should' },
      { key: 'D', text: 'Shall' },
    ],
    correct: 'B',
    explanation: 'Günlük dilde izin isterken veya rica ederken "Can I + V1...?" kalıbı kullanılır.',
  },
  {
    id: 133,
    category: 'modals',
    question: 'Students ______ use their mobile phones during the final examination.',
    options: [
      { key: 'A', text: "don't have to" },
      { key: 'B', text: "mustn't" },
      { key: 'C', text: "needn't" },
      { key: 'D', text: "couldn't" },
    ],
    correct: 'B',
    explanation: 'Sınav kuralları gibi kesin yasakları ifade ederken "mustn\'t + V1" kullanılır.',
  },
  {
    id: 134,
    category: 'modals',
    question: 'You ______ wear protective goggles while operating this laser machine.',
    options: [
      { key: 'A', text: 'must' },
      { key: 'B', text: "can't" },
      { key: 'C', text: 'might not' },
      { key: 'D', text: 'used to' },
    ],
    correct: 'A',
    explanation: 'İş güvenliği ve zorunlu kurallarda güçlü gereklilik bildirmek için "must + V1" kullanılır.',
  },
  {
    id: 135,
    category: 'modals',
    question: 'Sarah works from home, so she ______ commute in rush-hour traffic.',
    options: [
      { key: 'A', text: "mustn't" },
      { key: 'B', text: "doesn't have to" },
      { key: 'C', text: "can't" },
      { key: 'D', text: "shouldn't" },
    ],
    correct: 'B',
    explanation:
      'Tekil özneler (she) için zorunluluk olmadığını ("gerek yok") anlatırken "doesn\'t have to + V1" kullanılır.',
  },
  {
    id: 136,
    category: 'modals',
    question: 'Our flight was cancelled due to fog, so we ______ stay at an airport hotel.',
    options: [
      { key: 'A', text: 'must' },
      { key: 'B', text: 'had to' },
      { key: 'C', text: 'have to' },
      { key: 'D', text: 'should' },
    ],
    correct: 'B',
    explanation: '"Must" ve "have to" yapılarının geçmiş zaman zorunluluk hali "had to + V1" şeklindedir.',
  },
  {
    id: 137,
    category: 'modals',
    question: "You ______ eat so much sugar right before going to bed; it's bad for your teeth.",
    options: [
      { key: 'A', text: "shouldn't" },
      { key: 'B', text: "don't have to" },
      { key: 'C', text: "couldn't" },
      { key: 'D', text: 'might not' },
    ],
    correct: 'A',
    explanation: 'Yapılmaması gereken bir durumu tavsiye ederken "shouldn\'t + V1" kullanılır.',
  },
  {
    id: 138,
    category: 'modals',
    question: 'We ______ respect elderly people and offer them our seats on the bus.',
    options: [
      { key: 'A', text: 'ought to' },
      { key: 'B', text: 'used to' },
      { key: 'C', text: 'might to' },
      { key: 'D', text: 'had better to' },
    ],
    correct: 'A',
    explanation: 'Toplumsal sorumluluk ve doğru olanı tavsiye etme anlamında "ought to + V1" kullanılır.',
  },
  {
    id: 139,
    category: 'modals',
    question: 'I ______ book a table for two near the window for tomorrow evening, please.',
    options: [
      { key: 'A', text: 'would like to' },
      { key: 'B', text: 'had better' },
      { key: 'C', text: 'used to' },
      { key: 'D', text: 'shall' },
    ],
    correct: 'A',
    explanation: 'Kibar bir istek veya rezervasyon talebinde bulunurken "would like to + V1" kalıbı kullanılır.',
  },
  {
    id: 140,
    category: 'modals',
    question: 'The fog was so thick that the pilot ______ see the runway clearly.',
    options: [
      { key: 'A', text: "can't" },
      { key: 'B', text: "couldn't" },
      { key: 'C', text: "mustn't" },
      { key: 'D', text: "shouldn't" },
    ],
    correct: 'B',
    explanation: 'Geçmişteki bir imkansızlığı veya yapamama durumunu anlatırken "couldn\'t + V1" kullanılır.',
  },
  {
    id: 141,
    category: 'modals',
    question: 'Take a sweater with you; the evening breeze ______ get quite chilly near the sea.',
    options: [
      { key: 'A', text: 'may' },
      { key: 'B', text: "mustn't" },
      { key: 'C', text: 'has to' },
      { key: 'D', text: 'used to' },
    ],
    correct: 'A',
    explanation: 'Olumlu bir olasılık veya ihtimalden bahsederken "may + V1" kullanılır.',
  },
  {
    id: 142,
    category: 'modals',
    question: 'The traffic is terrible, so the delivery truck ______ arrive before 5 PM.',
    options: [
      { key: 'A', text: 'might not' },
      { key: 'B', text: "can't to" },
      { key: 'C', text: "mustn't to" },
      { key: 'D', text: 'used not' },
    ],
    correct: 'A',
    explanation: 'Olumsuz ihtimal ("gelmeyebilir / yetişmeyebilir") bildirirken "might not + V1" kullanılır.',
  },
  {
    id: 143,
    category: 'modals',
    question: 'After physical therapy, he hopes to ______ walk without crutches again.',
    options: [
      { key: 'A', text: 'can' },
      { key: 'B', text: 'be able to' },
      { key: 'C', text: 'could' },
      { key: 'D', text: 'must' },
    ],
    correct: 'B',
    explanation:
      '"Hope to / want to" gibi mastar yapılarından sonra "can" kullanılamaz; yerine "be able to" gelir.',
  },
  {
    id: 144,
    category: 'modals',
    question: 'Although the current was strong, the lifeguard ______ rescue the swimmer.',
    options: [
      { key: 'A', text: 'could' },
      { key: 'B', text: 'was able to' },
      { key: 'C', text: 'can' },
      { key: 'D', text: 'may' },
    ],
    correct: 'B',
    explanation:
      'Geçmişte zor bir durumda tek seferlik başarılan eylemlerde "could" yerine "was/were able to" kullanılır.',
  },
  {
    id: 145,
    category: 'modals',
    question: 'There ______ be an old cinema on this corner, but now there is a supermarket.',
    options: [
      { key: 'A', text: 'used to' },
      { key: 'B', text: 'use to' },
      { key: 'C', text: 'was used to' },
      { key: 'D', text: 'would to' },
    ],
    correct: 'A',
    explanation: 'Geçmişte var olan ancak artık değişmiş durumları anlatırken "used to + V1" kullanılır.',
  },
  {
    id: 146,
    category: 'modals',
    question: 'I ______ like broccoli when I was a kid, though it is my favorite vegetable now.',
    options: [
      { key: 'A', text: "didn't used to" },
      { key: 'B', text: "didn't use to" },
      { key: 'C', text: "wasn't use to" },
      { key: 'D', text: "couldn't to" },
    ],
    correct: 'B',
    explanation:
      'Geçmişte olmayan alışkanlık veya beğenilerde "didn\'t use to + V1" ("use" yalın halde) kullanılır.',
  },
  {
    id: 147,
    category: 'modals',
    question: 'Your tire looks almost flat; you ______ stop at the next gas station to check it.',
    options: [
      { key: 'A', text: 'had better' },
      { key: 'B', text: 'used to' },
      { key: 'C', text: 'might not' },
      { key: 'D', text: "don't have to" },
    ],
    correct: 'A',
    explanation:
      'Acil bir risk durumunda ("yoksa lastik patlayabilir") güçlü uyarı verirken "had better + V1" kullanılır.',
  },
  {
    id: 148,
    category: 'modals',
    question: "We ______ spend all our savings on this trip, or we won't have enough for rent.",
    options: [
      { key: 'A', text: 'had better not' },
      { key: 'B', text: "don't have to" },
      { key: 'C', text: "didn't use to" },
      { key: 'D', text: "couldn't" },
    ],
    correct: 'A',
    explanation:
      'Olumsuz sonuç doğuracak bir davranıştan kaçınma uyarısı yaparken "had better not + V1" kullanılır.',
  },
  {
    id: 149,
    category: 'modals',
    question: 'Your suitcase looks heavy. ______ I help you carry it up the stairs?',
    options: [
      { key: 'A', text: 'Will' },
      { key: 'B', text: 'Shall' },
      { key: 'C', text: 'Must' },
      { key: 'D', text: 'Would' },
    ],
    correct: 'B',
    explanation: '"I" öznesiyle nazikçe yardım teklifinde bulunurken "Shall I + V1?" kalıbı kullanılır.',
  },
  {
    id: 150,
    category: 'modals',
    question: "It's a gorgeous sunny day. ______ we go for a picnic by the lake?",
    options: [
      { key: 'A', text: 'Must' },
      { key: 'B', text: 'Shall' },
      { key: 'C', text: 'Would' },
      { key: 'D', text: 'Ought' },
    ],
    correct: 'B',
    explanation: '"We" öznesiyle birlikte ortak etkinlik önerisi sunarken "Shall we + V1?" kullanılır.',
  },
];

export const GRAMMAR_MINI_TEST_TOTAL = GRAMMAR_QUESTIONS.length;

const shuffleArray = <T,>(items: T[]): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const ROUND_SIZE = 10;

const getCategoryPool = (filter: QuizFilter): GrammarQuestion[] =>
  filter === 'all'
    ? GRAMMAR_QUESTIONS
    : GRAMMAR_QUESTIONS.filter((q) => q.category === filter);

const drawQuestionPack = (
  filter: QuizFilter,
  seenSet: Set<number>
): GrammarQuestion[] => {
  const pool = getCategoryPool(filter);
  const packSize = Math.min(ROUND_SIZE, pool.length);

  const unseen = pool.filter((q) => !seenSet.has(q.id));
  let selected: GrammarQuestion[] = [];

  if (unseen.length >= packSize) {
    selected = shuffleArray(unseen).slice(0, packSize);
    selected.forEach((q) => seenSet.add(q.id));
  } else {
    // Take all remaining unseen questions first, then reset cycle and fill remaining slots without duplicates
    const firstPart = shuffleArray(unseen);
    const pickedIds = new Set(firstPart.map((q) => q.id));
    seenSet.clear();

    const remainingNeeded = packSize - firstPart.length;
    const refillCandidates = pool.filter((q) => !pickedIds.has(q.id));
    const secondPart = shuffleArray(refillCandidates).slice(0, remainingNeeded);

    selected = shuffleArray([...firstPart, ...secondPart]);
    selected.forEach((q) => seenSet.add(q.id));
  }

  return selected;
};

const getCategoryBadge = (category: GrammarQuestion['category']) => {
  if (category === 'tenses') {
    return {
      label: 'Zamanlar',
      cls: 'bg-[#ecfdf5] dark:bg-[#022c22] text-[#047857] dark:text-[#6ee7b7] border border-[#a7f3d0] dark:border-[#065f46]',
    };
  }
  if (category === 'modals') {
    return {
      label: 'Modals',
      cls: 'bg-[#eef2ff] dark:bg-[#1e1b4b] text-[#4338ca] dark:text-[#a5b4fc] border border-[#c7d2fe] dark:border-[#3730a3]',
    };
  }
  return {
    label: 'Diğer',
    cls: 'bg-[#fffbeb] dark:bg-[#451a03] text-[#b45309] dark:text-[#fcd34d] border border-[#fde68a] dark:border-[#92400e]',
  };
};

interface GrammarMiniTestProps {
  onNavigateToHome?: () => void;
  darkMode?: boolean;
}

export const GrammarMiniTest: React.FC<GrammarMiniTestProps> = ({
  onNavigateToHome,
  darkMode,
}) => {
  const isDark =
    typeof darkMode === 'boolean'
      ? darkMode
      : typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

  const seenIdsByFilterRef = useRef<Record<QuizFilter, Set<number>>>({
    all: new Set<number>(),
    tenses: new Set<number>(),
    modals: new Set<number>(),
    misc: new Set<number>(),
  });

  const [filter, setFilter] = useState<QuizFilter>('all');
  const [deck, setDeck] = useState<GrammarQuestion[]>(() =>
    drawQuestionPack('all', seenIdsByFilterRef.current.all)
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<OptionKey | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [yanlisSorular, setYanlisSorular] = useState<GrammarQuestion[]>([]);
  const [isWrongRetryMode, setIsWrongRetryMode] = useState(false);
  const [isFinished, setIsFinished] = useState(false);

  const resetWithFilter = (nextFilter: QuizFilter) => {
    setFilter(nextFilter);
    setDeck(drawQuestionPack(nextFilter, seenIdsByFilterRef.current[nextFilter]));
    setCurrentIndex(0);
    setSelectedOption(null);
    setCorrectCount(0);
    setAnsweredCount(0);
    setYanlisSorular([]);
    setIsWrongRetryMode(false);
    setIsFinished(false);
  };

  const handleRetryWrongQuestions = () => {
    if (yanlisSorular.length === 0) return;
    const retryDeck = shuffleArray(yanlisSorular);
    setDeck(retryDeck);
    setCurrentIndex(0);
    setSelectedOption(null);
    setCorrectCount(0);
    setAnsweredCount(0);
    setYanlisSorular([]);
    setIsWrongRetryMode(true);
    setIsFinished(false);
  };

  const handleExitToHome = () => {
    resetWithFilter('all');
    if (onNavigateToHome) {
      onNavigateToHome();
    }
  };

  const handleSelectOption = (optionKey: OptionKey) => {
    if (selectedOption !== null) return; // Lock after selection
    const currentQ = deck[currentIndex];
    setSelectedOption(optionKey);
    setAnsweredCount((prev) => prev + 1);
    if (optionKey === currentQ.correct) {
      setCorrectCount((prev) => prev + 1);
    } else {
      setYanlisSorular((prev) =>
        prev.some((q) => q.id === currentQ.id) ? prev : [...prev, currentQ]
      );
    }
  };

  const handleNext = () => {
    if (currentIndex + 1 >= deck.length) {
      setIsFinished(true);
    } else {
      setCurrentIndex((prev) => prev + 1);
      setSelectedOption(null);
    }
  };

  const currentQuestion = deck[currentIndex];
  const totalQuestions = deck.length;
  const wrongCount = Math.max(0, answeredCount - correctCount);
  const accuracy = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;

  const filterButtons: Array<{ key: QuizFilter; label: string }> = [
    { key: 'all', label: 'Karışık' },
    { key: 'tenses', label: 'Zamanlar' },
    { key: 'modals', label: 'Modals' },
    { key: 'misc', label: 'Diğer' },
  ];

  const renderQuestionText = (text: string) => {
    const parts = text.split('______');
    if (parts.length === 1) return text;

    return parts.map((part, idx) => (
      <React.Fragment key={idx}>
        {part}
        {idx < parts.length - 1 && (
          <span className="inline-block mx-1 px-2.5 py-0.5 rounded-lg bg-[#ecfdf5] dark:bg-[#064e3b] border-b-2 border-[#16a34a] dark:border-[#34d399] font-mono text-[#047857] dark:text-[#6ee7b7] align-baseline">
            ______
          </span>
        )}
      </React.Fragment>
    ));
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* Topic Filter Bar */}
      <div className="bg-[#ffffff] dark:bg-[#1e293b] rounded-3xl p-3.5 sm:p-4 border border-[#e2e8f0] dark:border-[#334155] shadow-2xs space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#475569] dark:text-[#94a3b8]">
            <Shuffle width={13} height={13} fill="none" stroke="currentColor" className="w-3.5 h-3.5 shrink-0" />
            <span>Konu Filtresi</span>
          </div>
          {!isFinished && (
            <button
              type="button"
              onClick={() => resetWithFilter(filter)}
              className="text-[11px] font-bold text-[#16a34a] dark:text-[#34d399] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw width={12} height={12} fill="none" stroke="currentColor" className="w-3 h-3" />
              <span>Karıştır</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2">
          {filterButtons.map((btn) => {
            const isActive = filter === btn.key;
            return (
              <button
                key={btn.key}
                type="button"
                onClick={() => resetWithFilter(btn.key)}
                style={
                  isActive
                    ? { backgroundColor: '#2563eb', color: '#ffffff', borderColor: '#1d4ed8' }
                    : undefined
                }
                className={`px-2.5 py-2 rounded-xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer text-center border ${
                  isActive
                    ? 'bg-[#2563eb] dark:bg-[#2563eb] text-[#ffffff] border-[#1d4ed8] dark:border-[#3b82f6] shadow-xs'
                    : 'bg-[#f8fafc] dark:bg-[#0f172a] text-[#334155] dark:text-[#cbd5e1] border-[#e2e8f0] dark:border-[#334155] hover:border-[#3b82f6]'
                }`}
              >
                {btn.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Finished Result Summary Card */}
      {isFinished ? (
        <div className="bg-[#ffffff] dark:bg-[#1e293b] rounded-3xl p-6 sm:p-8 border border-[#e2e8f0] dark:border-[#334155] shadow-sm text-center space-y-5 animate-in fade-in duration-200">
          <div className="w-16 h-16 mx-auto rounded-3xl bg-[#ecfdf5] dark:bg-[#064e3b] border border-[#a7f3d0] dark:border-[#059669] flex items-center justify-center">
            {accuracy >= 70 ? (
              <Trophy width={32} height={32} fill="none" stroke="#16a34a" className="w-8 h-8 dark:stroke-[#34d399]" />
            ) : (
              <Award width={32} height={32} fill="none" stroke="#16a34a" className="w-8 h-8 dark:stroke-[#34d399]" />
            )}
          </div>

          <div className="space-y-1">
            {isWrongRetryMode && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#fffbeb] dark:bg-[#451a03] border border-[#fde68a] dark:border-[#92400e] text-[#b45309] dark:text-[#fcd34d] text-[11px] font-bold mb-1">
                Yanlış Sorular Tekrarı
              </span>
            )}
            <h3 className="text-xl sm:text-2xl font-extrabold font-['Outfit'] text-[#0f172a] dark:text-[#f8fafc]">
              {answeredCount === 0
                ? 'Test Sonlandırıldı'
                : accuracy >= 85
                ? 'Harika Performans!'
                : accuracy >= 60
                ? 'Güzel İlerleme!'
                : 'Pratik Yapmaya Devam!'}
            </h3>
            <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94a3b8]">
              {answeredCount === totalQuestions
                ? `Toplam ${totalQuestions} gramer sorusunu tamamladın.`
                : `${totalQuestions} sorudan ${answeredCount} tanesini yanıtladın.`}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            <div className="p-3.5 rounded-2xl bg-[#ecfdf5] dark:bg-[#022c22] border border-[#a7f3d0] dark:border-[#065f46]">
              <p className="text-2xl font-extrabold font-['Outfit'] text-[#15803d] dark:text-[#6ee7b7]">
                {correctCount}
              </p>
              <p className="text-[11px] font-bold text-[#065f46] dark:text-[#a7f3d0] mt-0.5">
                Doğru
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#fff1f2] dark:bg-[#4c0519] border border-[#fecdd3] dark:border-[#881337]">
              <p className="text-2xl font-extrabold font-['Outfit'] text-[#be123c] dark:text-[#fda4af]">
                {wrongCount}
              </p>
              <p className="text-[11px] font-bold text-[#9f1239] dark:text-[#fecdd3] mt-0.5">
                Yanlış
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#eff6ff] dark:bg-[#172554] border border-[#bfdbfe] dark:border-[#1e40af]">
              <p className="text-2xl font-extrabold font-['Outfit'] text-[#1d4ed8] dark:text-[#93c5fd]">
                %{accuracy}
              </p>
              <p className="text-[11px] font-bold text-[#1e40af] dark:text-[#bfdbfe] mt-0.5">
                Başarı
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
              {yanlisSorular.length > 0 && (
                <button
                  type="button"
                  onClick={handleRetryWrongQuestions}
                  style={{ backgroundColor: '#d97706', color: '#ffffff' }}
                  className="w-full sm:flex-1 min-h-[48px] px-5 py-3 rounded-2xl bg-[#d97706] hover:bg-[#b45309] text-[#ffffff] text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer active:scale-[0.99]"
                >
                  <RotateCcw width={16} height={16} fill="none" stroke="#ffffff" className="w-4 h-4 shrink-0" />
                  <span>Yanlışları Tekrar Çöz ({yanlisSorular.length} Soru)</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => resetWithFilter(filter)}
                style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
                className="legacy-btn-green w-full sm:flex-1 min-h-[48px] px-5 py-3 rounded-2xl bg-[#16a34a] hover:bg-[#15803d] text-[#ffffff] text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer active:scale-[0.99]"
              >
                <RotateCcw width={16} height={16} fill="none" stroke="#ffffff" className="w-4 h-4 shrink-0" />
                <span>Yeni 10 Soru Çöz</span>
              </button>
            </div>

            {onNavigateToHome && (
              <button
                type="button"
                onClick={handleExitToHome}
                className={`w-full min-h-[44px] py-3 px-4 rounded-2xl border text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-[0.99] ${
                  isDark
                    ? 'bg-transparent hover:bg-[#0f172a] text-[#cbd5e1] border-[#475569]'
                    : 'bg-transparent hover:bg-[#f8fafc] text-[#334155] border-[#cbd5e1]'
                }`}
              >
                <Home width={16} height={16} fill="none" stroke="currentColor" className="w-4 h-4 shrink-0" />
                <span>Ana Sayfaya Dön</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        currentQuestion && (
          <div className="bg-[#ffffff] dark:bg-[#1e293b] rounded-3xl p-5 sm:p-6 border border-[#e2e8f0] dark:border-[#334155] shadow-xs space-y-4">
            {/* Retry Mode Indicator Badge */}
            {isWrongRetryMode && (
              <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#fffbeb] dark:bg-[#451a03] border border-[#fde68a] dark:border-[#92400e] text-[#b45309] dark:text-[#fcd34d] text-[11px] sm:text-xs font-bold">
                <span className="inline-flex items-center gap-1.5">
                  <RotateCcw width={12} height={12} fill="none" stroke="currentColor" className="w-3.5 h-3.5 shrink-0" />
                  <span>Yanlış Sorular Tekrarı</span>
                </span>
                <span className="font-mono text-[10px] sm:text-[11px]">
                  {totalQuestions} Soru
                </span>
              </div>
            )}

            {/* Progress, Live Score (Doğru / Yanlış) & Finish Test Header */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-1.5 sm:gap-2">
                {/* Left: Question Progress */}
                <span className="text-[11px] sm:text-sm font-extrabold font-mono text-[#0f172a] dark:text-[#f8fafc] whitespace-nowrap shrink-0">
                  Soru {currentIndex + 1} / {totalQuestions}
                </span>

                {/* Center: Doğru & Yanlış Counters Side-by-Side */}
                <div className="flex items-center justify-center gap-1 sm:gap-1.5 min-w-0">
                  <span className="px-2 sm:px-2.5 py-1 rounded-xl bg-[#ecfdf5] dark:bg-[#022c22] border border-[#a7f3d0] dark:border-[#065f46] text-[10px] sm:text-xs font-extrabold text-[#15803d] dark:text-[#6ee7b7] whitespace-nowrap">
                    Doğru: {correctCount}
                  </span>
                  <span className="px-2 sm:px-2.5 py-1 rounded-xl bg-[#fff1f2] dark:bg-[#4c0519] border border-[#fecdd3] dark:border-[#881337] text-[10px] sm:text-xs font-extrabold text-[#be123c] dark:text-[#fda4af] whitespace-nowrap">
                    Yanlış: {wrongCount}
                  </span>
                </div>

                {/* Right: Finish Test Button */}
                <button
                  type="button"
                  onClick={() => setIsFinished(true)}
                  className="px-2 sm:px-2.5 py-1 rounded-xl bg-[#f8fafc] dark:bg-[#0f172a] border border-[#cbd5e1] dark:border-[#475569] text-[10px] sm:text-xs font-bold text-[#334155] dark:text-[#e2e8f0] hover:bg-[#fee2e2] hover:border-[#fca5a5] hover:text-[#b91c1c] dark:hover:bg-[#4c0519] dark:hover:border-[#881337] dark:hover:text-[#fda4af] inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Flag width={11} height={11} fill="none" stroke="currentColor" className="w-3 h-3 shrink-0" />
                  <span>Testi Bitir</span>
                </button>
              </div>

              {/* Thin Progress Bar */}
              <div className="w-full h-1.5 rounded-full bg-[#f1f5f9] dark:bg-[#0f172a] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#16a34a] dark:bg-[#34d399] transition-all duration-300"
                  style={{
                    width: `${Math.round(((currentIndex + (selectedOption ? 1 : 0)) / totalQuestions) * 100)}%`,
                  }}
                />
              </div>
            </div>

            {/* Question Prompt */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[#f8fafc] dark:bg-[#0f172a] border border-[#e2e8f0] dark:border-[#334155] space-y-2">
              {(() => {
                const badge = getCategoryBadge(currentQuestion.category);
                return (
                  <span
                    className={`inline-block text-[10px] font-extrabold px-2 py-0.5 rounded-lg ${badge.cls}`}
                  >
                    {badge.label}
                  </span>
                );
              })()}
              <p className="text-base sm:text-lg font-bold font-['Outfit'] text-[#0f172a] dark:text-[#f8fafc] leading-relaxed">
                {renderQuestionText(currentQuestion.question)}
              </p>
            </div>

            {/* 4 Multiple Choice Options */}
            <div className="space-y-2.5">
              {currentQuestion.options.map((opt) => {
                const isAnswered = selectedOption !== null;
                const isSelected = selectedOption === opt.key;
                const isCorrect = opt.key === currentQuestion.correct;

                let cardStyle =
                  'bg-[#ffffff] dark:bg-[#1e293b] border-[#e2e8f0] dark:border-[#334155] text-[#0f172a] dark:text-[#f8fafc] hover:border-[#10b981] hover:bg-[#f8fafc] dark:hover:bg-[#0f172a]/70';
                let keyBadgeStyle =
                  'bg-[#f1f5f9] dark:bg-[#0f172a] text-[#475569] dark:text-[#94a3b8] border-[#e2e8f0] dark:border-[#334155]';

                if (isAnswered) {
                  if (isCorrect) {
                    cardStyle =
                      'bg-[#ecfdf5] dark:bg-[#022c22] border-[#16a34a] dark:border-[#34d399] text-[#065f46] dark:text-[#6ee7b7]';
                    keyBadgeStyle =
                      'bg-[#16a34a] text-[#ffffff] border-[#16a34a]';
                  } else if (isSelected && !isCorrect) {
                    cardStyle =
                      'bg-[#fff1f2] dark:bg-[#4c0519] border-[#e11d48] dark:border-[#fb7185] text-[#9f1239] dark:text-[#fda4af]';
                    keyBadgeStyle =
                      'bg-[#e11d48] text-[#ffffff] border-[#e11d48]';
                  } else {
                    cardStyle =
                      'bg-[#f8fafc] dark:bg-[#0f172a]/50 border-[#e2e8f0] dark:border-[#334155] text-[#64748b] dark:text-[#64748b] opacity-65';
                  }
                }

                return (
                  <button
                    key={opt.key}
                    type="button"
                    disabled={isAnswered}
                    onClick={() => handleSelectOption(opt.key)}
                    className={`w-full p-3.5 sm:p-4 rounded-2xl border-2 text-left flex items-center justify-between gap-3 transition-all ${
                      isAnswered ? 'cursor-default' : 'cursor-pointer active:scale-[0.99]'
                    } ${cardStyle}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-xl border text-xs font-extrabold font-mono flex items-center justify-center shrink-0 transition-colors ${keyBadgeStyle}`}
                      >
                        {opt.key}
                      </span>
                      <span className="text-sm sm:text-base font-semibold leading-snug break-words">
                        {opt.text}
                      </span>
                    </div>

                    {isAnswered && isCorrect && (
                      <CheckCircle2
                        width={20}
                        height={20}
                        fill="none"
                        stroke="#16a34a"
                        className="w-5 h-5 shrink-0 dark:stroke-[#34d399]"
                      />
                    )}
                    {isAnswered && isSelected && !isCorrect && (
                      <XCircle
                        width={20}
                        height={20}
                        fill="none"
                        stroke="#e11d48"
                        className="w-5 h-5 shrink-0 dark:stroke-[#fb7185]"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Grammar Explanation Box (shown after answering) */}
            {selectedOption !== null && (
              <div className="p-4 rounded-2xl bg-[#eff6ff] dark:bg-[#172554]/60 border border-[#bfdbfe] dark:border-[#1e40af] space-y-1.5 animate-in fade-in duration-150">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#1d4ed8] dark:text-[#93c5fd]">
                  <Lightbulb
                    width={15}
                    height={15}
                    fill="none"
                    stroke="currentColor"
                    className="w-3.5 h-3.5 shrink-0"
                  />
                  <span>Gramer Açıklaması</span>
                </div>
                <p className="text-xs sm:text-sm text-[#1e293b] dark:text-[#e2e8f0] leading-relaxed">
                  {currentQuestion.explanation}
                </p>
              </div>
            )}

            {/* Next Question / View Results Action Button */}
            {selectedOption !== null && (
              <button
                type="button"
                onClick={handleNext}
                style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
                className="legacy-btn-green w-full py-3.5 px-5 rounded-2xl bg-[#16a34a] hover:bg-[#15803d] text-[#ffffff] text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
              >
                <span>
                  {currentIndex + 1 >= totalQuestions ? 'Sonucu Gör' : 'Sonraki Soru'}
                </span>
                <ArrowRight width={16} height={16} fill="none" stroke="#ffffff" className="w-4 h-4" />
              </button>
            )}
          </div>
        )
      )}
    </div>
  );
};
