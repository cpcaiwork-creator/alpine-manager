// Things you can buy. All makers and models are fictional.
// Lifts: speed m/s, pph people per hour, base + perM dollars, kw = kW per 100 m of rise at full load plus idle, wind limit m/s.
export const LIFTS = {
  magic: { en: 'Magic carpet', zh: '魔毯', maker: 'Lumen', model: 'Glide 60', seats: 1, speed: .8, pph: 1200, base: 1.2e5, perM: 900, min: 40, max: 320, rise: 60, grade: 26, kw: 18, idle: 8, wind: 24, life: 15, staff: 1, comfort: .7, rel: .985, look: 'belt' },
  rope: { en: 'Rope tow', zh: '拖索', maker: 'Lumen', model: 'Tow 1', seats: 1, speed: 2, pph: 700, base: 6e4, perM: 170, min: 60, max: 700, rise: 180, grade: 36, kw: 20, idle: 6, wind: 24, life: 18, staff: 1, comfort: .3, rel: .97, look: 'tow' },
  tbar: { en: 'T-bar', zh: 'T 型拖桿', maker: 'Haldorsen', model: 'Twin T', seats: 2, speed: 3, pph: 1200, base: 5.5e5, perM: 620, min: 150, max: 1600, rise: 420, grade: 48, kw: 28, idle: 15, wind: 22, life: 25, staff: 2, comfort: .35, rel: .975, look: 'tow' },
  chair2: { en: 'Two-seat chairlift', zh: '雙人吊椅', maker: 'Haldorsen', model: 'Duo 200', seats: 2, speed: 2.3, pph: 1200, base: 1.3e6, perM: 1150, min: 250, max: 1900, rise: 600, grade: 95, kw: 34, idle: 25, wind: 16, life: 30, staff: 3, comfort: .45, rel: .972, look: 'chair' },
  chair4: { en: 'Four-seat chairlift', zh: '四人吊椅', maker: 'Corvane', model: 'Quad F4', seats: 4, speed: 2.4, pph: 2200, base: 2.1e6, perM: 1800, min: 300, max: 2200, rise: 700, grade: 95, kw: 46, idle: 35, wind: 16, life: 30, staff: 4, comfort: .55, rel: .974, look: 'chair' },
  chair6: { en: 'Six-seat chairlift', zh: '六人吊椅', maker: 'Corvane', model: 'Hexa F6', seats: 6, speed: 2.6, pph: 2800, base: 3e6, perM: 2400, min: 300, max: 2200, rise: 750, grade: 95, kw: 58, idle: 45, wind: 17, life: 30, staff: 4, comfort: .6, rel: .974, look: 'chair' },
  detach: { en: 'Detachable chairlift', zh: '脫掛式高速吊椅', maker: 'Kitayama', model: 'Express 4D', seats: 4, speed: 5, pph: 2400, base: 4.6e6, perM: 2700, min: 500, max: 3500, rise: 900, grade: 95, kw: 62, idle: 70, wind: 17, life: 30, staff: 5, comfort: .8, rel: .968, look: 'chair' },
  chair8: { en: 'Eight-seat chairlift', zh: '八人高速吊椅', maker: 'Kitayama', model: 'Express 8D', seats: 8, speed: 5, pph: 4000, base: 8.2e6, perM: 3700, min: 500, max: 3500, rise: 950, grade: 95, kw: 88, idle: 95, wind: 18, life: 30, staff: 6, comfort: .9, rel: .966, look: 'chair', tech: 'ropeway' },
  gondola: { en: 'Gondola', zh: '纜車車廂', maker: 'Kitayama', model: 'Aria 10', seats: 10, speed: 6, pph: 3000, base: 9e6, perM: 4300, min: 700, max: 5200, rise: 1500, grade: 105, kw: 78, idle: 120, wind: 19, life: 30, staff: 7, comfort: 1, rel: .97, look: 'gondola', foot: 1 },
  tri: { en: 'Three-cable gondola', zh: '三索纜車', maker: 'Nordwand', model: 'Trident 28', seats: 28, speed: 7.5, pph: 4500, base: 2.6e7, perM: 11500, min: 1200, max: 7000, rise: 2200, grade: 110, kw: 110, idle: 200, wind: 29, life: 35, staff: 10, comfort: 1, rel: .982, look: 'gondola', foot: 1, tech: 'ropeway' },
  tram: { en: 'Aerial tramway', zh: '空中纜車', maker: 'Nordwand', model: 'Summit 100', seats: 100, speed: 10, pph: 1100, base: 2e7, perM: 6200, min: 800, max: 5500, rise: 2200, grade: 140, kw: 70, idle: 90, wind: 23, life: 40, staff: 8, comfort: .9, rel: .985, look: 'tram', foot: 1 },
  funi: { en: 'Mountain funicular', zh: '登山纜索鐵道', maker: 'Nordwand', model: 'Railis 200', seats: 200, speed: 10, pph: 2600, base: 1.7e7, perM: 13500, min: 500, max: 4500, rise: 1600, grade: 100, kw: 90, idle: 110, wind: 45, life: 45, staff: 8, comfort: .9, rel: .99, look: 'rail', foot: 1 },
};
// Buildings: cost $, days, w x d footprint (m), h height, staff by role, upkeep $/day, kw average load.
// kind drives the effect. n = capacity (beds, seats, cars, people per hour, beds, m³ ...). q = quality 0..1.
const B = (cat, en, zh, kind, n, cost, days, w, d, h, staff, upkeep, kw, x = {}) => ({ cat, en, zh, kind, n, cost, days, w, d, h, staff, upkeep, kw, q: .6, ...x });
export const BUILD = {
  hostel: B('stay', 'Budget hostel', '平價青年旅館', 'hotel', 80, 2.2e6, 120, 26, 14, 10, { host: 7 }, 420, 28, { q: .3, rate: 48, look: 'chalet' }),
  lodge: B('stay', 'Mountain lodge', '山間小屋', 'hotel', 90, 4.2e6, 150, 30, 16, 11, { host: 14 }, 700, 40, { q: .5, rate: 115, look: 'chalet' }),
  hotel: B('stay', 'Hotel', '飯店', 'hotel', 220, 1.5e7, 260, 46, 18, 21, { host: 48 }, 2300, 130, { q: .65, rate: 170, look: 'block' }),
  luxury: B('stay', 'Luxury hotel', '豪華飯店', 'hotel', 160, 3e7, 340, 52, 22, 20, { host: 95 }, 5200, 190, { q: .95, rate: 480, look: 'grand' }),
  skiin: B('stay', 'Ski-in ski-out hotel', '滑進滑出飯店', 'hotel', 180, 2.2e7, 300, 50, 18, 18, { host: 52 }, 3000, 140, { q: .8, rate: 290, look: 'grand', near: 'run' }),
  chalet: B('stay', 'Chalet', '木屋別墅', 'hotel', 12, 1.1e6, 100, 14, 11, 8, { host: 2 }, 120, 7, { q: .7, rate: 130, look: 'chalet' }),
  villa: B('stay', 'Private villa', '私人別墅', 'hotel', 10, 3.1e6, 140, 22, 14, 7, { host: 5 }, 330, 14, { q: .92, rate: 420, look: 'villa' }),
  apart: B('stay', 'Ski apartments', '滑雪公寓', 'hotel', 160, 9.5e6, 220, 40, 16, 17, { host: 16 }, 1100, 75, { q: .55, rate: 105, look: 'block' }),
  onsen: B('well', 'Japanese-style hot spring', '日式溫泉', 'spa', 90, 3.6e6, 130, 28, 20, 7, { host: 12 }, 900, 90, { q: .85, look: 'onsen', geo: 1 }),
  rotenburo: B('well', 'Outdoor hot spring', '露天溫泉', 'spa', 60, 1.5e6, 80, 26, 18, 4, { host: 6 }, 420, 70, { q: .8, look: 'onsen', geo: 1 }),
  geospa: B('well', 'Geothermal spa', '地熱水療', 'spa', 220, 9e6, 210, 44, 26, 10, { host: 30 }, 2100, 170, { q: .9, look: 'villa', geo: 1, tech: 'geothermal' }),
  sauna: B('well', 'Sauna', '桑拿', 'spa', 30, 4.2e5, 45, 11, 8, 5, { host: 3 }, 120, 32, { q: .65, look: 'chalet' }),
  pool: B('well', 'Swimming pool', '游泳池', 'spa', 140, 4.6e6, 160, 36, 20, 8, { host: 11 }, 950, 130, { q: .6, look: 'villa' }),
  wellness: B('well', 'Wellness center', '健康中心', 'spa', 80, 5.4e6, 170, 28, 20, 9, { host: 18 }, 1000, 80, { q: .9, look: 'villa' }),
  cafe: B('food', 'Cafe', '咖啡館', 'food', 90, 5.5e5, 50, 13, 10, 5, { host: 5 }, 110, 12, { q: .55, spend: .55, look: 'chalet' }),
  fast: B('food', 'Fast food restaurant', '速食餐廳', 'food', 260, 9e5, 60, 18, 13, 5, { host: 10 }, 190, 28, { q: .4, spend: .75, look: 'villa' }),
  mount: B('food', 'Mountain restaurant', '山間餐廳', 'food', 220, 2.1e6, 110, 24, 16, 9, { host: 17 }, 360, 38, { q: .65, spend: 1.15, look: 'chalet' }),
  fine: B('food', 'Fine dining restaurant', '高級餐廳', 'food', 45, 2.4e6, 120, 20, 14, 8, { host: 18 }, 480, 26, { q: .97, spend: 4.4, look: 'grand' }),
  scenic: B('food', 'Scenic restaurant', '景觀餐廳', 'food', 130, 3.4e6, 140, 24, 24, 8, { host: 18 }, 460, 34, { q: .85, spend: 1.9, look: 'round', view: 1 }),
  rental: B('ski', 'Equipment rental shop', '裝備租借店', 'rent', 260, 8.5e5, 50, 18, 12, 6, { front: 8 }, 150, 14, { look: 'chalet' }),
  school: B('ski', 'Ski school', '滑雪學校', 'lesson', 90, 5e5, 45, 14, 10, 5, { teach: 9, front: 1 }, 90, 8, { look: 'chalet' }),
  bschool: B('ski', 'Snowboard school', '單板學校', 'lesson', 60, 4.2e5, 45, 13, 10, 5, { teach: 7, front: 1 }, 80, 8, { look: 'villa' }),
  repair: B('ski', 'Equipment repair shop', '裝備維修店', 'repair', 120, 3.6e5, 35, 11, 9, 5, { front: 3 }, 60, 12, { look: 'chalet' }),
  locker: B('ski', 'Locker facility', '置物櫃', 'locker', 600, 2.6e5, 30, 13, 8, 4, { front: 1 }, 40, 5, { look: 'villa' }),
  ticket: B('ski', 'Ticket office', '售票處', 'ticket', 700, 4.5e5, 35, 14, 9, 5, { front: 6, admin: 1 }, 70, 7, { look: 'chalet' }),
  shop: B('ski', 'Ski shop', '滑雪用品店', 'retail', 180, 7e5, 45, 15, 11, 5, { front: 5 }, 90, 10, { look: 'villa' }),
  parking: B('infra', 'Parking lot', '停車場', 'park', 400, 1.1e6, 40, 80, 50, 1, { front: 2 }, 140, 5, { look: 'lot' }),
  shuttle: B('infra', 'Shuttle bus station', '接駁巴士站', 'bus', 900, 6.5e5, 35, 26, 12, 5, { front: 5 }, 900, 5, { look: 'canopy' }),
  rail: B('infra', 'Railway connection', '鐵路車站', 'rail', 3600, 2.8e7, 420, 90, 18, 9, { front: 14 }, 5200, 60, { look: 'station' }),
  medical: B('infra', 'Medical center', '醫療中心', 'med', 24, 2.8e6, 110, 22, 14, 7, { med: 7 }, 420, 26, { look: 'villa' }),
  patrol: B('infra', 'Ski patrol station', '巡邏站', 'patrol', 14, 4.2e5, 40, 11, 9, 5, { patrol: 7 }, 60, 6, { look: 'chalet' }),
  weather: B('infra', 'Weather station', '氣象站', 'wx', 1, 1.6e5, 20, 6, 6, 9, { admin: 1 }, 30, 1, { look: 'mast' }),
  reservoir: B('infra', 'Water reservoir', '蓄水池', 'water', 60000, 2.4e6, 90, 90, 60, 1, {}, 60, 0, { look: 'lake' }),
  powerst: B('infra', 'Power substation', '變電站', 'power', 6000, 1.9e6, 80, 20, 16, 5, { tech: 1 }, 120, 0, { look: 'plant' }),
  solar: B('infra', 'Solar field', '太陽能場', 'solar', 900, 1.3e6, 50, 70, 40, 3, {}, 60, 0, { look: 'panels' }),
  pump: B('infra', 'Pumping station', '抽水站', 'pump', 420, 8.5e5, 50, 14, 10, 5, { snow: 2 }, 70, 0, { look: 'plant' }),
  garage: B('infra', 'Maintenance garage', '維修車庫', 'garage', 8, 1.2e6, 70, 28, 16, 7, { tech: 5 }, 140, 14, { look: 'plant' }),
  storage: B('infra', 'Snow storage depot', '儲雪場', 'store', 30000, 7e5, 40, 60, 40, 8, { snow: 1 }, 60, 2, { look: 'heap' }),
  dome: B('infra', 'Indoor snow hall', '室內滑雪館', 'dome', 1100, 4.8e7, 420, 260, 60, 46, { lift: 10, host: 22, front: 10, patrol: 4, tech: 6 }, 6500, 900, { q: .55, look: 'dome', maxSlope: 30 }),
  hike: B('summer', 'Hiking trail hub', '健行步道', 'summer', 400, 1.8e5, 25, 9, 7, 4, { host: 1 }, 30, 0, { q: .5, spend: .1, look: 'chalet' }),
  bike: B('summer', 'Mountain bike trails', '登山車道', 'summer', 300, 7.5e5, 55, 14, 10, 5, { host: 5 }, 110, 3, { q: .7, spend: 1.1, look: 'villa' }),
  camp: B('summer', 'Camping area', '露營區', 'summer', 160, 4.5e5, 35, 60, 40, 3, { host: 3 }, 60, 3, { q: .5, spend: .9, look: 'tents' }),
  deck: B('summer', 'Observation deck', '觀景台', 'summer', 350, 9.5e5, 60, 14, 14, 5, { host: 2 }, 50, 2, { q: .8, spend: .4, look: 'deck', winter: 1, view: 1 }),
  coaster: B('summer', 'Mountain coaster', '高山滑車', 'summer', 420, 4.2e6, 130, 34, 22, 9, { host: 7, tech: 1 }, 260, 45, { q: .95, spend: 1, look: 'coaster', winter: 1 }),
  scenicg: B('summer', 'Scenic gondola lounge', '觀光纜車站', 'summer', 500, 1.4e6, 60, 20, 14, 7, { host: 6 }, 150, 12, { q: .85, spend: .9, look: 'round', winter: 1, needs: 'foot' }),
};
export const BCATS = { stay: ['Accommodation', '住宿'], well: ['Wellness', '溫泉休閒'], food: ['Food', '餐飲'], ski: ['Ski services', '滑雪服務'], infra: ['Infrastructure', '基礎設施'], summer: ['Summer', '夏季設施'] };
export const GEAR = { // owned equipment that is not placed on the map. start = warmest wet-bulb that works, °C
  fan: { en: 'Fan snow gun', zh: '風扇式造雪機', cost: 42000, life: 12, kw: 24, start: -2.2, rate: 6.5, max: 48, maker: 'Hibari', model: 'Fan 9' },
  lance: { en: 'Snow lance', zh: '造雪槍桿', cost: 9500, life: 12, kw: 5, start: -4, rate: 3.2, max: 22, maker: 'Hibari', model: 'Lance 3' },
  cannon: { en: 'All-weather snow cannon', zh: '全天候造雪砲', cost: 480000, life: 15, kw: 310, start: 9, rate: 1.2, max: 11, maker: 'Fjellsno', model: 'Polar X', tech: 'allweather' },
  groomer: { en: 'Snow groomer', zh: '壓雪車', cost: 390000, life: 8, ha: 5.5, fuel: 24, maker: 'Brekken', model: 'Alpin 400' },
};
export const TECH = {
  lowenergy: { en: 'Efficient drives', zh: '節能驅動', cost: 9e5, days: 40, fx: ['Lifts use 18% less electricity', '纜車用電減少 18%'] },
  ropeway: { en: 'Advanced ropeways', zh: '先進索道', cost: 2.2e6, days: 60, fx: ['Unlocks eight-seat chairs and three-cable gondolas', '解鎖八人吊椅與三索纜車'] },
  predict: { en: 'Predictive maintenance', zh: '預測性維修', cost: 1.4e6, days: 50, fx: ['Lift breakdowns fall by 45%', '纜車故障減少 45%'] },
  nucleate: { en: 'Better snow nucleation', zh: '高效造雪核', cost: 1.1e6, days: 45, fx: ['Snow guns make 25% more snow', '造雪量增加 25%'] },
  allweather: { en: 'All-weather snow', zh: '全天候造雪', cost: 3.2e6, days: 80, fx: ['Unlocks cannons that work above freezing', '解鎖可在零度以上運作的造雪砲'], after: 'nucleate' },
  gps: { en: 'Satellite grooming', zh: '衛星定位壓雪', cost: 8e5, days: 35, fx: ['Groomers cover 30% more ground', '壓雪面積增加 30%'] },
  gate: { en: 'Smart ticket gates', zh: '智慧票閘', cost: 7e5, days: 30, fx: ['Ticket offices serve 60% more people', '售票效率增加 60%'] },
  queue: { en: 'Live queue app', zh: '即時排隊 App', cost: 1.2e6, days: 45, fx: ['Guests spread out better between lifts', '遊客更平均分散至各纜車'] },
  geothermal: { en: 'Geothermal wells', zh: '地熱井', cost: 1.9e6, days: 60, fx: ['Unlocks geothermal spas; hot springs use 60% less power', '解鎖地熱水療；溫泉用電減少 60%'] },
  heat: { en: 'Heat recovery', zh: '熱回收', cost: 1.3e6, days: 50, fx: ['Buildings use 22% less electricity', '建物用電減少 22%'] },
  avalanche: { en: 'Avalanche control', zh: '雪崩防治', cost: 1.6e6, days: 55, fx: ['Steep runs stay open in heavier snowfall', '大雪時陡坡仍可開放'] },
  yield: { en: 'Dynamic pricing', zh: '動態定價', cost: 1.5e6, days: 50, fx: ['Hotels earn 8% more per room', '每間客房收入增加 8%'] },
};
export const CAMPAIGN = { // cost per day, reach by market
  local: { en: 'Local radio and posters', zh: '在地廣播與海報', cost: 2500, day: .2, tour: 0, intl: 0, brand: .02 },
  national: { en: 'National television', zh: '全國電視廣告', cost: 14000, day: .16, tour: .24, intl: 0, brand: .06 },
  social: { en: 'Social media', zh: '社群媒體', cost: 5200, day: .1, tour: .11, intl: .07, brand: .05 },
  world: { en: 'International travel fairs', zh: '國際旅展', cost: 16000, day: 0, tour: .06, intl: .32, brand: .08 },
  luxury: { en: 'Luxury magazines', zh: '精品雜誌', cost: 9000, day: 0, tour: .03, intl: .1, lux: .4, brand: .05 },
};
export const EVENTS = { // need: minimum advanced run length m, beds, reputation
  night: { en: 'Night torch descent', zh: '夜間火炬滑降', cost: 6e4, income: 3.5e4, crowd: 500, rep: .6, need: { run: 500, beds: 0, rep: 0 } },
  junior: { en: 'Junior cup', zh: '青少年盃', cost: 1.4e5, income: 1.1e5, crowd: 900, rep: 1, need: { run: 700, beds: 50, rep: 25 } },
  national: { en: 'National championship', zh: '全國錦標賽', cost: 9e5, income: 9.5e5, crowd: 3500, rep: 2.4, need: { run: 1200, beds: 200, rep: 45 } },
  world: { en: 'International Alpine Series race', zh: '國際高山系列賽', cost: 4.5e6, income: 5.6e6, crowd: 9000, rep: 5, need: { run: 1800, beds: 600, rep: 65 } },
};
export const PARTNER = {
  rail: { en: 'Rail operator', zh: '鐵路公司', fee: 900, day: .08, tour: .05, intl: 0 }, air: { en: 'Airline', zh: '航空公司', fee: 3200, day: 0, tour: .05, intl: .22 },
  agency: { en: 'Tour agencies', zh: '旅行社', fee: 1600, day: 0, tour: .13, intl: .1 }, card: { en: 'Bank card offers', zh: '信用卡優惠', fee: 1200, day: .07, tour: .04, intl: .04 },
};
