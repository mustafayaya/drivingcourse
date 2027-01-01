# Minik Sürücü

6-8 yaş (1. ve 2. sınıf) için, tarayıcıda çalışan basit, sesli ve puanlı bir 3B sürüş oyunu. Amaç sınava hazırlamak değil, trafikte doğru davranışı sürerken öğretmek.

**Oyna:** https://mustafayaya.github.io/drivingcourse/ (bilgisayar, tablet veya telefon)

## Serbest sürüş

"Sürmeye başla" düğmesi çocuğu doğrudan yola çıkarır: kemer takılı, motor çalışır. 100 puanla başlanır, her kavşakta yolu çocuk seçer, 1 km sonra tur biter. Puan sıfırlanırsa tur erken biter. En iyi puan tarayıcıda saklanır.

| Hata | Puan |
| --- | --- |
| Araca çarpmak | −25 |
| Kırmızıda geçmek, yayaya yol vermemek | −20 |
| DUR levhasında durmamak, yol vermemek, orta çizgiyi geçmek, öndeki araca çok yaklaşmak | −10 |
| Sinyalsiz dönmek, hız sınırını (50) aşmak | −5 |

Puanlar oyun için seçildi, resmî bir listeden alınmadı. Her kesintide doğrusu kısa bir cümleyle söylenir. Yaya geçerken araba gerekirse kendi kendine durur.

## Alıştırma dersleri

İsteyen için menüde yedi kısa ders de durur: Git ve dur, Şeridinde git, Trafik ışığı, Yaya geçidi, Sinyal ver ve dön, Park et, Şehir turu. Derslerde puan düşmez, 1-3 yıldız verilir.

## Kumanda

| İş | Klavye | Ekran |
| --- | --- | --- |
| Gaz / fren | ↑ / ↓ veya W / S (fren için boşluk da olur) | Yeşil / kırmızı pedal |
| Sağa / sola | → / ← veya D / A | Ok düğmeleri |
| Sinyal | Q / E | Turuncu oklar |
| Kemer / motoru kapat (derslerde) | K / M veya Enter | Ortadaki sarı düğme |
| Kamera / mola | C / Esc | Sağ üstteki düğmeler |

Vites otomatiktir; araba yola paralel gider, oklar şerit içinde kaydırır. Dönmek için sinyal verilir ya da kavşakta ok basılı tutulur. Yönergeler cihazın Türkçe sesiyle okunur; cihazda Türkçe ses yoksa yalnızca yazı ve simge görünür.

## Çalıştırma

```bash
python3 serve.py
```

Sonra http://localhost:5173 adresini açın. Kurulum ve derleme yok. Three.js ve yazı tipi CDN'den geldiği için internet gerekir.

## Yapı

| Dosya | İçerik |
| --- | --- |
| `src/drive.js` | Serbest sürüş: yol seçimi, kurallar, puanlar, acil fren |
| `src/lessons.js` | Alıştırma dersleri |
| `src/guide.js` | Yoldaki mavi oklar, durma alanları, yıldızlar |
| `src/vehicle.js`, `src/input.js` | Otomatik vitesli araç; tuş ve dokunma |
| `src/map.js`, `src/traffic.js` | Şehir planı, ışıklar, güzergâhlar; araçlar ve yayalar |
| `src/toon.js` | Çizgi film tarzı karakterler: menüdeki çocuk, yan koltuktaki şapkalı arkadaş, yayalar |
| `src/world.js`, `src/textures.js`, `src/geo.js` | Şehrin grafikleri |
| `src/body.js`, `src/cabin.js`, `src/bays.js` | Araç modeli: dış gövde; kabin; motor bölmesi ve bagaj |
| `src/surf.js`, `src/carmat.js`, `src/parts.js`, `src/car.js` | Modelin yüzey araçları, malzemeleri, parçaları; aynalar ve diğer arabalar |
| `src/ui.js`, `src/navmap.js`, `src/audio.js`, `src/main.js` | Arayüz, konsoldaki harita, ses, ana döngü |
| `src/dev.js` | Sanal çocuklarla test |

## Test

`runDrive('kurallı', 1)` serbest turu baştan sona sürer ve puan kayıplarını yazar. Diğer sürücüler: `gaz` (hep gaza basar), `oksuz` (sinyalsiz döner), `zikzak` (şeritte durmaz). `batch([['kurallı', 30]])` çok sayıda turu özetler, sonuç `REP` içindedir. Kurallı sürücüden beklenen 100 puandır.

`http://localhost:5173/?dev` sayfasının konsolunda `runKid('tur', 'iyi')` bir dersi baştan sona sürer. İkinci değer sanal çocuğun huyudur: `iyi` söyleneni yapar, `hizli` hep gaza basar, `dalgin` rastgele de basar. Beklenen: `state: "result"`, `red: 0` ve `car`, `ped`, `parked` değerlerinin 0'dan büyük olması.

MEB direksiyon sınavı mantığındaki eski sürüm depo geçmişinde `f411a9f` kaydındadır.
