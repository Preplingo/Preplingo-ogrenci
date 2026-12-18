import { PartOfSpeech } from '../types';

export interface DailyExpressionItem {
  en: string;
  tr: string;
  exEn: string;
  exTr: string;
}

export interface DailyPhrasalVerbItem {
  word: string;
  tr: string;
  exEn: string;
  exTr: string;
}

export interface ConfusablePairItem {
  w1: string;
  tr1: string;
  ex1En: string;
  ex1Tr: string;
  w2: string;
  tr2: string;
  ex2En: string;
  ex2Tr: string;
}

export const GUNUN_IFADELERI: DailyExpressionItem[] = [
  { en: "It's up to you.", tr: "Sana kalmış / Sen bilirsin.", exEn: "\"Where should we eat?\" — \"It's up to you.\"", exTr: "Nerede yiyelim? — Sana kalmış." },
  { en: "Sorry, it's my bad.", tr: "Kusura bakma, benim hatam.", exEn: "I forgot to send the file. Sorry, it's my bad.", exTr: "Dosyayı göndermeyi unuttum. Kusura bakma, benim hatam." },
  { en: "It depends.", tr: "Duruma göre değişir / Bağlı.", exEn: "\"Are you coming tomorrow?\" — \"It depends on the weather.\"", exTr: "Yarın geliyor musun? — Havaya bağlı." },
  { en: "Long time no see.", tr: "Görüşmeyeli uzun zaman oldu.", exEn: "Hey, long time no see! How have you been?", exTr: "Selam, görüşmeyeli uzun zaman oldu! Nasılsın?" },
  { en: "I'm starving.", tr: "Açlıktan ölüyorum / Çok acıktım.", exEn: "Let's order lunch now, I'm starving.", exTr: "Hadi şimdi öğle yemeği söyleyelim, açlıktan ölüyorum." },
  { en: "Hold on.", tr: "Bir saniye bekle / Dur bakalım.", exEn: "Hold on, I'm checking my bag for the keys.", exTr: "Bir saniye bekle, anahtarlar için çantama bakıyorum." },
  { en: "Cheer up!", tr: "Neşelen biraz! / Üzülme!", exEn: "Cheer up! You will do better on the next exam.", exTr: "Üzülme! Bir sonraki sınavda daha iyisini yapacaksın." },
  { en: "It doesn't matter.", tr: "Fark etmez / Önemli değil.", exEn: "Tea or coffee, it doesn't matter to me.", exTr: "Çay ya da kahve, benim için fark etmez." },
  { en: "Calm down.", tr: "Sakin ol.", exEn: "Please calm down and tell me what happened.", exTr: "Lütfen sakin ol ve bana ne olduğunu anlat." },
  { en: "Watch out!", tr: "Dikkat et!", exEn: "Watch out! The floor is wet.", exTr: "Dikkat et! Zemin ıslak." },
  { en: "What's the matter?", tr: "Sorun ne? / Neyin var?", exEn: "You look pale today. What's the matter?", exTr: "Bugün solgun görünüyorsun. Neyin var?" },
  { en: "What's wrong?", tr: "Bir sorun mu var? / Ne oldu?", exEn: "The computer won't start. What's wrong with it?", exTr: "Bilgisayar açılmıyor. Sorunu ne?" },
  { en: "What's up?", tr: "Ne haber? / Neler oluyor?", exEn: "Hey! What's up? Are you ready for class?", exTr: "Selam! Ne haber? Derse hazır mısın?" },
  { en: "Good luck!", tr: "İyi şanslar!", exEn: "Good luck with your presentation today!", exTr: "Bugünkü sunumunda iyi şanslar!" },
  { en: "Wish me luck!", tr: "Bana şans dile!", exEn: "My interview starts in five minutes. Wish me luck!", exTr: "Mülakatım beş dakika içinde başlıyor. Bana şans dile!" },
  { en: "I agree with you.", tr: "Sana katılıyorum.", exEn: "I agree with you, this solution is much faster.", exTr: "Sana katılıyorum, bu çözüm çok daha hızlı." },
  { en: "I promise.", tr: "Söz veriyorum.", exEn: "I won't be late again, I promise.", exTr: "Bir daha geç kalmayacağım, söz veriyorum." },
  { en: "Of course.", tr: "Tabii ki / Elbette.", exEn: "\"Can I borrow your notes?\" — \"Of course, here you go.\"", exTr: "Notlarını ödünç alabilir miyim? — Elbette, buyur." },
  { en: "Slow down.", tr: "Yavaşla.", exEn: "You are speaking too fast, please slow down.", exTr: "Çok hızlı konuşuyorsun, lütfen yavaşla." },
  { en: "Not yet.", tr: "Henüz değil.", exEn: "\"Have you finished the homework?\" — \"Not yet.\"", exTr: "Ödevi bitirdin mi? — Henüz değil." },
  { en: "Be quiet.", tr: "Sessiz ol. (nötr)", exEn: "Please be quiet in the library.", exTr: "Lütfen kütüphanede sessiz olun." },
  { en: "Zip it up!", tr: "Çeneni kapa! (samimi/argo)", exEn: "Don't tell anyone our secret, zip it up!", exTr: "Sırrımızı kimseye söyleme, çeneni kapa!" },
  { en: "Shut up!", tr: "Kes sesini! (kaba)", exEn: "Shut up and listen to me for a second!", exTr: "Kes sesini ve bir saniye beni dinle!" },
  { en: "I'm sure.", tr: "Eminim.", exEn: "Don't worry, I'm sure you will pass the test.", exTr: "Endişelenme, testi geçeceğinden eminim." },
  { en: "Never mind.", tr: "Boş ver / Önemli değil.", exEn: "Never mind, I found the address myself.", exTr: "Boş ver, adresi kendim buldum." },
  { en: "Make up your mind.", tr: "Kararını ver.", exEn: "We have to leave soon, so make up your mind.", exTr: "Birazdan çıkmamız lazım, o yüzden kararını ver." },
  { en: "Take your time.", tr: "Acele etme / Rahat ol.", exEn: "There is no rush, take your time.", exTr: "Acele yok, rahat ol." },
  { en: "Sounds good!", tr: "Kulağa hoş geliyor / Bana uyar!", exEn: "\"Let's meet at five.\" — \"Sounds good!\"", exTr: "Saat beşte buluşalım. — Bana uyar!" },
  { en: "I have no idea.", tr: "Hiçbir fikrim yok.", exEn: "I have no idea where he went.", exTr: "Nereye gittiğine dair hiçbir fikrim yok." },
  { en: "By the way...", tr: "Bu arada...", exEn: "By the way, did you call your advisor?", exTr: "Bu arada, danışmanını aradın mı?" }
];

export const GUNUN_PHRASAL_VERBLERI: DailyPhrasalVerbItem[] = [
  { word: "figure out", tr: "çözmek, anlamak", exEn: "I can't figure out how this machine works.", exTr: "Bu makinenin nasıl çalıştığını çözemiyorum." },
  { word: "give up", tr: "vazgeçmek, bırakmak", exEn: "Never give up on your goals.", exTr: "Hedeflerinden asla vazgeçme." },
  { word: "look forward to", tr: "dört gözle beklemek", exEn: "I look forward to seeing you next week.", exTr: "Gelecek hafta seni görmeyi dört gözle bekliyorum." },
  { word: "run out of", tr: "tükenmek, bitmek", exEn: "We ran out of milk this morning.", exTr: "Bu sabah sütümüz bitti." },
  { word: "put off", tr: "ertelemek", exEn: "Don't put off studying until the last night.", exTr: "Ders çalışmayı son geceye erteleme." },
  { word: "find out", tr: "öğrenmek, keşfetmek", exEn: "I need to find out what time the train leaves.", exTr: "Trenin saat kaçta kalktığını öğrenmem gerek." },
  { word: "get along with", tr: "iyi geçinmek", exEn: "She gets along well with her roommates.", exTr: "Oda arkadaşlarıyla iyi geçinir." },
  { word: "turn down", tr: "reddetmek / sesini kısmak", exEn: "He turned down the job offer in another city.", exTr: "Başka şehirdeki iş teklifini reddetti." },
  { word: "show up", tr: "çıkagelmek, görünmek", exEn: "Half of the guests didn't show up on time.", exTr: "Davetlilerin yarısı vaktinde gelmedi." },
  { word: "look after", tr: "ilgilenmek, bakmak", exEn: "Can you look after my cat this weekend?", exTr: "Bu hafta sonu kedime bakabilir misin?" },
  { word: "carry on", tr: "devam etmek", exEn: "Please carry on with your work.", exTr: "Lütfen işinize devam edin." },
  { word: "make up", tr: "uydurmak / barışmak", exEn: "He made up an excuse for being late.", exTr: "Geç kaldığı için bir bahane uydurdu." },
  { word: "break down", tr: "bozulmak (araç/makine)", exEn: "Our car broke down on the highway.", exTr: "Arabamız otoyolda bozuldu." },
  { word: "call off", tr: "iptal etmek", exEn: "They called off the match because of heavy rain.", exTr: "Şiddetli yağmur yüzünden maçı iptal ettiler." },
  { word: "come across", tr: "tesadüfen rastlamak", exEn: "I came across an old photo in my drawer.", exTr: "Çekmecemde eski bir fotoğrafa rastladım." },
  { word: "take off", tr: "havalanmak / çıkarmak", exEn: "The plane will take off in ten minutes.", exTr: "Uçak on dakika içinde havalanacak." },
  { word: "set up", tr: "kurmak, düzenlemek", exEn: "Let's set up a meeting for Friday morning.", exTr: "Cuma sabahı için bir toplantı ayarlayalım." },
  { word: "work out", tr: "egzersiz yapmak / yoluna girmek", exEn: "Everything will work out fine in the end.", exTr: "Sonunda her şey yoluna girecek." },
  { word: "look up", tr: "(sözlükte/internette) aramak", exEn: "You can look up new words in this app.", exTr: "Bu uygulamada yeni kelimelere bakabilirsin." },
  { word: "pick up", tr: "toplamak / araçla almak", exEn: "I will pick you up from the station at six.", exTr: "Seni saat altıda istasyondan alacağım." },
  { word: "hang out", tr: "takılmak, vakit geçirmek", exEn: "We usually hang out at the campus café.", exTr: "Genellikle kampüs kafesinde takılırız." },
  { word: "pass away", tr: "vefat etmek", exEn: "His grandfather passed away peacefully last year.", exTr: "Büyükbabası geçen yıl huzur içinde vefat etti." },
  { word: "throw away", tr: "çöpe atmak", exEn: "Don't throw away those old notebooks.", exTr: "O eski defterleri çöpe atma." },
  { word: "keep on", tr: "sürdürmek, devam etmek", exEn: "If you keep on practicing, you will improve.", exTr: "Pratik yapmaya devam edersen gelişirsin." },
  { word: "bring up", tr: "(konu) açmak / yetiştirmek", exEn: "She brought up an important point during class.", exTr: "Derste önemli bir konuyu gündeme getirdi." },
  { word: "get over", tr: "atlatmak, iyileşmek", exEn: "It took him a week to get over the flu.", exTr: "Gribi atlatması bir haftasını aldı." },
  { word: "point out", tr: "dikkat çekmek, belirtmek", exEn: "The teacher pointed out a small mistake in my essay.", exTr: "Öğretmen makalemdeki küçük bir hataya dikkat çekti." },
  { word: "end up", tr: "sonunda ... olmak", exEn: "We got lost and ended up in the wrong street.", exTr: "Kaybolduk ve kendimizi yanlış sokakta bulduk." },
  { word: "take up", tr: "(hobiye/spora) başlamak", exEn: "I decided to take up swimming this summer.", exTr: "Bu yaz yüzmeye başlamaya karar verdim." },
  { word: "fill in", tr: "(form) doldurmak", exEn: "Please fill in this form with your name.", exTr: "Lütfen bu formu adınızla doldurun." }
];

export const SIK_KARISTIRILANLAR: ConfusablePairItem[] = [
  { w1: "borrow", tr1: "ödünç almak", ex1En: "Can I borrow your pen?", ex1Tr: "Kalemini ödünç alabilir miyim?", w2: "lend", tr2: "ödünç vermek", ex2En: "Can you lend me your pen?", ex2Tr: "Bana kalemini ödünç verebilir misin?" },
  { w1: "affect", tr1: "etkilemek (fiil)", ex1En: "Lack of sleep affects focus.", ex1Tr: "Uykusuzluk odaklanmayı etkiler.", w2: "effect", tr2: "etki (isim)", ex2En: "Coffee has a strong effect.", ex2Tr: "Kahvenin güçlü bir etkisi vardır." },
  { w1: "remember", tr1: "hatırlamak", ex1En: "I remember his face.", ex1Tr: "Yüzünü hatırlıyorum.", w2: "remind", tr2: "hatırlatmak", ex2En: "Please remind me to call him.", ex2Tr: "Lütfen onu aramamı bana hatırlat." },
  { w1: "sensible", tr1: "mantıklı, sağduyulu", ex1En: "That is a sensible decision.", ex1Tr: "Bu mantıklı bir karar.", w2: "sensitive", tr2: "hassas, duygusal", ex2En: "She is very sensitive to cold.", ex2Tr: "Soğuğa karşı çok hassastır." },
  { w1: "adapt", tr1: "uyum sağlamak", ex1En: "Animals adapt to winter.", ex1Tr: "Hayvanlar kışa uyum sağlar.", w2: "adopt", tr2: "benimsemek, evlat edinmek", ex2En: "They decided to adopt a new plan.", ex2Tr: "Yeni bir plan benimsemeye karar verdiler." },
  { w1: "accept", tr1: "kabul etmek", ex1En: "I accept your apology.", ex1Tr: "Özrünü kabul ediyorum.", w2: "except", tr2: "hariç, dışında", ex2En: "Everyone came except Ali.", ex2Tr: "Ali hariç herkes geldi." },
  { w1: "economic", tr1: "ekonomiyle ilgili", ex1En: "The country faces economic problems.", ex1Tr: "Ülke ekonomik sorunlarla karşı karşıya.", w2: "economical", tr2: "tasarruflu, ekonomik", ex2En: "This small car is very economical.", ex2Tr: "Bu küçük araba çok tasarruflu." },
  { w1: "say", tr1: "söylemek (+ söz)", ex1En: "She said \"Hello.\"", ex1Tr: "\"Merhaba\" dedi.", w2: "tell", tr2: "anlatmak (+ kişi)", ex2En: "She told me the truth.", ex2Tr: "Bana gerçeği anlattı." },
  { w1: "lose", tr1: "kaybetmek", ex1En: "Don't lose your keys.", ex1Tr: "Anahtarlarını kaybetme.", w2: "loose", tr2: "bol, gevşek", ex2En: "This shirt is too loose for me.", ex2Tr: "Bu gömlek bana çok bol." },
  { w1: "advice", tr1: "tavsiye (isim)", ex1En: "Thank you for your advice.", ex1Tr: "Tavsiyen için teşekkür ederim.", w2: "advise", tr2: "tavsiye vermek (fiil)", ex2En: "Doctors advise regular exercise.", ex2Tr: "Doktorlar düzenli egzersiz tavsiye ediyor." },
  { w1: "stationary", tr1: "hareketsiz, sabit", ex1En: "The traffic remained stationary.", ex1Tr: "Trafik hareketsiz kaldı.", w2: "stationery", tr2: "kırtasiye malzemesi", ex2En: "I bought pens from the stationery shop.", ex2Tr: "Kırtasiyeden kalem aldım." },
  { w1: "principal", tr1: "okul müdürü / ana", ex1En: "The school principal spoke.", ex1Tr: "Okul müdürü konuştu.", w2: "principle", tr2: "ilke, prensip", ex2En: "Honesty is my main principle.", ex2Tr: "Dürüstlük benim temel ilkemdir." },
  { w1: "desert", tr1: "çöl", ex1En: "Camels live in the desert.", ex1Tr: "Develer çölde yaşar.", w2: "dessert", tr2: "tatlı", ex2En: "We had baklava for dessert.", ex2Tr: "Tatlı olarak baklava yedik." },
  { w1: "raise", tr1: "kaldırmak, artırmak", ex1En: "Raise your hand to speak.", ex1Tr: "Konuşmak için elini kaldır.", w2: "rise", tr2: "yükselmek, artmak", ex2En: "Prices rise every year.", ex2Tr: "Fiyatlar her yıl yükseliyor." },
  { w1: "rob", tr1: "soymak (kişi/yer)", ex1En: "Masked men robbed the bank.", ex1Tr: "Maskeli adamlar bankayı soydu.", w2: "steal", tr2: "çalmak (eşya/para)", ex2En: "Someone stole my wallet.", ex2Tr: "Birisi cüzdanımı çaldı." },
  { w1: "fun", tr1: "eğlenceli, keyifli", ex1En: "The party was great fun.", ex1Tr: "Parti çok eğlenceliydi.", w2: "funny", tr2: "komik, güldüren", ex2En: "That comedian is really funny.", ex2Tr: "O komedyen gerçekten çok komik." },
  { w1: "hard", tr1: "sıkı, zor", ex1En: "She studies very hard.", ex1Tr: "Çok sıkı ders çalışır.", w2: "hardly", tr2: "neredeyse hiç", ex2En: "I can hardly hear you.", ex2Tr: "Seni neredeyse hiç duyamıyorum." },
  { w1: "historic", tr1: "tarihi öneme sahip", ex1En: "This is a historic victory.", ex1Tr: "Bu tarihi bir zafer.", w2: "historical", tr2: "tarihle ilgili", ex2En: "I love reading historical novels.", ex2Tr: "Tarihi romanlar okumayı severim." },
  { w1: "lay", tr1: "sermek, koymak", ex1En: "Lay the book on the table.", ex1Tr: "Kitabı masanın üzerine koy.", w2: "lie", tr2: "uzanmak, yatmak", ex2En: "I need to lie down and rest.", ex2Tr: "Uzanıp dinlenmem gerek." },
  { w1: "pass", tr1: "geçmek (fiil)", ex1En: "I hope you pass the exam.", ex1Tr: "Umarım sınavı geçersin.", w2: "past", tr2: "geçmiş (isim/sıfat)", ex2En: "Forget about the past.", ex2Tr: "Geçmişi unut." },
  { w1: "quiet", tr1: "sessiz", ex1En: "Please keep quiet.", ex1Tr: "Lütfen sessiz olun.", w2: "quite", tr2: "oldukça, epey", ex2En: "The exam was quite easy.", ex2Tr: "Sınav oldukça kolaydı." },
  { w1: "weather", tr1: "hava durumu", ex1En: "The weather is sunny today.", ex1Tr: "Bugün hava güneşli.", w2: "whether", tr2: "olup olmadığı", ex2En: "I don't know whether he will come.", ex2Tr: "Gelip gelmeyeceğini bilmiyorum." },
  { w1: "bring", tr1: "getirmek (buraya)", ex1En: "Bring your book to class.", ex1Tr: "Kitabını sınıfa getir.", w2: "take", tr2: "götürmek (oraya)", ex2En: "Take an umbrella with you.", ex2Tr: "Yanına bir şemsiye al." },
  { w1: "hear", tr1: "duymak (istemsiz)", ex1En: "I can hear a strange noise.", ex1Tr: "Garip bir ses duyabiliyorum.", w2: "listen", tr2: "dinlemek (dikkatle)", ex2En: "Listen carefully to the audio.", ex2Tr: "Ses kaydını dikkatle dinle." },
  { w1: "look", tr1: "bakmak (sabit)", ex1En: "Look at the board.", ex1Tr: "Tahtaya bak.", w2: "watch", tr2: "izlemek (hareketli)", ex2En: "Let's watch a movie tonight.", ex2Tr: "Bu akşam bir film izleyelim." },
  { w1: "miss", tr1: "kaçırmak / özlemek", ex1En: "Hurry up or we will miss the bus.", ex1Tr: "Acele et yoksa otobüsü kaçıracağız.", w2: "lose", tr2: "kaybetmek", ex2En: "Be careful not to lose your phone.", ex2Tr: "Telefonunu kaybetmemeye dikkat et." },
  { w1: "price", tr1: "fiyat, bedel", ex1En: "What is the price of this jacket?", ex1Tr: "Bu ceketin fiyatı ne kadar?", w2: "prize", tr2: "ödül", ex2En: "She won the first prize.", ex2Tr: "Birincilik ödülünü kazandı." },
  { w1: "breath", tr1: "nefes (isim)", ex1En: "Take a deep breath.", ex1Tr: "Derin bir nefes al.", w2: "breathe", tr2: "nefes almak (fiil)", ex2En: "It is hard to breathe at high altitudes.", ex2Tr: "Yüksek rakımlarda nefes almak zordur." },
  { w1: "beside", tr1: "yanında", ex1En: "Come and sit beside me.", ex1Tr: "Gel ve yanıma otur.", w2: "besides", tr2: "ayrıca, üstelik", ex2En: "Besides English, she speaks German.", ex2Tr: "İngilizcenin yanı sıra Almanca da konuşuyor." },
  { w1: "custom", tr1: "gelenek, görenek", ex1En: "Drinking Turkish coffee is a local custom.", ex1Tr: "Türk kahvesi içmek yerel bir gelenektir.", w2: "costume", tr2: "kostüm, kıyafet", ex2En: "He wore a pirate costume.", ex2Tr: "Korsan kostümü giydi." }
];

export function getLocalCalendarDateKey(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDailyPoolIndex(poolLength = 30, now: Date = new Date()): number {
  const utcDayCount = Math.floor(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000
  );
  return ((utcDayCount % poolLength) + poolLength) % poolLength;
}

export function inferConfusablePartOfSpeech(word: string, trMeaning: string): PartOfSpeech {
  const lowerTr = trMeaning.toLocaleLowerCase('tr-TR');
  const lowerWord = word.trim().toLowerCase();

  if (lowerTr.includes('(fiil)')) return 'verb';
  if (lowerTr.includes('(isim')) return 'noun';
  if (lowerTr.includes('(sıfat')) return 'adjective';

  if (lowerWord === 'except' || lowerWord === 'beside') return 'preposition';
  if (lowerWord === 'whether') return 'conjunction';
  if (lowerWord === 'hardly' || lowerWord === 'quite' || lowerWord === 'besides') return 'adverb';
  if (
    lowerWord === 'sensible' ||
    lowerWord === 'sensitive' ||
    lowerWord === 'economic' ||
    lowerWord === 'economical' ||
    lowerWord === 'loose' ||
    lowerWord === 'stationary' ||
    lowerWord === 'fun' ||
    lowerWord === 'funny' ||
    lowerWord === 'hard' ||
    lowerWord === 'historic' ||
    lowerWord === 'historical' ||
    lowerWord === 'quiet'
  ) {
    return 'adjective';
  }

  const firstSense = lowerTr.split(/[,/(]/)[0].trim();
  if (firstSense.endsWith('mak') || firstSense.endsWith('mek')) {
    return 'verb';
  }

  return 'noun';
}
