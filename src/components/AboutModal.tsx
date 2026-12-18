import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  GraduationCap,
  Database,
  WifiOff,
  Sparkles,
  BookOpen,
  Heart,
  ShieldCheck,
  Mail,
  Check,
  MessageSquareHeart,
  AlertTriangle,
  ChevronDown,
} from 'lucide-react';
import { AppLogo } from './AppLogo';
import { WordEntry } from '../types';
import {
  generalDictionary,
  ensureGeneralDictionaryLoaded,
} from '../data/generalDictionaryLoader';
import { FAQ_CATEGORIES } from '../data/faqData';

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
  prepWords: WordEntry[];
}

export const AboutModal: React.FC<AboutModalProps> = ({ isOpen, onClose, prepWords }) => {
  const [activeSection, setActiveSection] = useState<'info' | 'faq'>('info');
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);
  const [isOfflineDictLoaded, setIsOfflineDictLoaded] = useState(() =>
    generalDictionary.getIsLoaded()
  );
  const [offlineDictVersion, setOfflineDictVersion] = useState(() =>
    generalDictionary.getIsLoaded() ? generalDictionary.getAllEntries().length + 1 : 0
  );
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const supportEmail = 'preplingostudio@gmail.com';

  useEffect(() => {
    if (!isOpen) {
      setActiveSection('info');
      setOpenIds({});
    }
  }, [isOpen]);

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [activeSection, isOpen]);

  useEffect(() => {
    let isMounted = true;

    const syncOfflineDictionaryState = () => {
      if (!isMounted) return;
      if (generalDictionary.getIsLoaded()) {
        setIsOfflineDictLoaded(true);
        setOfflineDictVersion(generalDictionary.getAllEntries().length + 1);
      }
    };

    const unsubscribe = generalDictionary.subscribe(syncOfflineDictionaryState);

    if (generalDictionary.getIsLoaded()) {
      syncOfflineDictionaryState();
    } else {
      ensureGeneralDictionaryLoaded().then(syncOfflineDictionaryState);
    }

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [isOpen]);

  const totalOfflineWordCount = useMemo(() => {
    const uniquePrep = new Set<string>();
    for (let i = 0; i < prepWords.length; i++) {
      const lower = prepWords[i].word.trim().toLowerCase();
      if (lower) uniquePrep.add(lower);
    }

    const offlineEntries = generalDictionary.getAllEntries();
    let extraOfflineCount = 0;
    for (let i = 0; i < offlineEntries.length; i++) {
      if (!uniquePrep.has(offlineEntries[i].wLower)) {
        extraOfflineCount++;
      }
    }

    return uniquePrep.size + extraOfflineCount;
  }, [prepWords, offlineDictVersion, isOfflineDictLoaded]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const toggleQuestion = (id: string) => {
    setOpenIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const renderAnswerContent = (answer: string) => {
    if (!answer.includes(supportEmail)) {
      return answer;
    }

    const parts = answer.split(supportEmail);
    return parts.map((part, index) => (
      <React.Fragment key={index}>
        {part}
        {index < parts.length - 1 && (
          <a
            href={`mailto:${supportEmail}`}
            className="font-semibold text-[#047857] dark:text-[#6ee7b7] underline underline-offset-2 hover:text-[#065f46] dark:hover:text-[#a7f3d0] break-all"
          >
            {supportEmail}
          </a>
        )}
      </React.Fragment>
    ));
  };

  const handleFeedbackClick = () => {
    const mailtoUrl = `mailto:${supportEmail}?subject=Preplingo%20Geri%20Bildirim%20ve%20%C3%96neri&body=Merhaba%20Preplingo%20Ekibi%2C%0A%0A%5BHata%20bildirimi%2C%20eksik%20kelime%20veya%20%C3%B6nerinizi%20buraya%20yazabilirsiniz%5D%0A%0A%C4%B0yi%20%C3%A7al%C4%B1%C5%9Fmalar.`;

    try {
      window.location.href = mailtoUrl;
    } catch {
      // Fallback: clipboard copy
    }

    // Also copy to clipboard so users without a default mail client don't get stuck
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(supportEmail).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 3000);
      });
    }
  };

  const isInfoActive = activeSection === 'info';
  const isFaqActive = activeSection === 'faq';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#020617]/60 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl max-h-[90vh] flex flex-col bg-[#ffffff] dark:bg-[#1e293b] rounded-3xl shadow-2xl border border-[#e2e8f0] dark:border-[#334155] overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Fixed Top Header Bar (%50 / %50 tabs + Close Button) */}
        <div className="shrink-0 flex items-center gap-2 px-4 pt-4 pb-3 sm:px-6 sm:pt-5 sm:pb-3.5 border-b border-[#e2e8f0] dark:border-[#334155] bg-[#ffffff] dark:bg-[#1e293b]">
          <div className="flex-1 min-w-0 grid grid-cols-2 gap-2 items-stretch">
            <button
              id="about-modal-title"
              type="button"
              aria-pressed={isInfoActive}
              onClick={() => setActiveSection('info')}
              className={`flex items-center justify-center text-center px-2.5 py-2 sm:px-3.5 sm:py-2.5 rounded-xl border-2 text-xs sm:text-sm font-bold leading-snug transition-all cursor-pointer ${
                isInfoActive
                  ? 'bg-[#ecfdf5] dark:bg-[#064e3b]/60 text-[#065f46] dark:text-[#6ee7b7] border-[#16a34a] dark:border-[#34d399] shadow-xs'
                  : 'bg-[#f8fafc] dark:bg-[#0f172a]/70 text-[#64748b] dark:text-[#94a3b8] border-[#e2e8f0] dark:border-[#334155] hover:bg-[#f1f5f9] dark:hover:bg-[#0f172a] hover:text-[#334155] dark:hover:text-[#cbd5e1]'
              }`}
            >
              PrepLingo - Akademik Sözlük ve Çalışma Platformu
            </button>

            <button
              type="button"
              aria-pressed={isFaqActive}
              onClick={() => setActiveSection('faq')}
              className={`flex items-center justify-center text-center px-2.5 py-2 sm:px-3.5 sm:py-2.5 rounded-xl border-2 text-xs sm:text-sm font-bold leading-snug transition-all cursor-pointer ${
                isFaqActive
                  ? 'bg-[#ecfdf5] dark:bg-[#064e3b]/60 text-[#065f46] dark:text-[#6ee7b7] border-[#16a34a] dark:border-[#34d399] shadow-xs'
                  : 'bg-[#f8fafc] dark:bg-[#0f172a]/70 text-[#64748b] dark:text-[#94a3b8] border-[#e2e8f0] dark:border-[#334155] hover:bg-[#f1f5f9] dark:hover:bg-[#0f172a] hover:text-[#334155] dark:hover:text-[#cbd5e1]'
              }`}
            >
              SSS (Sık Sorulan Sorular)
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="shrink-0 min-h-[44px] min-w-[44px] p-2 flex items-center justify-center text-[#475569] dark:text-[#cbd5e1] hover:text-[#0f172a] dark:hover:text-[#ffffff] rounded-xl hover:bg-[#f1f5f9] dark:hover:bg-[#0f172a] transition-colors cursor-pointer"
            title="Kapat"
            aria-label="Kapat"
          >
            <X width={20} height={20} stroke="currentColor" fill="none" className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content Area */}
        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto px-5 py-5 sm:px-8 sm:py-6 space-y-5"
        >
          {isInfoActive ? (
            <>
              {/* Brand info (top subtitle removed) */}
              <div className="flex items-center gap-3.5">
                <AppLogo size={46} />
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-xl sm:text-2xl font-bold font-['Outfit'] text-[#0f172a] dark:text-[#f8fafc]">
                    PrepLingo
                  </h3>
                  <span className="text-[10px] font-bold tracking-wider text-[#047857] dark:text-[#6ee7b7] bg-[#ecfdf5] dark:bg-[#064e3b] px-2.5 py-0.5 rounded-full border border-[#a7f3d0] dark:border-[#059669]">
                    AKADEMİK &amp; GENEL SÖZLÜK
                  </span>
                </div>
              </div>

              {/* Feature Cards Grid */}
              <div className="space-y-3.5 pt-1 text-[#0f172a] dark:text-[#f8fafc] text-xs sm:text-sm">
                {/* Section 1: Prep Exam & All Learners Focus */}
                <div className="p-4 rounded-2xl bg-[#ecfdf5] dark:bg-[#0f172a] border border-[#a7f3d0] dark:border-[#334155] space-y-1.5">
                  <div className="flex items-center gap-2 font-bold text-[#065f46] dark:text-[#6ee7b7]">
                    <GraduationCap width={16} height={16} stroke="currentColor" fill="none" className="w-4 h-4 text-[#16a34a] dark:text-[#34d399] shrink-0" />
                    <span>Üniversite Hazırlık, Sınavlar ve Tüm Öğrenenler İçin</span>
                  </div>
                  <p className="text-[#475569] dark:text-[#94a3b8] leading-relaxed text-xs">
                    Üniversite hazırlık öğrencileri, yeni başlayanlar ve YDS, YÖKDİL, IELTS, TOEFL sınavlarına hazırlananlar için kapsamlı İngilizce-Türkçe / Türkçe-İngilizce sözlük ve kelime platformu. A1–B2 temel sözcüklerden yüksek frekanslı 2.500+ akademik kelimeye ve 85.000+ genel sözlük arşivine kadar tüm seviyeleri kapsar.
                  </p>
                </div>

                {/* Section 2: Dual Layer Architecture */}
                <div className="p-4 rounded-2xl bg-[#f8fafc] dark:bg-[#0f172a] border border-[#e2e8f0] dark:border-[#334155] space-y-2.5">
                  <div className="flex items-center gap-2 font-bold text-[#0f172a] dark:text-[#f8fafc]">
                    <Database width={16} height={16} stroke="currentColor" fill="none" className="w-4 h-4 text-[#059669] dark:text-[#34d399] shrink-0" />
                    <span>Bilinçli İki Katmanlı Sözlük Mimarisi</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="p-3 rounded-xl bg-[#ffffff] dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-[#b45309] dark:text-[#fcd34d]">
                        <Sparkles width={14} height={14} stroke="currentColor" fill="none" className="w-3.5 h-3.5" />
                        <span>2.500+ Zengin Akademik Kart</span>
                      </div>
                      <p className="text-[#475569] dark:text-[#94a3b8] leading-relaxed">
                        CEFR A1–B2 seviye rozetleri, İngilizce telaffuz sesleri, çift dilli örnek cümleler, sınav ipuçları ve fiil çekim formları (V1/V2/V3).
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-[#ffffff] dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-[#0369a1] dark:text-[#7dd3fc]">
                        <BookOpen width={14} height={14} stroke="currentColor" fill="none" className="w-3.5 h-3.5" />
                        <span>85.000+ Kelimelik Genel Sözlük</span>
                      </div>
                      <p className="text-[#475569] dark:text-[#94a3b8] leading-relaxed">
                        Akademik liste dışındaki günlük kelimeleri aradığınızda, internet gerekmeksizin anında Türkçe karşılık sağlayan ultra hafif çevrimdışı yedek katman.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Section 3: 100% Offline & Kelime Defterim */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="p-3.5 rounded-2xl bg-[#f8fafc] dark:bg-[#0f172a] border border-[#e2e8f0] dark:border-[#334155] space-y-1">
                    <div className="flex items-center gap-2 font-bold text-[#0f172a] dark:text-[#f8fafc] text-xs">
                      <WifiOff width={16} height={16} stroke="currentColor" fill="none" className="w-4 h-4 text-[#16a34a] dark:text-[#34d399] shrink-0" />
                      <span>%100 Çevrimdışı (Offline-First)</span>
                    </div>
                    <p className="text-xs text-[#475569] dark:text-[#94a3b8] leading-relaxed">
                      Tüm veri tabanı, arama motoru ve ses sentezleyici cihazınızda yerel çalışır. Metroda, otobüste veya uçuş modunda kesintisiz çalışabilirsiniz.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[#f8fafc] dark:bg-[#0f172a] border border-[#e2e8f0] dark:border-[#334155] space-y-1">
                    <div className="flex items-center gap-2 font-bold text-[#0f172a] dark:text-[#f8fafc] text-xs">
                      <Heart width={16} height={16} stroke="#f43f5e" fill="#f43f5e" className="w-4 h-4 text-[#f43f5e] shrink-0" />
                      <span>Defterim</span>
                    </div>
                    <p className="text-xs text-[#475569] dark:text-[#94a3b8] leading-relaxed">
                      Kartlardaki kalp simgesine dokunarak zorlandığınız kelimeleri Defterim listenize kaydedebilir, türlerine göre filtreleyerek odaklı tekrar yapabilirsiniz.
                    </p>
                  </div>
                </div>

                {/* Section 4: Contact, Support & Student Feedback */}
                <div className="p-4 rounded-2xl bg-[#ecfdf5] dark:bg-[#0f172a] border border-[#a7f3d0] dark:border-[#334155] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-bold text-[#0f172a] dark:text-[#f8fafc] text-xs sm:text-sm">
                      <MessageSquareHeart width={16} height={16} stroke="#f43f5e" fill="none" className="w-4 h-4 text-[#f43f5e] shrink-0" />
                      <span>İletişim &amp; Destek</span>
                    </div>
                    {copied && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#059669] dark:text-[#34d399] bg-[#ecfdf5] dark:bg-[#022c22] px-2 py-0.5 rounded-md border border-[#a7f3d0] dark:border-[#065f46] animate-in fade-in duration-150">
                        <Check width={12} height={12} stroke="currentColor" fill="none" className="w-3 h-3" />
                        <span>E-posta adresi kopyalandı!</span>
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-[#475569] dark:text-[#94a3b8] leading-relaxed">
                    Hatalı gördüğünüz bir kelimeyi, teknik desteği veya önerilerinizi bize iletebilirsiniz. Öğrenci geri bildirimleriyle PrepLingo her geçen gün daha da gelişiyor.
                  </p>

                  <div className="pt-1 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
                    <a
                      href={`mailto:${supportEmail}?subject=PrepLingo%20%C4%B0leti%C5%9Fim%20ve%20Destek`}
                      style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
                      className="legacy-btn-green px-4 py-2 rounded-xl bg-[#16a34a] hover:bg-[#15803d] active:scale-95 text-[#ffffff] font-semibold text-xs transition-all inline-flex items-center justify-center gap-2 shadow-xs"
                    >
                      <Mail width={14} height={14} stroke="#ffffff" fill="none" className="w-3.5 h-3.5 shrink-0" />
                      <span>{supportEmail}</span>
                    </a>

                    <button
                      type="button"
                      onClick={handleFeedbackClick}
                      className="px-3.5 py-2 rounded-xl bg-[#ffffff] dark:bg-[#1e293b] border border-[#a7f3d0] dark:border-[#334155] text-[#047857] dark:text-[#6ee7b7] hover:bg-[#d1fae5] dark:hover:bg-[#334155] font-semibold text-xs transition-all cursor-pointer"
                    >
                      E-posta Adresini Kopyala
                    </button>

                    <a
                      href="https://preplingo-privacy.netlify.app"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 rounded-xl bg-[#ffffff] dark:bg-[#1e293b] border border-[#a7f3d0] dark:border-[#334155] text-[#047857] dark:text-[#6ee7b7] hover:bg-[#d1fae5] dark:hover:bg-[#334155] font-semibold text-xs transition-all inline-flex items-center justify-center gap-2"
                    >
                      <ShieldCheck width={14} height={14} stroke="currentColor" fill="none" className="w-3.5 h-3.5 shrink-0 text-[#059669] dark:text-[#34d399]" />
                      <span>Gizlilik Politikası</span>
                    </a>
                  </div>
                </div>
              </div>

              {/* Dynamic Offline Vocabulary Pool Summary */}
              <div className="pt-2.5 border-t border-[#f1f5f9] dark:border-[#334155] text-center">
                <p className="text-[11px] font-medium text-[#64748b] dark:text-[#94a3b8]">
                  Çevrimdışı Kelime Havuzu:{' '}
                  <span className="font-semibold text-[#0f172a] dark:text-[#e2e8f0]">
                    {isOfflineDictLoaded
                      ? `${totalOfflineWordCount.toLocaleString('tr-TR')} benzersiz kelime`
                      : 'Hesaplanıyor...'}
                  </span>
                </p>
              </div>

              {/* Important Data Persistence Notice */}
              <div className="p-3.5 sm:p-4 rounded-2xl bg-[#fffbeb] dark:bg-[#451a03] border border-[#fcd34d] dark:border-[#92400e] flex items-start gap-2.5 sm:gap-3 text-left">
                <AlertTriangle
                  width={18}
                  height={18}
                  fill="none"
                  stroke="#b45309"
                  className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 mt-0.5 dark:stroke-[#fbbf24]"
                />
                <div className="min-w-0 space-y-1">
                  <h4 className="text-xs sm:text-[13px] font-bold text-[#78350f] dark:text-[#fde68a]">
                    Önemli Not (Veri Saklama Hakkında)
                  </h4>
                  <p className="text-[11px] sm:text-xs text-[#451a03] dark:text-[#fef3c7] leading-relaxed break-words">
                    PrepLingo Öğrenci Sürümü bağımsız bir APK dosyası değil, web tarayıcısı üzerinden çalışan web tabanlı bir uygulamadır. &apos;Defterim&apos; bölümüne kaydettiğiniz kelimeler ve çalışma verileriniz cihazınızın mevcut tarayıcı hafızasında saklanır. Tarayıcı geçmişini veya site verilerini temizlemeniz halinde &apos;Defterim&apos; listenizdeki kayıtlı kelimeler de sıfırlanacaktır.
                  </p>
                </div>
              </div>

              {/* Footer info & Dismiss (pinned at very bottom of Info content) */}
              <div className="pt-3.5 flex flex-col sm:flex-row items-center justify-between gap-2.5 border-t border-[#e2e8f0] dark:border-[#334155]">
                <div className="flex items-center gap-1.5 text-[11px] min-[420px]:text-xs sm:text-[13px] font-medium tracking-[-0.015em] text-[#334155] dark:text-[#e2e8f0] sm:whitespace-nowrap">
                  <ShieldCheck width={16} height={16} stroke="#10b981" fill="none" className="w-4 h-4 shrink-0 text-[#10b981]" />
                  <span>Kişisel verileriniz ve ilerlemeniz yalnızca cihazınızda saklanır.</span>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
                  className="legacy-btn-green shrink-0 w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-[#ffffff] font-semibold text-xs sm:text-[13px] shadow-sm transition-all cursor-pointer active:scale-95"
                >
                  Anladım
                </button>
              </div>
            </>
          ) : (
            /* FAQ View: 5 non-collapsible categories, 18 independently expandable rows */
            <div className="space-y-6">
              {FAQ_CATEGORIES.map((category) => (
                <section key={category.id} className="space-y-2.5">
                  <h4 className="px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-[#ecfdf5] to-[#f0fdfa] dark:from-[#064e3b]/70 dark:to-[#134e4a]/50 border-[1.5px] border-[#10b981] dark:border-[#34d399]/75 border-l-4 border-l-[#059669] dark:border-l-[#34d399] shadow-xs text-[15px] sm:text-base font-extrabold tracking-tight text-[#065f46] dark:text-[#6ee7b7]">
                    {category.title}
                  </h4>

                  <div className="space-y-2">
                    {category.items.map((item) => {
                      const isExpanded = Boolean(openIds[item.id]);
                      return (
                        <div
                          key={item.id}
                          className="rounded-2xl border border-[#e2e8f0] dark:border-[#334155] bg-[#f8fafc] dark:bg-[#0f172a] overflow-hidden transition-colors"
                        >
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            onClick={() => toggleQuestion(item.id)}
                            className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left text-[13.5px] sm:text-[15px] font-semibold text-[#0f172a] dark:text-[#f8fafc] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b]/70 transition-colors cursor-pointer"
                          >
                            <span className="leading-snug">{item.question}</span>
                            <ChevronDown
                              width={18}
                              height={18}
                              stroke="currentColor"
                              fill="none"
                              className={`w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0 text-[#475569] dark:text-[#94a3b8] transition-transform duration-200 ${
                                isExpanded ? 'rotate-180 text-[#059669] dark:text-[#34d399]' : ''
                              }`}
                            />
                          </button>

                          {isExpanded && (
                            <div className="px-4 pb-3.5 pt-2.5 border-t border-[#e2e8f0] dark:border-[#334155] bg-[#ffffff] dark:bg-[#1e293b]/60 text-xs sm:text-[13.5px] text-[#334155] dark:text-[#cbd5e1] leading-relaxed whitespace-pre-line break-words">
                              {renderAnswerContent(item.answer)}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
