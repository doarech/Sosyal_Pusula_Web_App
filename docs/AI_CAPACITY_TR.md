# Sosyal-Pusula — Gemini kapasitesi ve model geçişi

31 Aralık 2026'da AI Studio'daki **Gemini Project Sosyal Pusula** ücretsiz katmanında gözlenen model limitleri:

| Model | RPM | TPM | RPD |
|---|---:|---:|---:|
| Gemini 4 Hydrogen | 5 | 250.000 | 20 |
| Gemini 3.5 Flash-Lite | 15 | 250.000 | 500 |
| Gemini 3.1 Flash-Lite | 15 | 250.000 | 500 |

Karar: her üretim çağrısında Hydrogen önce tercih edilir. Günlük veya dakika kotası, sağlayıcı 429 cevabı ya da yerel kuyruk kapasitesi Hydrogen'i kullanılamaz kıldığında aynı istem ve JSON şemasıyla yalnız bir kez 3.5 Flash-Lite denenir. Kimlik doğrulama, yanlış API anahtarı, bozuk JSON ve diğer hatalar sessizce başka modele geçirilmez. Kullanıcı yanıtı korunur; iki model de doluysa kontrollü 429 ve Retry-After döner.

Sunucu ortam değişkenleri (varsayılanlar):
- AI_HYDROGEN_RPM=4 (en çok 5); AI_HYDROGEN_RPD=20 (en çok 20)
- AI_FLASH_LITE_RPM=12 (en çok 15); AI_FLASH_LITE_RPD=500 (en çok 500)
- Hydrogen: aynı anda en çok 2 üretim, 2 sırada, 18 saniye bekleme
- 3.5 Flash-Lite: aynı anda en çok 3 üretim, 16 sırada, 18 saniye bekleme
- Gerekirse her model ayrı ayrı 60 saniye geçici beklemeye alınır. Sağlayıcının günlük kota hata mesajı tanınırsa o model Pasifik saat diliminde yeni güne kadar kullanılmaz. Yerel sayaçlar da Pasifik gününe göre sıfırlanır.
- Yerel sayaç **yalnızca çalışan sunucu sürecindeki** çağrıları sayar. Başka uygulamalar, anahtarlar ve sunucu kopyaları aynı proje limitini tüketebilir; gerçek sağlayıcı 429 yanıtı otoritatiftir. Dağıtık kurulum veya yeniden başlatmalara dayanıklılık için ortak kalıcı sayaç gerekir. RPM ve RPD sınırı token (TPM) sınırını garanti etmez.

## Testler
```sh
node tests/ai-router.test.mjs
node tests/ai-capacity.test.mjs
npm run build
npm run lint
```
İlk iki test gerçek Gemini ya da gerçek kullanıcı verisi kullanmaz; bir dakikayı 60 ms olarak benzetir. 300 sıralı çağrı 20 Hydrogen ve 280 Flash-Lite ile tamamlandı. Sağlayıcı günlük kota hatası, geçici kota, kimlik doğrulama hatası, iki modelin günlük kota dolması, Pasifik gece yarısı ve ani 150 istek kontrollü bekleme testleri geçti. Ani 150 isteğin tamamı hemen tamamlanmaz. Yeniden deneme/ek iyileştirme çağrıları ve harici trafik gerçek kapasiteyi azaltabilir.

## 31 Aralık kurgusal model kalite deneyi (AI Studio Playground)
Her model aynı bağımsız test girdisi, yüksek düşünme ayarı ve kapalı web araması ile bir kez denendi. Beş tema/soru, her soruda beş seçenek, düşük/orta/yüksek üç kurgusal yetişkin profili ve her profilde yedi görev istenmiştir. Üç yanıt da parse edilebilir JSON verdi, tüm günler 1–7 ve yüksek puanda profesyonel destek önerisi mevcuttu.

| Model | Süre | Düşük/orta/yüksek örnek puan |
|---|---:|---|
| Hydrogen | 22,6 sn | 15/52/82 |
| 3.1 Flash-Lite | 12,0 sn | 10/45/85 |
| 3.5 Flash-Lite | 18,1 sn | 15/50/85 |

Hydrogen daha ayrıntılı süreli ve kişiselleştirilmiş görevler üretirken 3.1 bir öneride 15 dk kuralını aşmış ve 3.5 geçmiş görevi tekrar etmiştir. Bunlar tek örnek karşılaştırmasıdır; bilimsel ölçek doğrulaması veya uygulamanın gerçek istemleriyle uçtan uca test değildir. Uygulama şimdilik düşük düşünme ayarı kullanır; bu fark da gerçek performans testinde kontrol edilmelidir.

## Pilot öncesi
1. Ayrı test ortamında 2–3, sonra 5 ve 10 eşzamanlı kurgusal değerlendirme; hata oranı ve p50/p95 gecikme, Firebase yalıtımı.
2. 150 değerlendirme en az 300 üretim çağrısı gerektirir. 20 Hydrogen + 280 Flash-Lite teorik kapasite içinde kalır; aynı anda başlatmayın, aşamalı gruplar önerilir.
3. Çoklu sunucu için ortak dağıtık kuyruk/kota sayacı; AI uçları için sunucu tarafı Firebase kimlik doğrulaması ve kullanıcı başına sınır.
4. Google ücretsiz katmanı hassas ve kişisel veriler ve yaş/uygulama hedef kitlesi bakımından kısıtlıdır. Gerçek kullanıcı verisi gönderilmeden önce öğretmen ve uygunluk değerlendirmesi gereklidir. Bu testlerde yalnız sentetik veriler kullanılmıştır.

Kaynaklar: https://ai.google.dev/gemini-api/docs/rate-limits ; https://ai.google.dev/gemini-api/docs/troubleshooting ; https://ai.google.dev/gemini-api/terms ; https://firebase.google.com/docs/firestore/best-practices
