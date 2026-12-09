# Sosyal Pusula

Sosyal Pusula, haftalık sosyal denge değerlendirmeleri, 7 günlük uygulanabilir mikro-adımlar ve dijital denge analizleri sunan tam kapsamlı bir **React + TypeScript + Tailwind CSS + Express** web uygulamasıdır.

## Özellikler

- **Dinamik Haftalık Değerlendirme**: Sunucu taraflı Gemini API (`/api/ai/questions` ve `/api/ai/evaluate`) aracılığıyla her ölçümde 5 özgün soru oluşturur, çoktan seçmeli veya serbest metin yanıtları alır ve yalnızlık/sosyal denge skorunu (0–100) hesaplar.
- **7 Günlük Mikro-Adım Planı**: Değerlendirme skoruna ve hafta sonu anket geri bildirimlerine göre uyarlanan 7 günlük görev planı (`/api/ai/weekly-plan`), günlük tamamlama ve deneyim notları.
- **İstatistikler & Dijital Denge**: Zaman aralığı filtresi (`Son 4 Hafta`, `Son 8 Hafta`, `Tümü`), yalnızlık skoru eğilimi, seviye dağılımı, kategori ve gün tutarlılığı grafikleri, ekran süresi karşılaştırması ve Pearson `r` korelasyon analizi.
- **4 Marka Teması & Karanlık Mod**: Zeytin Yeşili, Bronz & Altın, Siyah & Metal ve Lacivert & Mavi renk paletleri ile açık/karanlık mod desteği.
- **Yerel Gizlilik**: Tüm ölçüm geçmişi, haftalık planlar ve notlar tarayıcı içinde `localStorage` üzerinde saklanır.

## Geliştirme ve Çalıştırma

```bash
npm install
npm run dev
```

Uygulama `http://localhost:3000` adresinde çalışır. Üretim derlemesi için:

```bash
npm run build
npm start
```

Gerekli ortam değişkenleri için `.env.example` dosyasına bakın (`GEMINI_API_KEY`).
