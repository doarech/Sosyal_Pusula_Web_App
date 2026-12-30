# Eşzamanlı kullanıcı kapasitesi — test ve yapılandırma

Bu değişiklik kişiselleştirmeyi, skor hesaplarını ve Firebase veri şemasını değiştirmez. AI çağrılarının tamamı ortak bir süreç içi kapıdan geçer. Kapasite pilotunda varsayılan model mevcut yedek model Gemini 3.1 Flash-Lite'tır; kalite karşılaştırması henüz yapılmamıştır. Varsayılan 10 çağrı/dakika, en çok 3 eşzamanlı üretim, 16 bekleyen çağrı, 25 saniye sıra bekleme. Değerler AI Studio'da projenin gerçek model kotaları görüldükten sonra ayarlanmalıdır. Bu varsayılanlar Google'ın garanti ettiği kota değildir.

Ortam değişkenleri (sunucu):
- AI_PRIMARY_MODEL (varsayılan gemini-3.1-flash-lite; alternatif gemini-4-hydrogen)
- AI_REQUESTS_PER_MINUTE (Flash-Lite varsayılanı 10, Hydrogen varsayılanı 4; toplam çağrı bütçesi)
- AI_MAX_CONCURRENT (varsayılan 3)
- AI_QUEUE_LIMIT (varsayılan 16)

Kuyruk dolarsa veya bekleme süresi aşılırsa HTTP 429 ve Retry-After döndürülür. Gemini 429 döndürürse 60 saniyelik süreç içi bekleme devreye girer. SDK içi tekrarlar kapatılmıştır; geçici 503/boş veya bozuk yanıt için aynı modele en fazla bir yeniden deneme yapılır. Kullanıcıya başka bir kullanıcının sonucu veya uydurma bir değerlendirme verilmez.

## Test
```sh
node tests/ai-capacity.test.mjs
npm run lint
npm run build
```

İlk komut gerçek Gemini çağrısı yapmaz. 60 ms'yi bir dakika olarak kabul eden sahte servis ve 10 çağrı/dakika benzetimi kullanır. 10/50/150 ani çağrıda önceki kontrolsüz davranışı yeni sınırlayıcıyla karşılaştırır; 429 sonrasında yeniden açılmayı ve iki aşamadan oluşan 150 sentetik kullanıcıyı sırayla deneyerek 300 model çağrısının tamamlanmasını doğrular. Sonuçlar yerel zamanlayıcıya göre küçük fark gösterebilir. Canlı model kapasitesi veya Firebase uçtan uca performansı için kanıt değildir.

## Pilot öncesi
1. AI Studio > Rate limits ekranından ilgili projenin her iki model için RPM, TPM, RPD değerlerini ve ücretsiz/ücretli katmanı kontrol et. 150 ilk değerlendirme normalde en az 300 üretim çağrısıdır; soru/plan iyileştirme nedeniyle daha fazlası olabilir.
2. Üretim hesabını kullanmadan, ayrı test Firebase projesi ve yalnızca kurgusal verilerle uçtan uca pilot yap. Önce 2–3 kullanıcı, sonra 5 ve 10 kullanıcı; 429 oranı, p50/p95 süre, başarılı plan yüzdesi ve kullanıcı verisi yalıtımını ölç. Testler için gerçek katılımcı verisi kullanma.
3. 10 RPM ile 300 çağrı en az yaklaşık 30 dakika gerektirir (refinement, token sınırı ve servis gecikmesi hariç). Sınıfın tümünü aynı anda başlatmak yerine aşamalı başlat. Gerçek RPD 300'den küçükse aynı gün 150 ilk değerlendirme tamamlanamaz.
4. Çoklu sunucu kopyası için tek süreç içi sınırlayıcı yetmez; ortak dağıtık kuyruk ve kota sayacı gerekir. Ayrıca AI uçlarına sunucu tarafı Firebase kimlik doğrulaması ve kullanıcı başına sınır eklenmesi gerekir. Önce gerçek çıkış ortamı ve kimlik doğrulama akışı belirlenmeli; bu dal bu ayrı değişikliği kapsamıyor.
5. Google'ın ücretsiz katman koşulları hassas veya kişisel verilerin gönderilmesini yasaklar; API ve uygulama hedef kitlesi için yaş koşulu da vardır. Bu nedenle yalnız sentetik verilerle doğrulama yapılmalı, uygunluk sağlanmadan gerçek kullanıcıya açılmamalıdır: https://ai.google.dev/gemini-api/terms

Kaynaklar: https://ai.google.dev/gemini-api/docs/rate-limits ; https://ai.google.dev/gemini-api/docs/troubleshooting ; https://firebase.google.com/docs/firestore/best-practices
