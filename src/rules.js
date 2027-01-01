// Sinav hatalari. Renkler ve madde numaralari MEB Ek-4 "Direksiyon Egitimi Dersi Sinav Degerlendirme Formu"ndan
// (09/01/2025'ten sonraki sinavlarda kullanilan surum) alinmistir. Kaynak baglantisi README'de.
// Form kurali: 1 kirmizi, 2 sari ya da 5 mavi sinavi bitirir. Mavi yalnizca I. Bolum'dedir (arac bilgisi sorulari, quiz.js).
// Puanlar bu sinirlari 100 uzerinden 70 baraj puaniyla ortusturmek icin simulatore ozgudur.
import { INFO } from './quiz.js';
export const LIM = { red: 1, yellow: 2, blue: 5 };
export const COST = { red: 35, yellow: 16, blue: 7 };
export const PASS = 70;
export const COLOR_TR = { red: 'Kırmızı', yellow: 'Sarı', blue: 'Mavi' };
const r = (color, ref, title, tip) => ({ color, ref, title, tip });
// ref: formdaki madde. Ayni davranis birden cok bolumde geciyorsa exam.js cagirirken o bolumun maddesini verir.
export const RULES = {
  // Kirmizi: sinavi bitirir
  belt: r('red', '1-c', 'Emniyet kemeri takmama', 'Motoru çalıştırmadan önce kemer takılır (K).'),
  nosignal: r('red', '12-c', 'Zamanında veya doğru yöne sinyal vermeme', 'Dönüş, kalkış ve yanaşmadan önce ilgili yöne sinyal verilir (Q / E).'),
  nomirror: r('red', '12-e', 'Aynalarla trafiği kontrol etmeme', 'Kalkış, dönüş ve yanaşmadan önce o taraftaki aynaya bakılır (Z / C).'),
  line: r('red', '11-a', 'Şerit çizgisi içinde kalmama', 'Orta çizginin sağında, şeridin ortasında kalın.'),
  fastturn: r('red', '12-a', 'Kavşağa yaklaşırken yavaşlamama', 'Dönüşe 2. viteste, 30 km/sa altında girin.'),
  priority: r('red', '12-d', 'Kavşakta geçiş hakkına uymama', 'Ana yoldaki, halkadaki veya karşıdan düz gelen araç beklenir.'),
  redlight: r('red', '13-a', 'Kırmızı ışık ihlali', 'Kırmızıda ön tampon durma çizgisini geçmemeli.'),
  nostop: r('red', '13-a', 'DUR levhasına uymama', 'Yol boş olsa da durma çizgisinde araç tamamen durdurulur.'),
  skipman: r('red', '13-b', 'İstenen uygulamayı yapmama', 'Komisyonun istediği yerde durup uygulamayı tamamlayın.'),
  pedestrian: r('red', '13-ç', 'Yayaya geçiş hakkı vermeme', 'Geçitte yaya varken çizginin önünde durup geçmesi beklenir.'),
  pedhit: r('red', '13-ç', 'Yayaya çarpma', 'Yaya geçidine yaklaşırken ayağınız frende hazır olsun.'),
  offroute: r('red', '13-ğ', 'Güzergâh dışına çıkma', 'Yönergeyi dinleyip erken şerit ve sinyal hazırlığı yapın.'),
  crash: r('red', '13-ı', 'Araca çarpma', 'Mesafeyi koruyun, manevrada hızı debriyaj ve frenle düşük tutun.'),
  curb: r('red', '13-ı', 'Kaldırıma çarpma', 'Dönüşe geniş girin, arka tekerin içeriden geçtiğini unutmayın.'),
  building: r('red', '13-ı', 'Yoldan çıkma', 'Araç yolun dışına çıktı.'),
  speed: r('red', '15-a', 'Azami hız sınırını aşma', 'Yerleşim yeri sınırı 50 km/sa.'),
  brakecheck: r('red', '15-c', 'Gereksiz frenle trafiği tehlikeye düşürme', 'Arkanızda araç varken sebepsiz sert fren yapmayın.'),
  cone: r('red', '5-ç', 'Koniye çarpma', 'Manevra alanında aynalardan iki tarafı da izleyin.'),
  parkentry: r('red', '5-b', 'Park alanına ikinci hakta girememe', 'Alana en fazla iki denemede girilir.'),
  parkmoves: r('red', '5-c', 'İçeride iki hamlede park edememe', 'Alana girdikten sonra en fazla iki düzeltme hamlesi yapılır.'),
  parkbad: r('red', '5-c', 'Aracı park alanına yerleştirememe', 'Araç cebin içinde ve kaldırıma paralel olmalı.'),
  bumper: r('red', '5-d', 'Tamponla kaldırım hizasını geçme', 'Geri girerken arka tampon kaldırımın üstüne taşmamalı.'),
  parkfar: r('red', '5-e', 'Kaldırıma 50 cm’den uzak park', 'Araç ile kaldırım arası en fazla 50 cm olmalı.'),
  revtouch: r('red', '7-c', 'Geri giderken şerit çizgisine dokunma', 'Aynalardan çizgiyi izleyip küçük düzeltmeler yapın.'),
  norear: r('red', '7-ç', 'Geri giderken arkayı kontrol etmeme', 'Geri giderken aynalara ya da arkaya bakılır (Z / C / B).'),
  // Sari: ikincisi sinavi bitirir
  seat: r('yellow', '1-a', 'Koltuk ayarını kontrol etmeme', 'Sürüşe hazırlıkta ilk iş koltuk ve aynalardır (O).'),
  mirrorset: r('yellow', '1-b', 'Ayna ayarını kontrol etmeme', 'Koltuktan sonra iç ve dış aynalar ayarlanır (O).'),
  crankgear: r('yellow', '2-a', 'Debriyaja basmadan viteste marşa basma', 'Vites boşta ya da debriyaj basılıyken marşa basılır.'),
  crankon: r('yellow', '2-c', 'Motor çalışırken marşa basma', 'Motor çalışır çalışmaz kontağı bırakın.'),
  handbrake: r('yellow', '3-a', 'El frenini indirmeden hareket', 'Kalkıştan hemen önce el freni indirilir (Boşluk).'),
  wronggear: r('yellow', '3-b', 'Yanlış vitesle kalkış', 'Kalkış 1. vitesle yapılır.'),
  noshoulder: r('yellow', '12-f', 'Omuz üstü bakışla kör noktaya bakmama', 'Aynadan sonra omuz üstünden bakılır (Z / C basılı tutulur).'),
  stall: r('yellow', '13-i', 'Motoru stop ettirme', 'Debriyajı kavrama noktasında bekletip gazla birlikte yavaşça bırakın.'),
  parkstop: r('yellow', '5-g', 'Parkta sık sık durup kalkma', 'Alana girerken hızı debriyajla düşük ve sabit tutun.'),
  revline: r('yellow', '7-b', 'Geri giderken aracı gezdirme', '25 metre boyunca kaldırıma paralel kalınır.'),
  grind: r('yellow', '9-a', 'Vites değiştirirken debriyaja tam basmama', 'Debriyaj sonuna kadar basılı olmalı.'),
  parklane: r('yellow', '10-c', 'Aracı şeritte ortalayamama', 'Park cebi üzerinde sürüş yapılmaz.'),
  yellowlight: r('yellow', '13-j', 'Sarı ışıkta geçme', 'Güvenle durabiliyorsanız sarıda durulur.'),
  lug: r('yellow', '15-d', 'Uygun vites ve devirde kullanmama', 'Hız düşünce vitesi küçültün.'),
  highrev: r('yellow', '17-a', 'Aracı yüksek devirde kullanma', '2500 devir civarında vites büyütün.'),
  harsh: r('yellow', '17-c', 'Ani duruş', 'Duracağınız yeri erken görüp frene kademeli basın.'),
  rollback: r('yellow', '18-d', 'Yokuşta 50 cm’den fazla geri kaydırma', 'El freni çekiliyken kavramayı bulun, motor sesi düşünce el frenini indirin.'),
  pullfar: r('yellow', '20-c', 'Kaldırıma yeterince yanaşmama', 'Araç park cebi çizgisinin içinde durmalı.'),
};
// I. Bolum: arac bilgisi (mavi)
for (const [no, title, tip] of INFO) RULES['info' + no] = r('blue', 'I/' + no, title, tip);
// Formda maddesi olmayan kotu aliskanliklar: uyarilir, puan dusmez
export const WARN = {
  badsignal: ['Sinyal açık kaldı', 'Manevra bitince sinyali kapatın.'],
  clutchride: ['Ayağınız debriyajda', 'Vites değişiminden sonra pedaldan çekin.'],
};
export function score(errors) {
  const n = { red: 0, yellow: 0, blue: 0 }; for (const e of errors) n[e.color]++;
  // Her renk formdaki gibi kendi siniriyla degerlendirilir; sinir dolmadan puan baraj altina inmez (or. 4 mavi + 1 sari = 70)
  const pass = Object.keys(LIM).every(k => n[k] < LIM[k]), raw = Math.max(0, 100 - n.red * COST.red - n.yellow * COST.yellow - n.blue * COST.blue);
  return { n, points: pass ? Math.max(PASS, raw) : raw, pass };
}
