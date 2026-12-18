import React, { useState, useEffect, useRef } from 'react';
import {
  NotebookText,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  Tag,
  ListChecks,
  MessageSquareQuote,
  Volume2,
  Clock,
  Sparkles,
  Layers,
  ClipboardCheck,
} from 'lucide-react';
import { speakText } from '../utils/textToSpeech';
import { registerBackOverlayHandler, notifyOverlayOpened } from '../utils/backButtonGuard';
import { GrammarMiniTest, GRAMMAR_MINI_TEST_TOTAL } from './GrammarMiniTest';

type GrammarCategory = 'tenses' | 'modals' | 'misc' | 'quiz';

interface MiscItem {
  id: string;
  title: string;
  tag: string;
  description: string;
  examples: Array<{
    en: string;
    tr: string;
  }>;
}

interface MiscCategoryGroup {
  id: string;
  trTitle: string;
  enTitle: string;
  guideLineClass: string;
  tagBadgeClass: string;
  items: MiscItem[];
}

interface GrammarExample {
  form: '+' | '-' | '?';
  en: string;
  tr: string;
}

interface GrammarTopic {
  id: string;
  category: GrammarCategory;
  enTitle: string;
  trTitle: string;
  level: 'A1' | 'A2' | 'A1-A2' | 'A2-B1' | 'B1' | 'B1-B2' | 'B2';
  usage: string;
  clues: string[];
  rules: {
    positive: string;
    negative: string;
    question: string;
  };
  examples: GrammarExample[];
}

const GRAMMAR_TOPICS: GrammarTopic[] = [
  // ===================== ZAMANLAR (TENSES) — 12 PAKET =====================
  {
    id: 'simple-present',
    category: 'tenses',
    enTitle: 'Simple Present Tense',
    trTitle: 'Geniş Zaman',
    level: 'A1',
    usage:
      'Günlük rutinler, alışkanlıklar, düzenli tekrarlanan eylemler ve değişmeyen genel doğrular için kullanılır.',
    clues: ['every day', 'always', 'usually', 'often', 'sometimes', 'never'],
    rules: {
      positive: 'Özne + V1 / V-s',
      negative: "Özne + don't / doesn't + V1",
      question: 'Do / Does + Özne + V1?',
    },
    examples: [
      {
        form: '+',
        en: 'She drinks coffee every morning.',
        tr: 'Her sabah kahve içer.',
      },
      {
        form: '-',
        en: "They don't watch TV on weekdays.",
        tr: 'Hafta içi televizyon izlemezler.',
      },
      {
        form: '?',
        en: 'Does he study English every day?',
        tr: 'Her gün İngilizce çalışır mı?',
      },
    ],
  },
  {
    id: 'present-continuous',
    category: 'tenses',
    enTitle: 'Present Continuous Tense',
    trTitle: 'Şimdiki Zaman',
    level: 'A1',
    usage:
      'Tam konuşma anında gerçekleşen, şu an devam etmekte olan eylemleri ve geçici süreçleri anlatmak için kullanılır.',
    clues: ['now', 'right now', 'at the moment', 'Look!', 'Listen!'],
    rules: {
      positive: 'Özne + am / is / are + V-ing',
      negative: "Özne + am not / isn't / aren't + V-ing",
      question: 'Am / Is / Are + Özne + V-ing?',
    },
    examples: [
      {
        form: '+',
        en: 'I am studying for my exam right now.',
        tr: 'Şu anda sınavım için çalışıyorum.',
      },
      {
        form: '-',
        en: "She isn't sleeping at the moment.",
        tr: 'Şu an uyumuyor.',
      },
      {
        form: '?',
        en: 'Are you listening to me?',
        tr: 'Beni dinliyor musun?',
      },
    ],
  },
  {
    id: 'simple-past',
    category: 'tenses',
    enTitle: 'Simple Past Tense',
    trTitle: 'Belirli Geçmiş Zaman',
    level: 'A1',
    usage:
      'Geçmişte belirli bir zamanda başlayıp tamamlanarak bitmiş olayları ve eylemleri anlatmak için kullanılır.',
    clues: ['yesterday', 'last week / year', '... ago', 'in 2020'],
    rules: {
      positive: 'Özne + V2 (düzenli -ed / düzensiz)',
      negative: "Özne + didn't + V1",
      question: 'Did + Özne + V1?',
    },
    examples: [
      {
        form: '+',
        en: 'We visited the museum yesterday.',
        tr: 'Dün müzeyi ziyaret ettik.',
      },
      {
        form: '-',
        en: "He didn't go to school last week.",
        tr: 'Geçen hafta okula gitmedi.',
      },
      {
        form: '?',
        en: 'Did you finish your homework?',
        tr: 'Ödevini bitirdin mi?',
      },
    ],
  },
  {
    id: 'past-continuous',
    category: 'tenses',
    enTitle: 'Past Continuous Tense',
    trTitle: 'Şimdiki Zamanın Hikayesi',
    level: 'A2',
    usage:
      'Geçmişte belirli bir anda devam etmekte olan veya başka bir olay yaşandığı sırada sürmekte olan eylemleri anlatır.',
    clues: ['at 8 pm yesterday', 'when', 'while'],
    rules: {
      positive: 'Özne + was / were + V-ing',
      negative: "Özne + wasn't / weren't + V-ing",
      question: 'Was / Were + Özne + V-ing?',
    },
    examples: [
      {
        form: '+',
        en: 'I was reading a book at 8 pm yesterday.',
        tr: "Dün akşam saat 8'de kitap okuyordum.",
      },
      {
        form: '-',
        en: "They weren't playing football when it started to rain.",
        tr: 'Yağmur başladığında futbol oynamıyorlardı.',
      },
      {
        form: '?',
        en: 'Were you studying while I was cooking?',
        tr: 'Ben yemek yaparken sen ders çalışıyor muydun?',
      },
    ],
  },
  {
    id: 'future-tense',
    category: 'tenses',
    enTitle: 'Future Tense: will & be going to',
    trTitle: 'Gelecek Zaman',
    level: 'A1-A2',
    usage:
      'Konuşma anında verilen anlık kararlar ve kişisel tahminler için "will", önceden planlanmış kesin niyetler için "be going to" kullanılır.',
    clues: ['tomorrow', 'next week', 'soon', 'I think'],
    rules: {
      positive: 'Özne + will / am-is-are going to + V1',
      negative: "Özne + won't / isn't-aren't going to + V1",
      question: 'Will + Özne + V1? / Is-Are + Özne + going to + V1?',
    },
    examples: [
      {
        form: '+',
        en: 'I think it will rain tomorrow. / She is going to travel next week.',
        tr: 'Sanırım yarın yağmur yağacak. / Gelecek hafta seyahat edecek.',
      },
      {
        form: '-',
        en: "He won't forget this lesson. / We aren't going to stay home.",
        tr: 'Bu dersi unutmayacak. / Evde kalmayacağız.',
      },
      {
        form: '?',
        en: 'Will you help me? / Are you going to join the class?',
        tr: 'Bana yardım edecek misin? / Derse katılacak mısın?',
      },
    ],
  },
  {
    id: 'present-perfect',
    category: 'tenses',
    enTitle: 'Present Perfect Tense',
    trTitle: 'Belirsiz Geçmiş Zaman',
    level: 'A2',
    usage:
      'Zamanı belirtilmeyen geçmiş hayat deneyimleri ve geçmişte başlayıp etkisi günümüzde hâlâ devam eden durumlar için kullanılır.',
    clues: ['ever', 'never', 'just', 'already', 'yet', 'since', 'for'],
    rules: {
      positive: 'Özne + have / has + V3',
      negative: "Özne + haven't / hasn't + V3",
      question: 'Have / Has + Özne + V3?',
    },
    examples: [
      {
        form: '+',
        en: 'I have already finished my project.',
        tr: 'Projemi çoktan bitirdim.',
      },
      {
        form: '-',
        en: "She hasn't seen that movie yet.",
        tr: 'O filmi henüz izlemedi.',
      },
      {
        form: '?',
        en: 'Have you ever visited London?',
        tr: "Hiç Londra'yı ziyaret ettin mi?",
      },
    ],
  },
  {
    id: 'present-perfect-continuous',
    category: 'tenses',
    enTitle: 'Present Perfect Continuous Tense',
    trTitle: 'Yakın Geçmişte Süreklilik',
    level: 'B1',
    usage:
      'Geçmişte başlayıp hala devam eden veya az önce bitmiş olup etkisi/izi şu an görülen uzun süreli eylemleri vurgular.',
    clues: ['for (süredir)', 'since (-den beri)', 'all day', 'all morning', 'how long', 'lately', 'recently'],
    rules: {
      positive: 'Özne + have/has + been + V-ing',
      negative: "Özne + haven't/hasn't + been + V-ing",
      question: 'Have/Has + Özne + been + V-ing?',
    },
    examples: [
      {
        form: '+',
        en: 'I have been studying English for two hours.',
        tr: 'İki saattir İngilizce çalışıyorum.',
      },
      {
        form: '-',
        en: "She hasn't been feeling well lately.",
        tr: 'Son zamanlarda kendini iyi hissetmiyor.',
      },
      {
        form: '?',
        en: 'How long have you been waiting here?',
        tr: 'Ne zamandır burada bekliyorsun?',
      },
    ],
  },
  {
    id: 'present-perfect-vs-continuous',
    category: 'tenses',
    enTitle: 'Present Perfect vs. Present Perfect Continuous',
    trTitle: 'Aradaki Fark',
    level: 'B1',
    usage:
      'Present Perfect tamamlanmış sonuca ve "kaç kez / ne kadar" sorusuna odaklanırken; Present Perfect Continuous eylemin devam eden süresine ve "ne zamandır" sorusuna odaklanır. (Durum fiilleri know, like, have vb. -ing almaz.)',
    clues: [
      'Sonuç/Adet = Present Perfect (three times, already, yet)',
      'Süre/Devamlılık = Present Perfect Continuous (all day, for hours, how long)',
    ],
    rules: {
      positive: 'Sonuç: Özne + have/has + V3  |  Süre: Özne + have/has + been + V-ing',
      negative: "Sonuç: Özne + haven't/hasn't + V3  |  Süre: Özne + haven't/hasn't + been + V-ing",
      question: 'Sonuç: How many / Have-Has + Özne + V3?  |  Süre: How long / Have-Has + Özne + been + V-ing?',
    },
    examples: [
      {
        form: '+',
        en: 'I have painted the room. / I have been painting the room.',
        tr: 'Odayı boyadım (bitti, sonuç hazır). / Odayı boyuyorum (üstüm başım boya, süreç sürüyor).',
      },
      {
        form: '-',
        en: "He hasn't read the book yet. / He hasn't been reading much recently.",
        tr: 'Kitabı henüz bitirmedi. / Son zamanlarda pek okumuyor.',
      },
      {
        form: '?',
        en: 'How many emails have you sent? / How long have you been writing emails?',
        tr: 'Kaç e-posta gönderdin? / Ne zamandır e-posta yazıyorsun?',
      },
    ],
  },
  {
    id: 'past-perfect',
    category: 'tenses',
    enTitle: 'Past Perfect Tense',
    trTitle: "Miş'li Geçmiş Zaman",
    level: 'B1',
    usage:
      'Geçmişte yaşanan iki olaydan daha önce gerçekleşmiş olan ilk olayı anlatmak için kullanılır ("geçmişin geçmişi").',
    clues: ['before', 'after', 'by the time', 'when', 'already', 'just', 'until'],
    rules: {
      positive: 'Özne + had + V3',
      negative: "Özne + hadn't + V3",
      question: 'Had + Özne + V3?',
    },
    examples: [
      {
        form: '+',
        en: 'When I arrived at the station, the train had already left.',
        tr: 'İstasyona vardığımda tren çoktan gitmişti.',
      },
      {
        form: '-',
        en: "She hadn't seen snow before she moved to Düzce.",
        tr: "Düzce'ye taşınmadan önce hiç kar görmemişti.",
      },
      {
        form: '?',
        en: 'Had you finished your homework before dinner?',
        tr: 'Akşam yemeğinden önce ödevini bitirmiş miydin?',
      },
    ],
  },
  {
    id: 'past-perfect-continuous',
    category: 'tenses',
    enTitle: 'Past Perfect Continuous Tense',
    trTitle: 'Geçmişte Süreklilik Hikayesi',
    level: 'B1-B2',
    usage:
      'Geçmişteki başka bir olay gerçekleşmeden önce, belirli bir süre boyunca devam etmekte olan eylemleri vurgular.',
    clues: ['for', 'since', 'before', 'when', 'all day (geçmiş zaman bağlamında)'],
    rules: {
      positive: 'Özne + had + been + V-ing',
      negative: "Özne + hadn't + been + V-ing",
      question: 'Had + Özne + been + V-ing?',
    },
    examples: [
      {
        form: '+',
        en: 'They had been walking for hours before they found the camp.',
        tr: 'Kampı bulmadan önce saatlerdir yürüyorlardı.',
      },
      {
        form: '-',
        en: "I hadn't been sleeping well before the exam.",
        tr: 'Sınavdan önce iyi uyuyamıyordum.',
      },
      {
        form: '?',
        en: 'Had it been raining before you left home?',
        tr: 'Evden çıkmadan önce yağmur yağıyor muydu?',
      },
    ],
  },
  {
    id: 'future-continuous',
    category: 'tenses',
    enTitle: 'Future Continuous Tense',
    trTitle: 'Gelecekte Süreklilik',
    level: 'B1',
    usage:
      'Gelecekte belirli bir anda devam etmekte olacak eylemleri anlatmak için kullanılır.',
    clues: ['this time tomorrow', 'at 9 pm tonight', 'next week at this time'],
    rules: {
      positive: 'Özne + will + be + V-ing',
      negative: "Özne + won't + be + V-ing",
      question: 'Will + Özne + be + V-ing?',
    },
    examples: [
      {
        form: '+',
        en: 'This time tomorrow, we will be flying to Istanbul.',
        tr: "Yarın bu saatlerde İstanbul'a uçuyor olacağız.",
      },
      {
        form: '-',
        en: "I won't be working at 8 pm tonight.",
        tr: "Bu akşam saat 8'de çalışıyor olmayacağım.",
      },
      {
        form: '?',
        en: 'Will you be using the car tomorrow morning?',
        tr: 'Yarın sabah arabayı kullanıyor olacak mısın?',
      },
    ],
  },
  {
    id: 'future-perfect',
    category: 'tenses',
    enTitle: 'Future Perfect Tense',
    trTitle: 'Gelecekte Tamamlanmış Zaman',
    level: 'B2',
    usage:
      'Gelecekteki belirli bir zamandan önce tamamlanmış ve bitmiş olacak eylemleri ifade eder.',
    clues: ['by (e kadar)', 'by tomorrow', 'by next year', 'by the time', 'in two years'],
    rules: {
      positive: 'Özne + will + have + V3',
      negative: "Özne + won't + have + V3",
      question: 'Will + Özne + have + V3?',
    },
    examples: [
      {
        form: '+',
        en: 'By next June, I will have graduated from university.',
        tr: 'Gelecek hazirana kadar üniversiteden mezun olmuş olacağım.',
      },
      {
        form: '-',
        en: "They won't have finished the project by Friday.",
        tr: 'Cumaya kadar projeyi bitirmiş olmayacaklar.',
      },
      {
        form: '?',
        en: "Will you have arrived home by 10 o'clock?",
        tr: "Saat 10'a kadar eve varmış olacak mısın?",
      },
    ],
  },

  // ===================== MODALS (KİPLER) — 10 PAKET =====================
  {
    id: 'modal-can',
    category: 'modals',
    enTitle: "Can / Can't",
    trTitle: 'Yetenek ve İzin',
    level: 'A1',
    usage:
      'Bir eylemi yapabilme becerisini (yetenek) ifade etmek ve günlük konuşmada izin istemek ya da izin vermek için kullanılır.',
    clues: ['ability (yetenek)', 'permission (izin)'],
    rules: {
      positive: 'Özne + can + V1',
      negative: "Özne + can't + V1",
      question: 'Can + Özne + V1?',
    },
    examples: [
      {
        form: '+',
        en: 'She can speak three languages fluently.',
        tr: 'Üç dili akıcı bir şekilde konuşabilir.',
      },
      {
        form: '-',
        en: "I can't swim very well.",
        tr: 'Çok iyi yüzemem.',
      },
      {
        form: '?',
        en: 'Can I open the window?',
        tr: 'Pencereyi açabilir miyim?',
      },
    ],
  },
  {
    id: 'modal-must',
    category: 'modals',
    enTitle: "Must / Mustn't",
    trTitle: 'Güçlü Zorunluluk ve Yasak',
    level: 'A1-A2',
    usage:
      'Kişisel veya güçlü gereklilikleri anlatmak için "must", kesin yasakları ve yapılmaması gereken kuralları belirtmek için "mustn\'t" kullanılır.',
    clues: ['strong obligation (güçlü zorunluluk)', 'prohibition (yasak)'],
    rules: {
      positive: 'Özne + must + V1',
      negative: "Özne + mustn't + V1",
      question: 'Must + Özne + V1?',
    },
    examples: [
      {
        form: '+',
        en: 'You must study harder for the final exam.',
        tr: 'Final sınavı için daha çok çalışmalısın.',
      },
      {
        form: '-',
        en: "Students mustn't use phones during the exam.",
        tr: 'Öğrenciler sınav sırasında telefon kullanmamalıdır (yasak).',
      },
      {
        form: '?',
        en: 'Must we wear a uniform here?',
        tr: 'Burada üniforma giymek zorunda mıyız?',
      },
    ],
  },
  {
    id: 'modal-have-to',
    category: 'modals',
    enTitle: "Have to / Don't have to",
    trTitle: 'Dış Zorunluluk ve Zorunluluk Yok',
    level: 'A2',
    usage:
      'Kurallardan ve dış şartlardan kaynaklanan zorunluluklar için "have to", bir şeyi yapmaya gerek olmadığını anlatmak için "don\'t/doesn\'t have to" kullanılır.',
    clues: ['rules (kurallar)', "no obligation (zorunluluk yok - mustn't ile karıştırma)"],
    rules: {
      positive: 'Özne + have / has to + V1',
      negative: "Özne + don't / doesn't have to + V1",
      question: 'Do / Does + Özne + have to + V1?',
    },
    examples: [
      {
        form: '+',
        en: 'I have to wake up at 7 am for class.',
        tr: "Ders için sabah 7'de uyanmak zorundayım.",
      },
      {
        form: '-',
        en: "You don't have to pay; the event is free.",
        tr: 'Ödeme yapmana gerek yok; etkinlik ücretsiz.',
      },
      {
        form: '?',
        en: 'Does she have to submit the report today?',
        tr: 'Raporu bugün teslim etmek zorunda mı?',
      },
    ],
  },
  {
    id: 'modal-should',
    category: 'modals',
    enTitle: "Should / Shouldn't",
    trTitle: 'Tavsiye ve Öneri',
    level: 'A1-A2',
    usage:
      'Doğru veya faydalı olanı önermek, birine yapması ya da yapmaması gerekenler hakkında tavsiye vermek için kullanılır.',
    clues: ['advice (tavsiye)', 'recommendation (öneri)'],
    rules: {
      positive: 'Özne + should + V1',
      negative: "Özne + shouldn't + V1",
      question: 'Should + Özne + V1?',
    },
    examples: [
      {
        form: '+',
        en: 'You should review your notes every evening.',
        tr: 'Her akşam notlarını gözden geçirmelisin.',
      },
      {
        form: '-',
        en: "You shouldn't drink too much coffee at night.",
        tr: 'Gece çok fazla kahve içmemelisin.',
      },
      {
        form: '?',
        en: 'Should I buy this grammar book?',
        tr: 'Bu gramer kitabını almalı mıyım?',
      },
    ],
  },
  {
    id: 'modal-could-would-like',
    category: 'modals',
    enTitle: 'Could / Would like',
    trTitle: 'Kibar İstek ve Geçmiş Yetenek',
    level: 'A2',
    usage:
      'Kibar rica ve isteklerde ("Could you...", "Would you like...") ve geçmişteki genel yetenekleri anlatırken ("could") kullanılır.',
    clues: ['polite request (kibar istek)', 'past ability (geçmiş yetenek)'],
    rules: {
      positive: 'Özne + could / would like to + V1',
      negative: "Özne + couldn't / wouldn't like to + V1",
      question: 'Could + Özne + V1? / Would + Özne + like...?',
    },
    examples: [
      {
        form: '+',
        en: 'I would like to order a tea. / He could run very fast as a child.',
        tr: 'Bir çay sipariş etmek istiyorum. / Çocukken çok hızlı koşabilirdi.',
      },
      {
        form: '-',
        en: "She couldn't ride a bike five years ago.",
        tr: 'Beş yıl önce bisiklet süremezdi.',
      },
      {
        form: '?',
        en: 'Could you repeat that, please? / Would you like some water?',
        tr: 'Bunu tekrar edebilir misiniz lütfen? / Biraz su ister misiniz?',
      },
    ],
  },
  {
    id: 'modal-may-might',
    category: 'modals',
    enTitle: 'May / Might',
    trTitle: 'İhtimal ve Resmi İzin',
    level: 'A2-B1',
    usage:
      'Gelecek veya şu anla ilgili %50 civarı ihtimalleri (may/might) ve kibar/resmi izin istemeyi (May I...?) ifade eder.',
    clues: ['possibility (ihtimal - belki)', 'formal permission (resmi izin - May I?)'],
    rules: {
      positive: 'Özne + may / might + V1',
      negative: 'Özne + may not / might not + V1',
      question: 'May + Özne + V1? (İzin isterken)',
    },
    examples: [
      {
        form: '+',
        en: 'Take an umbrella; it may/might rain later.',
        tr: 'Şemsiye al; daha sonra yağmur yağabilir.',
      },
      {
        form: '-',
        en: 'He might not come to the party tonight.',
        tr: 'Bu akşam partiye gelmeyebilir.',
      },
      {
        form: '?',
        en: 'May I open the window, please?',
        tr: 'Pencereyi açabilir miyim lütfen?',
      },
    ],
  },
  {
    id: 'modal-be-able-to',
    category: 'modals',
    enTitle: 'Be able to',
    trTitle: 'Tüm Zamanlarda Yetenek',
    level: 'A2-B1',
    usage:
      '"Can" yapısının kullanılamadığı gelecek zaman (will be able to) veya geçmiş/perfect zamanlarda yapabilme becerisini anlatır.',
    clues: ['future ability (gelecekteki yetenek)', 'manage to (başarmak)'],
    rules: {
      positive: 'Özne + am/is/are / was/were / will be + able to + V1',
      negative: "Özne + am not/isn't/wasn't/won't be + able to + V1",
      question: 'Am/Is/Are / Will + Özne + able to + V1?',
    },
    examples: [
      {
        form: '+',
        en: 'Soon you will be able to speak English fluently.',
        tr: 'Yakında akıcı İngilizce konuşabileceksin.',
      },
      {
        form: '-',
        en: "I wasn't able to reach you yesterday.",
        tr: 'Dün sana ulaşamadım.',
      },
      {
        form: '?',
        en: 'Will you be able to join the meeting tomorrow?',
        tr: 'Yarın toplantıya katılabilecek misin?',
      },
    ],
  },
  {
    id: 'modal-used-to',
    category: 'modals',
    enTitle: 'Used to',
    trTitle: 'Geçmişteki Alışkanlıklar',
    level: 'A2-B1',
    usage:
      'Geçmişte düzenli olarak yapılan ama artık yapılmayan alışkanlıkları ve geçmiş durumları anlatır ("eskiden yapardım").',
    clues: ['past habits (geçmiş alışkanlıklar)', 'when I was a child', 'in the past'],
    rules: {
      positive: 'Özne + used to + V1',
      negative: "Özne + didn't + use to + V1",
      question: 'Did + Özne + use to + V1?',
    },
    examples: [
      {
        form: '+',
        en: 'I used to play football every weekend when I was young.',
        tr: 'Gençken her hafta sonu futbol oynardım.',
      },
      {
        form: '-',
        en: "She didn't use to drink coffee, but now she loves it.",
        tr: 'Eskiden kahve içmezdi ama şimdi bayılıyor.',
      },
      {
        form: '?',
        en: 'Did you use to live in a village?',
        tr: 'Eskiden köyde mi yaşardın?',
      },
    ],
  },
  {
    id: 'modal-had-better-ought-to',
    category: 'modals',
    enTitle: 'Had better / Ought to',
    trTitle: 'Güçlü Tavsiye ve Uyarı',
    level: 'B1',
    usage:
      '"Should" ile benzer şekilde tavsiye verir; ancak "had better" yapılmadığında kötü bir sonuç doğabileceği uyarısını taşır ("yapsan iyi olur").',
    clues: ['strong advice (güçlü tavsiye)', 'warning (uyarı - or else)'],
    rules: {
      positive: "Özne + had better ('d better) / ought to + V1",
      negative: 'Özne + had better not / ought not to + V1',
      question: 'Should + Özne + V1? (Soru formunda genellikle Should tercih edilir)',
    },
    examples: [
      {
        form: '+',
        en: "You'd better hurry up, or you will miss the bus.",
        tr: 'Acele etsen iyi olur, yoksa otobüsü kaçıracaksın.',
      },
      {
        form: '-',
        en: 'You had better not be late for the exam.',
        tr: 'Sınava geç kalmasan iyi olur.',
      },
      {
        form: '?',
        en: 'We ought to help him with his bags.',
        tr: 'Çantaları için ona yardım etmeliyiz.',
      },
    ],
  },
  {
    id: 'modal-shall',
    category: 'modals',
    enTitle: 'Shall',
    trTitle: 'Teklif ve Öneri',
    level: 'A2',
    usage:
      'Sadece "I" ve "We" özneleriyle soru cümlelerinde nazikçe teklifte bulunmak veya ortak bir öneri sunmak için kullanılır.',
    clues: ['offer (teklif - Shall I...?)', 'suggestion (öneri - Shall we...?)'],
    rules: {
      positive: 'Özne (I/We) + shall + V1 (Resmi/nadir kullanım)',
      negative: "Özne (I/We) + shan't / shall not + V1",
      question: 'Shall + I / we + V1?',
    },
    examples: [
      {
        form: '?',
        en: 'Shall I carry your bag?',
        tr: 'Çantanı taşıyayım mı?',
      },
      {
        form: '?',
        en: 'Shall we take a short break now?',
        tr: 'Şimdi kısa bir ara verelim mi?',
      },
      {
        form: '?',
        en: 'What shall we do this weekend?',
        tr: 'Bu hafta sonu ne yapalım?',
      },
    ],
  },
];

const MISC_CATEGORIES: MiscCategoryGroup[] = [
  {
    id: 'misc-linkers',
    trTitle: 'Bağlaçlar',
    enTitle: 'Linkers & Connectors',
    guideLineClass: 'border-[#10b981] dark:border-[#34d399]',
    tagBadgeClass:
      'bg-[#ecfdf5] dark:bg-[#022c22] text-[#047857] dark:text-[#6ee7b7] border border-[#a7f3d0] dark:border-[#065f46]',
    items: [
      {
        id: 'linker-because',
        title: 'Because / As / Since',
        tag: 'Sebep',
        description:
          'Bir olayın nedenini açıklamak için kullanılır ("çünkü / -dığı için", ardından tam cümle gelir).',
        examples: [
          {
            en: 'I stayed at home because/since it was raining.',
            tr: 'Yağmur yağdığı için evde kaldım.',
          },
        ],
      },
      {
        id: 'linker-so',
        title: 'So / Therefore',
        tag: 'Sonuç',
        description: 'Yapılan eylemin sonucunu bildirir ("bu yüzden / dolayısıyla").',
        examples: [
          {
            en: 'She studied hard, so she passed the exam.',
            tr: 'Çok çalıştı, bu yüzden sınavı geçti.',
          },
        ],
      },
      {
        id: 'linker-although',
        title: 'Although / Even though',
        tag: 'Zıtlık + Cümle',
        description:
          'Beklenmedik bir zıtlık kurar ve ardından mutlaka özne + fiil (tam cümle) alır ("-e rağmen").',
        examples: [
          {
            en: 'Although he was tired, he continued working.',
            tr: 'Yorgun olmasına rağmen çalışmaya devam etti.',
          },
        ],
      },
      {
        id: 'linker-despite',
        title: 'Despite / In spite of',
        tag: 'Zıtlık + İsim',
        description:
          '"Although" ile aynı anlamdadır ("-e rağmen") ancak ardından tam cümle değil, isim veya V-ing gelir.',
        examples: [
          {
            en: 'Despite the heavy rain, we went out.',
            tr: 'Şiddetli yağmura rağmen dışarı çıktık.',
          },
        ],
      },
      {
        id: 'linker-however',
        title: 'However / But',
        tag: 'Karşıtlık',
        description:
          'İki zıt düşünceyi birbirine bağlar ("ama / ancak"; However genellikle yeni cümle başında virgüle ayrılır).',
        examples: [
          {
            en: 'The hotel was expensive; however, the service was great.',
            tr: 'Otel pahalıydı; ancak hizmet harikaydı.',
          },
        ],
      },
      {
        id: 'linker-purpose',
        title: 'In order to / So that',
        tag: 'Amaç',
        description:
          'Bir eylemin yapılma amacını belirtir ("in order to + V1", "so that + cümle").',
        examples: [
          {
            en: 'I wake up early in order to catch the bus.',
            tr: 'Otobüse yetişmek için erken kalkarım.',
          },
        ],
      },
    ],
  },
  {
    id: 'misc-quantifiers',
    trTitle: 'Miktar Belirteçleri',
    enTitle: 'Quantifiers',
    guideLineClass: 'border-[#6366f1] dark:border-[#818cf8]',
    tagBadgeClass:
      'bg-[#eef2ff] dark:bg-[#1e1b4b] text-[#4338ca] dark:text-[#a5b4fc] border border-[#c7d2fe] dark:border-[#3730a3]',
    items: [
      {
        id: 'quant-much-many',
        title: 'Much / Many / A lot of',
        tag: 'Çok',
        description:
          'Olumlu cümlelerde hem sayılabilen hem sayılamayanlarla "a lot of"; soru ve olumsuzda sayılamayanlarla "much", sayılabilen çoğullarla "many" kullanılır.',
        examples: [
          {
            en: "We don't have much time, but we have many questions.",
            tr: 'Çok vaktimiz yok ama çok sorumuz var.',
          },
        ],
      },
      {
        id: 'quant-a-few-little',
        title: 'A few / A little',
        tag: 'Biraz / Birkaç - Olumlu',
        description:
          '"A few" sayılabilen çoğul isimlerle (birkaç tane), "a little" sayılamayan isimlerle (biraz) yeterli/olumlu miktar bildirir.',
        examples: [
          {
            en: 'I have a few close friends and a little money.',
            tr: 'Birkaç yakın arkadaşım ve biraz param var.',
          },
        ],
      },
      {
        id: 'quant-few-little',
        title: 'Few / Little',
        tag: 'Çok Az - Olumsuz',
        description:
          'Başında "a" olmadığında miktarın yetersiz olduğunu vurgular ("neredeyse hiç yok").',
        examples: [
          {
            en: 'Very few students knew the answer.',
            tr: 'Çok az öğrenci cevabı biliyordu.',
          },
        ],
      },
      {
        id: 'quant-some-any-no',
        title: 'Some / Any / No',
        tag: 'Biraz / Hiç',
        description:
          '"Some" olumlu cümlelerde ve ikram/rica sorularında; "any" olumsuz ve genel sorularda; "no" ise olumlu fiille olumsuz anlamda kullanılır.',
        examples: [
          {
            en: "There is some milk, but there isn't any sugar.",
            tr: 'Biraz süt var ama hiç şeker yok.',
          },
        ],
      },
      {
        id: 'quant-too-enough',
        title: 'Too / Enough',
        tag: 'Aşırı / Yeterli',
        description:
          '"Too" sıfattan önce gelir ve "gereğinden fazla" anlamı katar; "enough" sıfattan sonra, isimden önce gelir ("yeterli").',
        examples: [
          {
            en: "This tea is too hot to drink; it isn't cold enough.",
            tr: 'Bu çay içmek için aşırı sıcak; yeterince soğuk değil.',
          },
        ],
      },
      {
        id: 'quant-both-either-neither',
        title: 'Both / Either / Neither',
        tag: 'İkisi de / Hiçbiri',
        description:
          'İki şeyden bahsederken "both" (her ikisi de), "either" (ikisinden biri), "neither" (ikisi de değil - olumlu fiille) kullanılır.',
        examples: [
          {
            en: 'Neither answer is correct; both of them are wrong.',
            tr: 'İki cevap da doğru değil; ikisi de yanlış.',
          },
        ],
      },
    ],
  },
  {
    id: 'misc-prepositions',
    trTitle: 'Edatlar',
    enTitle: 'Prepositions',
    guideLineClass: 'border-[#f59e0b] dark:border-[#fbbf24]',
    tagBadgeClass:
      'bg-[#fffbeb] dark:bg-[#451a03] text-[#b45309] dark:text-[#fcd34d] border border-[#fde68a] dark:border-[#92400e]',
    items: [
      {
        id: 'prep-time',
        title: 'In / On / At',
        tag: 'Zaman (Time)',
        description:
          '"In" aylar, yıllar, mevsimler ve günün bölümleri (in May, in 2026); "On" günler ve tarihler (on Monday); "At" tam saatler ve gece (at 7 pm, at night) için kullanılır.',
        examples: [
          {
            en: "The meeting is on Friday at 10 o'clock in the morning.",
            tr: "Toplantı cuma günü sabah saat 10'da.",
          },
        ],
      },
      {
        id: 'prep-place',
        title: 'In / On / At',
        tag: 'Yer (Place)',
        description:
          '"In" kapalı ve geniş alanlar (in Düzce, in the box); "On" yüzeyler (on the table, on the wall); "At" belirli noktalar (at the bus stop, at school) için kullanılır.',
        examples: [
          {
            en: 'Your keys are on the desk in my room.',
            tr: 'Anahtarların odamdaki masanın üzerinde.',
          },
        ],
      },
      {
        id: 'prep-movement',
        title: 'to, into, from, across, through',
        tag: 'Yön ve Hareket',
        description:
          'Bir yere doğru yönelme (go to), içine girme (walk into), karşıdan karşıya geçme (across) ve içinden geçme (through) bildirir.',
        examples: [
          {
            en: 'He walked into the room and looked through the window.',
            tr: 'Odanın içine yürüdü ve pencereden dışarı baktı.',
          },
        ],
      },
      {
        id: 'prep-adj',
        title: 'Sıfat + Edat Kalıpları',
        tag: 'Sık Kullanılanlar',
        description:
          'good at (-de iyi), interested in (-e ilgili), afraid of (-den korkan), famous for (-ile ünlü), proud of (-ile gurur duyan).',
        examples: [
          {
            en: 'She is very good at learning languages.',
            tr: 'Dil öğrenmekte çok iyidir.',
          },
        ],
      },
      {
        id: 'prep-verb',
        title: 'Fiil + Edat Kalıpları',
        tag: 'Sık Kullanılanlar',
        description:
          'depend on (-e bağlı olmak), listen to (-i dinlemek), wait for (-i beklemek), look after (-e bakmak / ilgilenmek), apologize for (-için özür dilemek).',
        examples: [
          {
            en: 'Our picnic depends on the weather tomorrow.',
            tr: 'Pikniğimiz yarınki havaya bağlı.',
          },
        ],
      },
    ],
  },
];

const getFormMeta = (form: '+' | '-' | '?') => {
  if (form === '+') {
    return {
      label: 'Olumlu',
      badgeStyle:
        'bg-[#ecfdf5] dark:bg-[#022c22] text-[#15803d] dark:text-[#6ee7b7] border-[#a7f3d0] dark:border-[#065f46]',
    };
  }
  if (form === '-') {
    return {
      label: 'Olumsuz',
      badgeStyle:
        'bg-[#fff1f2] dark:bg-[#4c0519] text-[#be123c] dark:text-[#fda4af] border-[#fecdd3] dark:border-[#881337]',
    };
  }
  return {
    label: 'Soru',
    badgeStyle:
      'bg-[#eef2ff] dark:bg-[#1e1b4b] text-[#4338ca] dark:text-[#a5b4fc] border-[#c7d2fe] dark:border-[#3730a3]',
  };
};

interface GrammarViewProps {
  onNavigateToHome?: () => void;
  darkMode?: boolean;
}

export const GrammarView: React.FC<GrammarViewProps> = ({
  onNavigateToHome,
  darkMode,
}) => {
  const [activeCategory, setActiveCategory] = useState<GrammarCategory>('tenses');
  const [openTopicId, setOpenTopicId] = useState<string | null>(null);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);

  const openTopicRef = useRef<string | null>(null);
  openTopicRef.current = openTopicId;
  const topicRefs = useRef<Record<string, HTMLElement | null>>({});

  // Back button Layer-1 support: close an expanded grammar accordion card first before leaving tab
  useEffect(() => {
    return registerBackOverlayHandler('grammar-open-card', 20, () => {
      if (openTopicRef.current) {
        setOpenTopicId(null);
        return true;
      }
      return false;
    });
  }, []);

  useEffect(() => {
    if (openTopicId) {
      notifyOverlayOpened();
    }
  }, [openTopicId]);

  const visibleTopics = GRAMMAR_TOPICS.filter((t) => t.category === activeCategory);

  const handleCategoryChange = (category: GrammarCategory) => {
    setActiveCategory(category);
    setOpenTopicId(null);
  };

  const handleToggleTopic = (topicId: string) => {
    const isOpening = openTopicId !== topicId;
    setOpenTopicId((prev) => (prev === topicId ? null : topicId));

    if (isOpening) {
      window.setTimeout(() => {
        const el = topicRefs.current[topicId];
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 70);
    }
  };

  const handleSpeakExample = (text: string, key: string) => {
    const cleanText = text.replace(/\s*\/\s*/g, '. ');
    setSpeakingKey(key);
    speakText(cleanText, 'en-US', 0.9, () => {
      setSpeakingKey((current) => (current === key ? null : current));
    });
  };

  return (
    <div className="space-y-5 pb-28 animate-in fade-in duration-200">
      {/* Top Header & Category Filter Card */}
      <div className="bg-[#ffffff] dark:bg-[#1e293b] rounded-3xl p-5 sm:p-6 border border-[#e2e8f0] dark:border-[#334155] shadow-xs space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#ecfdf5] dark:bg-[#064e3b] border border-[#a7f3d0] dark:border-[#059669] flex items-center justify-center shrink-0">
            <NotebookText
              width={22}
              height={22}
              fill="none"
              stroke="#16a34a"
              className="w-5 h-5 dark:stroke-[#34d399]"
            />
          </div>
          <div className="min-w-0 space-y-1">
            <h2 className="text-xl sm:text-2xl font-bold font-['Outfit'] text-[#0f172a] dark:text-[#f8fafc] tracking-tight">
              Cep Gramer Rehberi (A1–B2)
            </h2>
            <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94a3b8] leading-relaxed">
              Temel ve orta seviye İngilizce zamanları ve kipleri kısa formüller, sınav ipuçları ve çevirili örneklerle hızlıca tekrar edin.
            </p>
          </div>
        </div>

        {/* 4 Single-Row Balanced Category Tabs */}
        <div className="grid grid-cols-4 gap-1.5 sm:gap-2 pt-1">
          <button
            type="button"
            onClick={() => handleCategoryChange('tenses')}
            style={
              activeCategory === 'tenses'
                ? { backgroundColor: '#16a34a', color: '#ffffff' }
                : undefined
            }
            className={`px-1 sm:px-2.5 py-2 rounded-2xl transition-all cursor-pointer flex flex-col items-center justify-center text-center gap-0.5 min-w-0 ${
              activeCategory === 'tenses'
                ? 'legacy-btn-green bg-[#16a34a] text-[#ffffff] shadow-sm'
                : 'bg-[#f8fafc] dark:bg-[#0f172a] text-[#475569] dark:text-[#94a3b8] border border-[#e2e8f0] dark:border-[#334155] hover:border-[#10b981]'
            }`}
          >
            <Clock
              width={14}
              height={14}
              fill="none"
              stroke={activeCategory === 'tenses' ? '#ffffff' : '#16a34a'}
              className="w-3.5 h-3.5 shrink-0"
            />
            <span className="text-[11px] sm:text-xs font-bold leading-tight truncate max-w-full">
              Tenses
            </span>
            <span className="text-[9px] sm:text-[10px] font-bold opacity-85 leading-tight truncate max-w-full">
              (Zamanlar)
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleCategoryChange('modals')}
            style={
              activeCategory === 'modals'
                ? { backgroundColor: '#16a34a', color: '#ffffff' }
                : undefined
            }
            className={`px-1 sm:px-2.5 py-2 rounded-2xl transition-all cursor-pointer flex flex-col items-center justify-center text-center gap-0.5 min-w-0 ${
              activeCategory === 'modals'
                ? 'legacy-btn-green bg-[#16a34a] text-[#ffffff] shadow-sm'
                : 'bg-[#f8fafc] dark:bg-[#0f172a] text-[#475569] dark:text-[#94a3b8] border border-[#e2e8f0] dark:border-[#334155] hover:border-[#10b981]'
            }`}
          >
            <Sparkles
              width={14}
              height={14}
              fill="none"
              stroke={activeCategory === 'modals' ? '#ffffff' : '#16a34a'}
              className="w-3.5 h-3.5 shrink-0"
            />
            <span className="text-[11px] sm:text-xs font-bold leading-tight truncate max-w-full">
              Modals
            </span>
            <span className="text-[9px] sm:text-[10px] font-bold opacity-85 leading-tight truncate max-w-full">
              (Kipler)
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleCategoryChange('misc')}
            style={
              activeCategory === 'misc'
                ? { backgroundColor: '#16a34a', color: '#ffffff' }
                : undefined
            }
            className={`px-1 sm:px-2.5 py-2 rounded-2xl transition-all cursor-pointer flex flex-col items-center justify-center text-center gap-0.5 min-w-0 ${
              activeCategory === 'misc'
                ? 'legacy-btn-green bg-[#16a34a] text-[#ffffff] shadow-sm'
                : 'bg-[#f8fafc] dark:bg-[#0f172a] text-[#475569] dark:text-[#94a3b8] border border-[#e2e8f0] dark:border-[#334155] hover:border-[#10b981]'
            }`}
          >
            <Layers
              width={14}
              height={14}
              fill="none"
              stroke={activeCategory === 'misc' ? '#ffffff' : '#16a34a'}
              className="w-3.5 h-3.5 shrink-0"
            />
            <span className="text-[9.5px] sm:text-xs font-bold leading-tight tracking-tight truncate max-w-full">
              Miscellaneous
            </span>
            <span className="text-[9px] sm:text-[10px] font-bold opacity-85 leading-tight truncate max-w-full">
              (Diğer)
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleCategoryChange('quiz')}
            style={
              activeCategory === 'quiz'
                ? { backgroundColor: '#16a34a', color: '#ffffff' }
                : undefined
            }
            className={`px-1 sm:px-2.5 py-2 rounded-2xl transition-all cursor-pointer flex flex-col items-center justify-center text-center gap-0.5 min-w-0 ${
              activeCategory === 'quiz'
                ? 'legacy-btn-green bg-[#16a34a] text-[#ffffff] shadow-sm'
                : 'bg-[#f8fafc] dark:bg-[#0f172a] text-[#475569] dark:text-[#94a3b8] border border-[#e2e8f0] dark:border-[#334155] hover:border-[#10b981]'
            }`}
          >
            <ClipboardCheck
              width={14}
              height={14}
              fill="none"
              stroke={activeCategory === 'quiz' ? '#ffffff' : '#16a34a'}
              className="w-3.5 h-3.5 shrink-0"
            />
            <span className="text-[11px] sm:text-xs font-bold leading-tight truncate max-w-full">
              Mini Test
            </span>
            <span className="text-[9px] sm:text-[10px] font-bold opacity-85 leading-tight truncate max-w-full">
              ({GRAMMAR_MINI_TEST_TOTAL} Soru)
            </span>
          </button>
        </div>
      </div>

      {/* Accordion Topic Cards, Miscellaneous Nested Accordion, or Mini Test */}
      {activeCategory === 'quiz' ? (
        <GrammarMiniTest onNavigateToHome={onNavigateToHome} darkMode={darkMode} />
      ) : activeCategory === 'misc' ? (
        <div className="space-y-3">
          {MISC_CATEGORIES.map((group, groupIndex) => {
            const isOpen = openTopicId === group.id;

            return (
              <div
                key={group.id}
                ref={(el) => {
                  topicRefs.current[group.id] = el;
                }}
                style={{ scrollMarginTop: '76px' }}
                className="space-y-2.5 scroll-mt-20"
              >
                {/* Parent Category Row */}
                <article
                  className={`bg-[#ffffff] dark:bg-[#1e293b] rounded-3xl border transition-all overflow-hidden ${
                    isOpen
                      ? 'border-[#10b981] dark:border-[#34d399] shadow-md'
                      : 'border-[#e2e8f0] dark:border-[#334155] shadow-2xs hover:border-[#a7f3d0] dark:hover:border-[#475569]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleToggleTopic(group.id)}
                    aria-expanded={isOpen}
                    className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors hover:bg-[#f8fafc] dark:hover:bg-[#0f172a]/50"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-xl text-xs font-extrabold font-mono flex items-center justify-center shrink-0 mt-0.5 ${
                          isOpen
                            ? 'bg-[#16a34a] text-[#ffffff]'
                            : 'bg-[#ecfdf5] dark:bg-[#064e3b] text-[#047857] dark:text-[#6ee7b7] border border-[#a7f3d0] dark:border-[#059669]'
                        }`}
                      >
                        {groupIndex + 1}
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="inline-block px-2.5 py-0.5 rounded-xl bg-[#0ea5e9] dark:bg-[#0284c7] border border-[#38bdf8] text-sm sm:text-base font-bold font-['Outfit'] text-[#ffffff] leading-snug shadow-2xs">
                            {group.enTitle}
                          </h3>
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-lg tracking-wide shrink-0 bg-[#ecfdf5] dark:bg-[#022c22] text-[#047857] dark:text-[#6ee7b7] border border-[#a7f3d0] dark:border-[#065f46]">
                            {group.items.length} başlık
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm font-medium text-[#475569] dark:text-[#94a3b8]">
                          {group.trTitle}
                        </p>
                      </div>
                    </div>

                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                        isOpen
                          ? 'bg-[#ecfdf5] dark:bg-[#064e3b] text-[#16a34a] dark:text-[#34d399]'
                          : 'bg-[#f8fafc] dark:bg-[#0f172a] text-[#64748b] dark:text-[#94a3b8]'
                      }`}
                    >
                      {isOpen ? (
                        <ChevronUp width={18} height={18} fill="none" stroke="currentColor" className="w-4.5 h-4.5" />
                      ) : (
                        <ChevronDown width={18} height={18} fill="none" stroke="currentColor" className="w-4.5 h-4.5" />
                      )}
                    </div>
                  </button>
                </article>

                {/* Indented Child Cards with Left Vertical Colored Guide Line */}
                {isOpen && (
                  <div
                    className={`ml-4 pl-3.5 sm:pl-4 border-l-2 ${group.guideLineClass} space-y-2.5 animate-in fade-in duration-150`}
                  >
                    {group.items.map((item) => (
                      <div
                        key={item.id}
                        className="p-3.5 sm:p-4 rounded-2xl bg-[#ffffff] dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] shadow-2xs space-y-2"
                      >
                        {/* Bold Title + Small Turkish Role Tag */}
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="inline-block px-2.5 py-0.5 rounded-xl bg-[#0ea5e9] dark:bg-[#0284c7] border border-[#38bdf8] text-xs sm:text-sm font-bold font-['Outfit'] text-[#ffffff] leading-snug shadow-2xs">
                            {item.title}
                          </h4>
                          <span
                            className={`text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-lg shrink-0 ${group.tagBadgeClass}`}
                          >
                            {item.tag}
                          </span>
                        </div>

                        {/* Concise 1-Sentence Turkish Explanation */}
                        <p className="text-xs sm:text-sm text-[#334155] dark:text-[#cbd5e1] leading-relaxed">
                          {item.description}
                        </p>

                        {/* Example Sentences with Parenthetical Turkish Translation + TTS */}
                        <div className="space-y-1.5 pt-0.5">
                          {item.examples.map((ex, exIdx) => {
                            const exKey = `${item.id}-ex-${exIdx}`;
                            const isSpeaking = speakingKey === exKey;

                            return (
                              <div
                                key={exKey}
                                className="p-2.5 sm:p-3 rounded-xl bg-[#f8fafc] dark:bg-[#0f172a] border border-[#e2e8f0] dark:border-[#334155] flex items-start justify-between gap-2"
                              >
                                <div className="min-w-0 space-y-0.5">
                                  <p className="text-xs sm:text-sm font-semibold text-[#0f172a] dark:text-[#f8fafc] leading-snug break-words">
                                    {ex.en}
                                  </p>
                                  <p className="text-[11px] sm:text-xs text-[#475569] dark:text-[#94a3b8] leading-snug break-words">
                                    ({ex.tr})
                                  </p>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => handleSpeakExample(ex.en, exKey)}
                                  aria-label={`Örnek cümleyi dinle: ${ex.en}`}
                                  title="İngilizce telaffuzu dinle"
                                  className={`p-1.5 rounded-xl shrink-0 transition-colors cursor-pointer ${
                                    isSpeaking
                                      ? 'bg-[#ecfdf5] dark:bg-[#064e3b] text-[#16a34a] dark:text-[#34d399] animate-pulse'
                                      : 'text-[#64748b] dark:text-[#94a3b8] hover:text-[#16a34a] hover:bg-[#ecfdf5] dark:hover:bg-[#334155]'
                                  }`}
                                >
                                  <Volume2
                                    width={15}
                                    height={15}
                                    fill="none"
                                    stroke={isSpeaking ? '#16a34a' : 'currentColor'}
                                    className="w-3.5 h-3.5"
                                  />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
      <div className="space-y-3">
        {visibleTopics.map((topic, index) => {
          const isOpen = openTopicId === topic.id;

          return (
            <article
              key={topic.id}
              ref={(el) => {
                topicRefs.current[topic.id] = el;
              }}
              style={{ scrollMarginTop: '76px' }}
              className={`scroll-mt-20 bg-[#ffffff] dark:bg-[#1e293b] rounded-3xl border transition-all overflow-hidden ${
                isOpen
                  ? 'border-[#10b981] dark:border-[#34d399] shadow-md'
                  : 'border-[#e2e8f0] dark:border-[#334155] shadow-2xs hover:border-[#a7f3d0] dark:hover:border-[#475569]'
              }`}
            >
              {/* Accordion Header Button */}
              <button
                type="button"
                onClick={() => handleToggleTopic(topic.id)}
                aria-expanded={isOpen}
                className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors hover:bg-[#f8fafc] dark:hover:bg-[#0f172a]/50"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-xl text-xs font-extrabold font-mono flex items-center justify-center shrink-0 mt-0.5 ${
                      isOpen
                        ? 'bg-[#16a34a] text-[#ffffff]'
                        : 'bg-[#ecfdf5] dark:bg-[#064e3b] text-[#047857] dark:text-[#6ee7b7] border border-[#a7f3d0] dark:border-[#059669]'
                    }`}
                  >
                    {index + 1}
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="inline-block px-2.5 py-0.5 rounded-xl bg-[#0ea5e9] dark:bg-[#0284c7] border border-[#38bdf8] text-sm sm:text-base font-bold font-['Outfit'] text-[#ffffff] leading-snug shadow-2xs">
                        {topic.enTitle}
                      </h3>
                    </div>
                    <p className="text-xs sm:text-sm font-medium text-[#475569] dark:text-[#94a3b8]">
                      {topic.trTitle}
                    </p>
                  </div>
                </div>

                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    isOpen
                      ? 'bg-[#ecfdf5] dark:bg-[#064e3b] text-[#16a34a] dark:text-[#34d399]'
                      : 'bg-[#f8fafc] dark:bg-[#0f172a] text-[#64748b] dark:text-[#94a3b8]'
                  }`}
                >
                  {isOpen ? (
                    <ChevronUp width={18} height={18} fill="none" stroke="currentColor" className="w-4.5 h-4.5" />
                  ) : (
                    <ChevronDown width={18} height={18} fill="none" stroke="currentColor" className="w-4.5 h-4.5" />
                  )}
                </div>
              </button>

              {/* Accordion Expanded Content: 4 Fixed Structured Sections */}
              {isOpen && (
                <div className="px-4 sm:px-5 pb-5 pt-1 space-y-3.5 border-t border-[#f1f5f9] dark:border-[#334155] animate-in fade-in duration-150">
                  {/* a) Nerede Kullanılır? */}
                  <div className="p-3.5 sm:p-4 rounded-2xl bg-[#ecfdf5] dark:bg-[#022c22]/70 border border-[#a7f3d0] dark:border-[#065f46] space-y-1.5 mt-3">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#065f46] dark:text-[#6ee7b7]">
                      <Lightbulb width={15} height={15} fill="none" stroke="currentColor" className="w-3.5 h-3.5 shrink-0" />
                      <span>Nerede Kullanılır?</span>
                    </div>
                    <p className="text-xs sm:text-sm text-[#0f172a] dark:text-[#e2e8f0] leading-relaxed">
                      {topic.usage}
                    </p>
                  </div>

                  {/* b) İpucu Kelimeler / Kullanım İpuçları */}
                  <div className="p-3.5 sm:p-4 rounded-2xl bg-[#fffbeb] dark:bg-[#451a03]/60 border border-[#fde68a] dark:border-[#92400e] space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#92400e] dark:text-[#fcd34d]">
                      <Tag width={15} height={15} fill="none" stroke="currentColor" className="w-3.5 h-3.5 shrink-0" />
                      <span>İpucu Kelimeler / Kullanım İpuçları</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {topic.clues.map((clue) => (
                        <span
                          key={clue}
                          className="px-2.5 py-1 rounded-xl bg-[#ffffff] dark:bg-[#1e293b] border border-[#fcd34d] dark:border-[#b45309] text-[11px] sm:text-xs font-semibold text-[#78350f] dark:text-[#fde68a]"
                        >
                          {clue}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* c & d) Cümle Kuralları (+, -, ?) ve Örnek Cümleler — Yan Yana Hizalı İki Kutu */}
                  {(() => {
                    const pairedRows: Array<{
                      form: '+' | '-' | '?';
                      rule: string;
                      example: GrammarExample | undefined;
                    }> = [
                      {
                        form: '+',
                        rule: topic.rules.positive,
                        example: topic.examples[0],
                      },
                      {
                        form: '-',
                        rule: topic.rules.negative,
                        example: topic.examples[1],
                      },
                      {
                        form: '?',
                        rule: topic.rules.question,
                        example: topic.examples[2],
                      },
                    ];

                    return (
                      <div className="grid grid-cols-2 gap-x-2 sm:gap-x-3 items-stretch">
                        {/* Sol Kutu Başlığı: Cümle Kuralları */}
                        <div className="px-2.5 sm:px-3.5 pt-3 pb-2 rounded-t-2xl bg-[#f8fafc] dark:bg-[#0f172a] border-t border-x border-[#e2e8f0] dark:border-[#334155] flex items-center gap-1.5 text-[11px] sm:text-xs font-bold text-[#0f172a] dark:text-[#f8fafc] min-w-0">
                          <ListChecks
                            width={15}
                            height={15}
                            fill="none"
                            stroke="#16a34a"
                            className="w-3.5 h-3.5 shrink-0 dark:stroke-[#34d399]"
                          />
                          <span className="truncate">Cümle Kuralları</span>
                        </div>

                        {/* Sağ Kutu Başlığı: Örnek Cümleler */}
                        <div className="px-2.5 sm:px-3.5 pt-3 pb-2 rounded-t-2xl bg-[#f8fafc] dark:bg-[#0f172a] border-t border-x border-[#e2e8f0] dark:border-[#334155] flex items-center gap-1.5 text-[11px] sm:text-xs font-bold text-[#0f172a] dark:text-[#f8fafc] min-w-0">
                          <MessageSquareQuote
                            width={15}
                            height={15}
                            fill="none"
                            stroke="#4f46e5"
                            className="w-3.5 h-3.5 shrink-0 dark:stroke-[#818cf8]"
                          />
                          <span className="truncate">Örnek Cümleler</span>
                        </div>

                        {/* Eşleştirilmiş Satırlar: Olumlu (+), Olumsuz (-), Soru (?) */}
                        {pairedRows.map((row, idx) => {
                          const isLast = idx === pairedRows.length - 1;
                          const rowBoxClass = isLast
                            ? 'px-2 sm:px-3 pb-2.5 sm:pb-3 rounded-b-2xl bg-[#f8fafc] dark:bg-[#0f172a] border-x border-b border-[#e2e8f0] dark:border-[#334155] flex min-w-0'
                            : 'px-2 sm:px-3 pb-2 bg-[#f8fafc] dark:bg-[#0f172a] border-x border-[#e2e8f0] dark:border-[#334155] flex min-w-0';
                          const exKey = `${topic.id}-${idx}-${row.form}`;
                          const isSpeaking = speakingKey === exKey;
                          const ruleMeta = getFormMeta(row.form);
                          const exampleMeta = row.example ? getFormMeta(row.example.form) : ruleMeta;

                          return (
                            <React.Fragment key={exKey}>
                              {/* Sol Hücre: Kural Satırı */}
                              <div className={rowBoxClass}>
                                <div className="w-full h-full p-2 sm:p-2.5 rounded-xl bg-[#ffffff] dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] flex flex-col gap-1.5 min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className={`w-5 h-5 rounded-md border text-[11px] font-extrabold font-mono flex items-center justify-center shrink-0 ${ruleMeta.badgeStyle}`}
                                    >
                                      {row.form}
                                    </span>
                                    <span className="text-[11px] font-bold text-[#475569] dark:text-[#94a3b8]">
                                      {ruleMeta.label}
                                    </span>
                                  </div>
                                  <p className="text-[11px] sm:text-xs font-mono font-semibold text-[#0f172a] dark:text-[#f8fafc] leading-snug break-words">
                                    {row.rule}
                                  </p>
                                </div>
                              </div>

                              {/* Sağ Hücre: Karşısındaki Örnek Cümle Satırı */}
                              <div className={rowBoxClass}>
                                {row.example && (
                                  <div className="w-full h-full p-2 sm:p-2.5 rounded-xl bg-[#ffffff] dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] flex flex-col gap-1.5 min-w-0">
                                    <div className="flex items-center justify-between gap-1">
                                      <div className="flex items-center gap-1.5 min-w-0">
                                        <span
                                          className={`w-5 h-5 rounded-md border text-[11px] font-extrabold font-mono flex items-center justify-center shrink-0 ${exampleMeta.badgeStyle}`}
                                        >
                                          {row.example.form}
                                        </span>
                                        <span className="text-[11px] font-bold text-[#475569] dark:text-[#94a3b8] truncate">
                                          {exampleMeta.label}
                                        </span>
                                      </div>

                                      <button
                                        type="button"
                                        onClick={() => handleSpeakExample(row.example!.en, exKey)}
                                        aria-label={`Örnek cümleyi dinle: ${row.example.en}`}
                                        title="İngilizce telaffuzu dinle"
                                        className={`p-1 rounded-lg shrink-0 transition-colors cursor-pointer ${
                                          isSpeaking
                                            ? 'bg-[#ecfdf5] dark:bg-[#064e3b] text-[#16a34a] dark:text-[#34d399] animate-pulse'
                                            : 'text-[#64748b] dark:text-[#94a3b8] hover:text-[#16a34a] hover:bg-[#ecfdf5] dark:hover:bg-[#334155]'
                                        }`}
                                      >
                                        <Volume2
                                          width={14}
                                          height={14}
                                          fill="none"
                                          stroke={isSpeaking ? '#16a34a' : 'currentColor'}
                                          className="w-3.5 h-3.5"
                                        />
                                      </button>
                                    </div>

                                    <div className="space-y-0.5 min-w-0">
                                      <p className="text-[11px] sm:text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] leading-snug break-words">
                                        {row.example.en}
                                      </p>
                                      <p className="text-[10px] sm:text-[11px] text-[#475569] dark:text-[#94a3b8] leading-snug break-words">
                                        {row.example.tr}
                                      </p>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </React.Fragment>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              )}
            </article>
          );
        })}
      </div>
      )}
    </div>
  );
};
