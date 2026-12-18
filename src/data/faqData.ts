export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface FaqCategory {
  id: string;
  title: string;
  items: FaqItem[];
}

export const FAQ_CATEGORIES: FaqCategory[] = [
  {
    id: 'dictionary-search',
    title: 'Sözlük Yapısı ve Arama Mantığı',
    items: [
      {
        id: 'q1',
        question:
          'Neden bazı kelimelerde örnek cümle, telaffuz alıştırması ve detay varken bazı kelimelerde sadece anlamı çıkıyor?',
        answer:
          "PrepLingo'da temel ve sık kullanılan kelimeler, edatlar ve deyimler tek tek düzenlenmiş 1. Katman'da yer alır; bu kartlarda kelime türü, örnek cümle, ayrıntılı kullanım notları ve telaffuz alıştırması bulunur. Çok daha nadir veya ileri düzey kelimeler ise geniş 2. Katman sözlük arşivinden getirilir; bu katman hızlı arama odaklı olduğu için ekranda yalnızca temel Türkçe/İngilizce karşılığı gösterilir.",
      },
      {
        id: 'q2',
        question: 'PrepLingo neden iki katmanlı bir sözlük yapısı kullanıyor?',
        answer:
          'Uygulamanın hem çok hızlı ve hafif açılmasını sağlamak hem de derslerde en sık karşılaşacağınız kelimelerde kaliteli, açıklamalı içerik sunmak için iki katmanlı yapı kullanılır. 1. Katman en sık kullanılan kelimeleri detaylı kartlarla tutarken, 2. Katman 121 bini aşkın kayıtlık geniş arşiviyle aradığınız hemen her kelimenin karşılığını bulmanıza yardımcı olur.',
      },
      {
        id: 'q3',
        question:
          'Aradığım bir kelime sözlükte hiç çıkmıyorsa veya bulamıyorsam ne yapmalıyım?',
        answer:
          'Sırasıyla şu üç noktayı kontrol edebilirsiniz:\n• İnternet bağlantınızı açın: Geniş sözlük arşivi (2. Katman) internet bağlantısı üzerinden yüklendiği için çevrimdışıyken yalnızca temel kelimeler görünür.\n• Kelimenin yalın hâlini yazın: Çoğul (-s), geçmiş zaman (-ed), -ing gibi ekleri veya çekimli fiil hâllerini kaldırıp kök hâlini aratın (ör. went yerine go).\n• Yazımı ve karakterleri kontrol edin: Küçük bir harf hatası sonucu etkileyebilir; Türkçe kelimelerde doğrudan Türkçe karakterlerle normal şekilde yazabilirsiniz.',
      },
      {
        id: 'q4',
        question:
          'Sesli aramada [ 🎤 | İNG / TUR ] düğmesi ne işe yarar; söylediğim kelimeyi neden yanlış algılıyor?',
        answer:
          'Bu düğme mikrofonun sizi hangi dilde dinleyeceğini seçer: İNG modundayken İngilizce kelimeleri, TUR modundayken Türkçe kelimeleri algılar. Yanlış algılama genellikle yanlış dil modunun seçili olmasından, arka plan gürültüsünden, mikrofonla mesafenin uygun olmamasından veya konuşma hızı/aksan farkından kaynaklanır. Sessiz bir ortamda kelimeyi tane tane söylemek ve internet bağlantısının açık olduğundan emin olmak sonucu belirgin iyileştirir.',
      },
    ],
  },
  {
    id: 'notebook-icons',
    title: 'Defterim, Simgeler ve Telaffuz',
    items: [
      {
        id: 'q5',
        question:
          'Kırmızı çerçeveli boş kalp ile içi dolu kırmızı kalp ne anlama geliyor?',
        answer:
          '• Kırmızı çerçeveli, içi beyaz kalp: Kelime henüz Defterim\'de kayıtlı değildir. Dokunduğunuzda kelime Defterim\'e eklenir ve "Defterime eklendi" bildirimi görünür.\n• İçi dolu kırmızı kalp: Kelime zaten Defterim\'de kayıtlıdır. Tekrar dokunduğunuzda kelime Defterim\'den çıkarılır ve "Kelime defterimden çıkarıldı" bildirimi görünür.\n\nNot: "Yeni Kelime Keşfet" penceresinde ise aynı işlem için "Kapat" butonunun solunda yeşil renkli "Deftere Ekle" butonu yer alır.',
      },
      {
        id: 'q6',
        question:
          'Telaffuz Alıştırması nasıl çalışıyor ve aksanımı doğru değerlendiriyor mu?',
        answer:
          'Telaffuz Alıştırması, cihazınızdaki tarayıcının yerleşik konuşma tanıma teknolojisiyle söylediğiniz kelimeyi yazıya çevirir ve hedef kelimeyle karşılaştırır. Pratik yapmak için yararlı bir geri bildirim verir; ancak profesyonel bir konuşma sınavı değildir. Mikrofon kalitesi, ortam gürültüsü, internet gecikmesi ve aksan farklılıkları nedeniyle bazen doğru telaffuzunuzu bile yanlış algılayabilir.',
      },
    ],
  },
  {
    id: 'device-tech',
    title: 'iPhone (iOS), Android ve Teknik Sorunlar',
    items: [
      {
        id: 'q7',
        question:
          'iPhone\'da uygulamayı ana ekrana nasıl eklerim ve neden Android\'deki gibi otomatik "Yükle" uyarısı çıkmıyor?',
        answer:
          'Android\'deki Chrome gibi tarayıcılar otomatik "Yükle" penceresi gösterebilir; ancak Apple\'ın iOS kuralları gereği Safari bu uyarıyı otomatik çıkarmaz. iPhone\'da elle eklemek için:\n1. Uygulamayı Safari\'de açın.\n2. Ekranın alt (veya üst) bölümündeki Paylaş simgesine (yukarı ok çıkan kare) dokunun.\n3. Menüden "Ana Ekrana Ekle" seçeneğini seçin ve sağ üstteki "Ekle"ye basın.\n\nMenü adları ve yerleri iOS sürümüne göre küçük farklılıklar gösterebilir.',
      },
      {
        id: 'q8',
        question:
          "iPhone'da (Safari) sesli arama, mikrofon veya kelime seslendirme neden bazen çalışmıyor ya da sessiz kalıyor?",
        answer:
          "iOS Safari mikrofon ve ses izinlerinde oldukça katı kurallar uygular. Mikrofon çalışmıyorsa Ayarlar → Safari → Mikrofon (veya Safari adres çubuğundaki site ayarları) kısmından mikrofon izninin açık olduğundan emin olun. Seslendirme sessiz kalıyorsa telefonun yan tarafındaki Sessiz (Silent) anahtarını kontrol edin; ayrıca bazı iOS sürümlerinde ana ekrana eklenen kısayollar mikrofon iznini tarayıcı sekmesinden farklı yönetebildiği için gerekirse uygulamayı doğrudan Safari sekmesinden açıp deneyebilirsiniz.",
      },
      {
        id: 'q9',
        question:
          'Uygulamayı internet olmadan (çevrimdışı) kullanabilir miyim?',
        answer:
          "Kısmen evet. Temel sözlük (1. Katman), Defterim'de kayıtlı kelimeleriniz ve Kartlar bölümü cihazınızda saklandığı için genellikle internet olmadan da çalışır. Ancak geniş sözlük arşivi (2. Katman), sesli arama, Telaffuz Alıştırması ve hata bildirimleri çoğu zaman internet bağlantısı gerektirir.",
      },
      {
        id: 'q18',
        question:
          'Mikrofonla (sesli) kelime arama çalışmıyorsa veya çevrimdışıyken İngilizceyi algılamayıp Türkçeye dönüyorsa ne yapmalıyım?',
        answer:
          "Şu adımları sırayla kontrol edebilirsiniz:\n• Dil seçimi ve mikrofon izni: Arama çubuğundaki [ 🎤 | İNG / TUR ] düğmesinde aradığınız dilin seçili olduğundan ve tarayıcı/uygulama mikrofon izninin açık olduğundan emin olun.\n• Çevrimdışı İngilizce konuşma paketini indirin: İnternet yokken İngilizce mikrofonun algılamayıp Türkçeye dönmesinin veya hiç tepki vermemesinin en sık nedeni, cihazda çevrimdışı İngilizce konuşma paketinin yüklü olmamasıdır. Android telefonlarda Google uygulamasının veya sistemin Ses / Konuşma / Çevrimdışı konuşma tanıma ayarlarından İngilizce (ABD) — isterseniz İngilizce (Birleşik Krallık) — paketini indirin. (Menü adı ve yeri telefonun marka ve Android sürümüne göre değişebilir.)\n• İnternetle deneyin ve Google bileşenlerini güncelleyin: Bazı tarayıcılar çevrimdışı ses tanımayı sınırlı destekler; interneti açtığınızda sorun çözülüyorsa eksik çevrimdışı dil paketinden kaynaklanıyordur. Google uygulaması ile tarayıcının güncel olmasına dikkat edin.\n• Uygulamayı yeniden açın: Dil paketlerini indirdikten sonra PrepLingo'yu tamamen kapatıp yeniden açın.",
      },
      {
        id: 'q10',
        question:
          'Hoparlör (seslendirme) tuşuna bastığımda ses çıkmıyorsa veya sadece titreyip sessiz kalıyorsa ne yapmalıyım?',
        answer:
          'Şu adımları sırayla kontrol etmeniz sorunu çoğu zaman çözer:\n• Medya sesi ve Bluetooth kontrolü: Zil sesi yerine medya sesinin açık olduğundan (iPhone\'da yanındaki Sessiz anahtarının kapalı olmadığından) ve sesin bağlı bir Bluetooth kulaklığa ya da hoparlöre gitmediğinden emin olun.\n• Metin-konuşma çıkışı (TTS) ve İngilizce (ABD) ses paketi: Android telefonlarda Ayarlar içindeki "Metin-konuşma çıkışı" bölümünden dilin İngilizce (ABD) (veya İngilizce (Birleşik Krallık)) seçili olduğunu kontrol edin. Yalnızca seçili olması her zaman yeterli değildir; ilgili ses verisinin/paketinin indirilmiş olması gerekir. İnternet açıkken eksik ses paketini indirip "Oynat" butonuyla sistemin ses verdiğini doğrulayın. (Menü konumu cihaz markasına ve Android sürümüne göre değişebilir.)\n• Önbelleği (cache) temizleyin: Ayarlardaki "Oynat" testinde ses geldiği hâlde PrepLingo\'da hoparlör tuşu titreyip sessiz kalıyorsa ses çıkışı takılmış olabilir. Uygulamayı tamamen kapatıp yeniden açın; düzelmezse Ayarlar → Uygulamalar altından PrepLingo veya tarayıcınızın yalnızca "Önbellek"ini (Cache) temizleyin. (Önemli: "Verileri temizle / Depolamayı temizle" seçeneğine dokunmayın; aksi hâlde Defterim\'deki kayıtlarınız silinebilir.)',
      },
      {
        id: 'q11',
        question: 'Uygulama telefonumda çok yer kaplıyor mu?',
        answer:
          'Hayır. PrepLingo mağazadan yüzlerce MB indirilen klasik bir mobil uygulama değil, hafif bir web uygulamasıdır (PWA). Çekirdek dosyalar ve temel kelimeler cihazınızda oldukça az yer kaplar; tarayıcı önbelleğindeki ek verilerle birlikte genellikle depolamanızı zorlamayacak kadar küçük bir alan kullanır.',
      },
    ],
  },
  {
    id: 'account-privacy',
    title: 'Hesap, Veri Güvenliği ve Gizlilik',
    items: [
      {
        id: 'q12',
        question:
          'Uygulamayı kullanmak için üye olmam veya şifre oluşturmam gerekiyor mu?',
        answer:
          "Hayır. PrepLingo'da üyelik, e-posta kaydı veya şifre yoktur. Uygulamayı açtığınız anda tüm özellikleri doğrudan kullanabilirsiniz.",
      },
      {
        id: 'q13',
        question:
          "Defterim'deki kelimeler neden sadece bu cihazda görünüyor; bilgisayar ve telefonum arasında otomatik eşleşiyor mu?",
        answer:
          "Uygulama bir kullanıcı hesabına bağlı olmadığı için Defterim'e eklediğiniz kelimeler yalnızca o an kullandığınız cihazın tarayıcı hafızasında saklanır. Bu nedenle gizlilik açısından sade bir yapı sunar; ancak telefondan eklediğiniz kelimeler bilgisayarınızda veya başka bir tarayıcıda otomatik olarak görünmez.",
      },
      {
        id: 'q14',
        question:
          "Tarayıcı verilerini temizlersem veya uygulamayı silip tekrar yüklersem Defterim'deki kelimelerim silinir mi?",
        answer:
          'Evet, tarayıcınızdan "çerezler ve site verileri" temizlendiğinde ya da uygulama cihazdan tamamen kaldırıldığında Defterim\'deki yerel kayıtlarınız büyük olasılıkla silinir. Önemli gördüğünüz kelimeleri kaybetmemek için tarayıcı temizliği yaparken site verilerini silmemeye dikkat edebilirsiniz.',
      },
      {
        id: 'q15',
        question:
          'Sesli arama ve Telaffuz Alıştırması sırasında sesim kaydediliyor veya bir yere gönderiliyor mu?',
        answer:
          'PrepLingo uygulamasının kendisi sesinizi kaydetmez, saklamaz ve kendi sunucularına göndermez. Sesli arama ve Telaffuz Alıştırması, kullandığınız tarayıcının veya cihazın (ör. Chrome, Safari) yerleşik konuşma tanıma özelliğinden yararlanır; bu hizmetin veri işleme koşulları ilgili tarayıcı/işletim sistemi sağlayıcısına bağlıdır.',
      },
    ],
  },
  {
    id: 'report-contact',
    title: 'Hata Bildirimi ve İletişim',
    items: [
      {
        id: 'q16',
        question:
          'Yanlış anlam veya yazım hatası olan bir kelime görürsem nasıl bildirebilirim? (Bayrak simgesi ne işe yarar?)',
        answer:
          'Kelime kartlarında yer alan küçük bayrak simgesine dokunarak Yazım hatası, Yanlış anlam veya Eksik kullanım / diğer seçeneklerinden birini işaretleyip İlet butonuna basmanız yeterlidir. İsterseniz kısa bir açıklama notu da ekleyebilirsiniz. Kendi e-posta uygulamanızı açmanıza gerek kalmadan bildiriminiz doğrudan ekibimize ulaşır ve inceleme sonrası düzeltilir.',
      },
      {
        id: 'q17',
        question:
          'Geliştirme önerisi veya teknik bir sorun için size nasıl ulaşabilirim?',
        answer:
          'Her türlü öneri, görüş veya teknik sorun için preplingostudio@gmail.com adresine e-posta gönderebilirsiniz. Sorunun hızlı anlaşılabilmesi için mesajınıza kullandığınız cihaz/tarayıcı bilgisini ve mümkünse ekran görüntüsünü eklemeniz işimizi kolaylaştırır.',
      },
    ],
  },
];
