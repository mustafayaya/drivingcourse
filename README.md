# Minik Sürücü

6-8 yaş (1. ve 2. sınıf) için, tarayıcıda çalışan basit ve sesli bir 3B sürüş oyunu. Amaç sınava hazırlamak değil, trafikte doğru davranışı erken yaşta öğretmek.

**Oyna:** https://mustafayaya.github.io/drivingcourse/ (bilgisayar, tablet veya telefon)

## Dersler

| Ders | Çocuk ne öğrenir |
| --- | --- |
| 1. Arabayı tanı | Direksiyon, gaz, fren, tekerlek, ayna, far ve motor ne işe yarar |
| 2. Git ve dur | Önce kemer, sonra gaz; fren ile istenen yerde durmak |
| 3. Şeridinde git | Kendi şeridinde kalarak yıldız toplamak |
| 4. Trafik ışığı | Kırmızıda durmak, sarıda yavaşlamak, yeşilde yola bakıp geçmek |
| 5. Yaya geçidi | Yayaya yol vermek |
| 6. Sinyal ver, dön | Dönmeden önce sinyal, DUR levhasında durup iki yana bakmak |
| 7. Park et | Kenara yanaşmak, durunca motoru kapatmak |
| 8. Şehir turu | Öğrenilenlerin hepsi bir arada |

Bütün dersler açıktır. Her ders 1-3 yıldız verir, puan düşmez. Çocuk bir kuralı kaçırırsa araba kendiliğinden durur ve nedeni kısa bir cümleyle anlatılır. Yıldızlar yalnızca kullanılan tarayıcıda saklanır.

## Kumanda

| İş | Klavye | Ekran |
| --- | --- | --- |
| Gaz / fren | ↑ / ↓ (veya boşluk) | Yeşil / kırmızı pedal |
| Sağa / sola | → / ← | Ok düğmeleri |
| Sinyal | Q / E | Turuncu oklar |
| Kemer / motoru kapat | Enter | Ortadaki sarı düğme |
| Kamera / mola | C / Esc | Sağ üstteki düğmeler |

Vites otomatiktir, hız sınırlıdır ve şerit desteği vardır. Basılacak düğme ekranda parlar. Yönergeler cihazın Türkçe sesiyle okunur; cihazda Türkçe ses yoksa yalnızca yazı ve simge görünür.

## Çalıştırma

```bash
python3 serve.py
```

Sonra http://localhost:5173 adresini açın. Kurulum ve derleme yok. Three.js ve yazı tipi CDN'den geldiği için internet gerekir.

## Yapı

| Dosya | İçerik |
| --- | --- |
| `src/lessons.js` | Dersler, yönergeler, öğretmen freni, yıldızlar |
| `src/quiz.js` | "Arabayı tanı" dersi |
| `src/guide.js` | Yoldaki mavi oklar, durma alanları, yıldızlar |
| `src/vehicle.js`, `src/input.js` | Otomatik vitesli araç; tuş ve dokunma |
| `src/map.js`, `src/traffic.js` | Şehir planı, ışıklar, güzergâhlar; araçlar ve yayalar |
| `src/world.js`, `src/textures.js`, `src/geo.js` | Şehrin grafikleri |
| `src/body.js`, `src/cabin.js`, `src/bays.js` | Araç modeli: dış gövde; kabin; motor bölmesi ve bagaj |
| `src/surf.js`, `src/carmat.js`, `src/parts.js`, `src/car.js` | Modelin yüzey araçları, malzemeleri, parçaları; aynalar ve diğer arabalar |
| `src/ui.js`, `src/navmap.js`, `src/audio.js`, `src/main.js` | Arayüz, konsoldaki harita, ses, ana döngü |
| `src/dev.js` | Sanal çocuklarla test |

## Test

`http://localhost:5173/?dev` sayfasının konsolunda `runKid('tur', 'iyi')` bir dersi baştan sona sürer. İkinci değer sanal çocuğun huyudur: `iyi` söyleneni yapar, `hizli` hep gaza basar, `dalgin` rastgele de basar. Beklenen: `state: "result"`, `red: 0` ve `car`, `ped`, `parked` değerlerinin 0'dan büyük olması.

MEB direksiyon sınavı mantığındaki eski sürüm depo geçmişinde `f411a9f` kaydındadır.
