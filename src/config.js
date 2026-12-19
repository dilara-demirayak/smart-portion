// Kuruma ait bilgiler geldiğinde yalnızca bu dosyayı güncelleyin.
window.SMART_PORTION_CONFIG = {
  capacity: 4500,
  location: { label: 'Ortaköy, İstanbul', latitude: 41.045, longitude: 29.020 },
  fullMainGrams: 180,
  halfPortionRatio: 0.5,
  calendarPeriods: [], // Kampüse özel etkinlik ve tatiller.
  // Kampüs geneli dönem varsayımları. Oranlar 0–1 aralığında.
  campusPeriods: [
    { from: '01-05', to: '01-20', exam: .55, recess: 0 },
    { from: '02-01', to: '02-10', exam: 0, recess: .60 },
    { from: '04-12', to: '04-20', exam: .35, recess: 0 },
    { from: '06-05', to: '06-20', exam: .55, recess: 0 },
    { from: '07-01', to: '08-31', exam: 0, recess: .75 },
    { from: '11-12', to: '11-25', exam: .35, recess: 0 },
    { from: '12-01', to: '12-15', exam: .15, recess: 0 },
  ],
  mealOverrides: {}, // Örn. '2026-12-03': 'chicken'
  menus: [
    { id: 'chicken', primary: 'Fırında tavuk', alternative: 'Sebzeli türlü', soup: 'Mercimek çorbası', side: 'Bulgur pilavı', emoji: '🍗' },
    { id: 'kofte', primary: 'Izgara köfte', alternative: 'Zeytinyağlı taze fasulye', soup: 'Ezogelin çorbası', side: 'Pirinç pilavı', emoji: '🍽️' },
    { id: 'legumes', primary: 'Nohut yemeği', alternative: 'Fırında sebze', soup: 'Domates çorbası', side: 'Bulgur pilavı', emoji: '🥘' },
    { id: 'vegetable', primary: 'Ispanak yemeği', alternative: 'Peynirli makarna', soup: 'Yayla çorbası', side: 'Fırında patates', emoji: '🥬' },
    { id: 'fish', primary: 'Fırında balık', alternative: 'Sebzeli makarna', soup: 'Tarhana çorbası', side: 'Patates salatası', emoji: '🐟' },
    { id: 'pasta', primary: 'Tavuklu makarna', alternative: 'Sebzeli erişte', soup: 'Mercimek çorbası', side: 'Mevsim salatası', emoji: '🍝' },
  ],
};
