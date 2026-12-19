# SmartPortion

Galatasaray Üniversitesi (GSÜ) yemekhanesi için 4.500 öğrencili rezervasyon ve üretim planlama prototipi.

## Çalıştırma

ZIP'i çıkarıp `dist/index.html` dosyasını tarayıcıda açın. VS Code kullanıyorsanız klasörü açıp **Tasks: Run Task → SmartPortion: Yerel sunucuyu başlat** görevini seçin. Tarayıcı adresi http://localhost:8000. Sunucuyu komut satırından açmak için `python -m http.server 8000 --bind 127.0.0.1 --directory dist` çalıştırın.

Öğrenci ekranında ertesi gün öğle servisine katılacağınızı bildirin, yemekleri ve tam veya yarım porsiyonu seçin. Yönetici ekranında beklenen katılımı, yemek bazında tam ve yarım porsiyonları, üretim tamponunu ve onaylanan planı inceleyin. Öğün sonunda gerçekleşen üretim, servis, karşılanamayan talep ve yenilebilir artık tarih bazında kaydedilebilir. Aynı tarayıcı, aynı öğün için bir rezervasyon saklar. Kaydetme, ortak üniversite veritabanı yerine bu tarayıcıda gerçekleşir.

## Veri ve model

- Dönüşümlü **örnek menüler, kampüs dönemleri ve örnek rezervasyonlar** kullanılır. Resmî GSÜ menüleri ve takvim tarihleri verilince `src/config.js` içindeki `mealOverrides` ve `calendarPeriods` güncellenebilir.
- Hava tahmini Ortaköy, İstanbul için Open-Meteo'dan öğle saatleriyle alınır. Bağlantı kurulamazsa mevsim varsayımı gösterilir.
- Çok çıktılı Ridge modeli, 4.500 kişilik kampüs varsayımıyla oluşturulan 2.192 sentetik öğün üzerinde eğitildi. Yerel kayıtlardan otomatik olarak yeniden eğitilmez. Eğitim ve test dökümü `data/evaluation.json` içindedir. Ekrandaki katılım aralığı, sentetik testteki mutlak hata dağılımının %80'lik dilimiyle hesaplanan senaryo aralığıdır. Saha güven aralığı sayılmaz.
- Porsiyon tahminleri tam ve yarım olarak ayrılır. Ana yemek gramaj tahmini için örnek tam porsiyon 180 gram kabul edilir. Yarım porsiyon, tam porsiyonun yarısıdır.
- Dört aylık pilot için rapordaki hedefler, en az iki haftalık başlangıca göre öğün başı yenilebilir atıkta %30 azalma ve porsiyon başı hammadde maliyetinde en az %10 iyileşmedir.

Düzenleme sonrası `python build.py` ile çevrimdışı dağıtımı ve ZIP'i yeniden oluşturun. Yeniden eğitim için `python -m pip install -r requirements.txt`, `python train.py` ve `python build.py` çalıştırın.
