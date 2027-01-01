# Direksiyon Sınavı Simülatörü

MEB B sınıfı direksiyon sınavı mantığında, tarayıcıda çalışan 3B sürüş simülasyonu.

**Oyna:** https://mustafayaya.github.io/drivingcourse/ (klavyeli bilgisayar gerekir)

## Çalıştırma

```bash
python3 serve.py
```

Sonra http://localhost:5173 adresini açın. Kurulum ve derleme yok. Three.js ve yazı tipi CDN'den geldiği için internet gerekir.

## Yapı

| Dosya | İçerik |
| --- | --- |
| `src/map.js` | Şehir planı, kavşaklar, ışık süreleri, yokuş, sınav güzergâhı |
| `src/vehicle.js` | Motor, debriyaj, vites, fren ve direksiyon fiziği |
| `src/input.js` | Tuşlardan pedala ve direksiyona geçiş |
| `src/rules.js` | Hata listesi, renkleri ve puanları |
| `src/exam.js` | Sınav akışı ve hata tespiti |
| `src/quiz.js` | I. Bölüm: araç bilgisi soruları, bakış açıları, gösterilen parçalar |
| `src/traffic.js` | Trafikteki araçlar ve yayalar |
| `src/world.js`, `src/textures.js`, `src/geo.js` | Şehrin grafikleri |
| `src/body.js`, `src/cabin.js`, `src/bays.js` | Araç modeli: dış gövde ve jantlar; kabin; motor bölmesi, bagaj ve avadanlık |
| `src/surf.js`, `src/carmat.js`, `src/parts.js` | Modelin yüzey araçları, malzemeleri, ortak küçük parçaları |
| `src/car.js` | Sınav aracı, aynalar, trafikteki ve park hâlindeki araçlar |
| `src/ui.js`, `src/audio.js`, `src/main.js` | Arayüz, ses, ana döngü |
| `src/dev.js` | Test sürücüsü |

## Puanlama

Hata renkleri ve madde numaraları MEB'in 09/01/2025'ten sonraki sınavlarda kullanılan [Ek-4 formundan](https://ookgm.meb.gov.tr/meb_iys_dosyalar/2024_12/10103638_direksiyonegitimdersisinavdegerlendirmeformuek4.pdf) alındı ([duyuru](https://ookgm.meb.gov.tr/www/09012025-tarihinden-sonra-yapilacak-direksiyon-egitim-dersi-uygulama-sinavlarinda-kulllanilacak-milli-egitim-bakanligi-ozel-motorlu-tasit-suruculeri-kursu-yonetmeligi-ekinde-yer-alan-yeni-ek-3-ve-ek-4-direksiyon-egitimi-degerlendirme-formlari/icerik/2107)). Liste `src/rules.js` içinde, tespit `src/exam.js` içindedir.

Formda 1 kırmızı, 2 sarı veya 5 mavi hata sınavı bitirir. Formda puan yoktur: 100 puan ve 70 barajı bu sınırlara denk gelecek şekilde simülatör için tasarlandı (kırmızı 35, sarı 16, mavi 7). Her renk kendi sınırıyla değerlendirilir: 4 mavi ve 1 sarı sınavı bitirmez, bu yüzden sınır dolmadan puan 70'in altına inmez.

**I. Bölüm:** sürüşten önce formun 1–16. maddeleri sırayla sorulur. Aday parçayı aracın üzerinde tıklayarak gösterir. Bir maddenin herhangi bir adımında yanlış gösterirse o maddeden bir mavi hata alır. 17. madde otomatik vitesli, 18–20 elektrikli araçlar içindir, sorulmaz. Form kaç maddenin sorulacağını belirtmiyor; burada hepsi sorulur. Yağ ve hararet göstergesinin tehlike durumu ile vites sayısı şıklıdır; şıklar ve ipuçları formda yoktur, simülatör için yazıldı. Antrenmanda sorular atlanabilir.

**Formda ölçüsü verilmeyen, burada seçilen eşikler:** hız 55 km/sa üstü, dönüşe giriş 34 km/sa üstü, orta çizgiyi 17 cm aşma, geri giderken 45 cm gezdirme, parkta 4. gereksiz duruş.

**Yorumla eşleştirilenler:** yokuşta ya da geri gidiş alanında durmama 13-b, park cebi üzerinde sürüş 10-c, yanaşıp durma 20-a / 20-b / 20-c sayılır. Açık unutulan sinyal ve ayağı debriyajda tutma formda olmadığı için yalnızca uyarıdır.

**Henüz olmayanlar:** 4 dar alanda geri dönüş, 8 geri giderken sağa (L) dönüş, 14 sollama, 19 ani fren, gece sürüşü maddeleri, 13-g takip mesafesi, 15-b geçide yaklaşırken yavaşlama.

## Test

`http://localhost:5173/?dev` sayfasının konsolunda `runPilot()` bütün parkuru tuşlarla sürer ve hataları döndürür (araç bilgisi sorularını atlar). Beklenen sonuç: `state: "result"`, boş `log`.
