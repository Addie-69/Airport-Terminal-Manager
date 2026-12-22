import { AircraftTypeId, TimeOfDayId, WeatherId } from './apronSimulation';

export type CountryId = 'INDIA' | 'CHINA' | 'IRAN' | 'IRAQ' | 'PAKISTAN';

export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';

export type ClimateProfile =
  | 'continental_cold'
  | 'monsoon_hot'
  | 'coastal_humid'
  | 'highland_cold'
  | 'arid_desert';

export interface AirportArchitecturePalette {
  earthColor: number;
  hillColor: number;
  roofColor: number;
  facadeAccentColor: number;
  towerTint: number;
  signBgHex: string;
  signTextHex: string;
  signAccentHex: string;
  mountainScale: number;
}

export interface AirportDefinition {
  id: string;
  kind: 'airport';
  country: CountryId;
  city: string;
  iata: string;
  icao: string;
  fictionalName: string;
  terminalBannerPrimary: string;
  terminalBannerSecondary: string;
  runwayLabel: string;
  mapX: number; // 0..100 SVG coordinate
  mapY: number; // 0..100 SVG coordinate
  climate: ClimateProfile;
  winterTempC: number;
  summerTempC: number;
  snowCapable: boolean;
  unlockXp: number;
  unlockCost: number;
  travelMinutesFromBeijing: number;
  contractMultiplier: number;
  flightPrefix: string;
  fictionalAirlines: Array<{
    code: string;
    name: string;
    localName: string;
    accentColor: string;
  }>;
  preferredAircraft: AircraftTypeId[];
  palette: AirportArchitecturePalette;
  nearbyRoadDestinations?: string[];
}

export interface RoadDestinationDefinition {
  id: string;
  kind: 'road_destination';
  country: CountryId;
  city: string;
  displayName: string;
  nearestAirportId: string;
  roadDistanceKm: number;
  roadDurationMin: number;
  highwayName: string;
  mapX: number;
  mapY: number;
  description: string;
  shuttleMissionReward: number;
  shuttleMissionXp: number;
}

export type MapDestination = AirportDefinition | RoadDestinationDefinition;

export const COUNTRY_UNLOCK_ORDER: CountryId[] = [
  'INDIA',
  'PAKISTAN',
  'IRAQ',
  'IRAN',
  'CHINA',
];

export const GLOBAL_COUNTRIES: CountryId[] = [...COUNTRY_UNLOCK_ORDER];

export const COUNTRY_META: Record<
  CountryId,
  { label: string; regionNote: string; badgeColor: string }
> = {
  INDIA: { label: 'India', regionNote: 'South Asia Corridor', badgeColor: '#f97316' },
  CHINA: { label: 'China', regionNote: 'East Asia Hub Network', badgeColor: '#ef4444' },
  IRAN: { label: 'Iran', regionNote: 'Persian Plateau Hubs', badgeColor: '#10b981' },
  IRAQ: { label: 'Iraq', regionNote: 'Mesopotamia & Overland Link', badgeColor: '#38bdf8' },
  PAKISTAN: { label: 'Pakistan', regionNote: 'Indus Valley Network', badgeColor: '#22c55e' },
};

export const MAP_DESTINATIONS: MapDestination[] = [
  // INDIA
  {
    id: 'delhi',
    kind: 'airport',
    country: 'INDIA',
    city: 'Delhi',
    iata: 'DEL',
    icao: 'VIDX',
    fictionalName: 'Delhi Yamuna International',
    terminalBannerPrimary: 'दिल्ली यमुना अंतरराष्ट्रीय हवाई अड्डा · T3',
    terminalBannerSecondary: 'DELHI YAMUNA INTL · TERMINAL 3',
    runwayLabel: '28 / 10',
    mapX: 50,
    mapY: 48,
    climate: 'monsoon_hot',
    winterTempC: 11,
    summerTempC: 37,
    snowCapable: false,
    unlockXp: 0,
    unlockCost: 0,
    travelMinutesFromBeijing: 340,
    contractMultiplier: 1.15,
    flightPrefix: 'DY',
    fictionalAirlines: [
      { code: 'DY', name: 'Deccan Sky', localName: 'डेक्कन स्काई', accentColor: '#f97316' },
      { code: 'IN', name: 'Indus Crest', localName: 'इंडस क्रेस्ट', accentColor: '#0284c7' },
      { code: 'MA', name: 'Monsoon Air', localName: 'मानसून एयर', accentColor: '#dc2626' },
    ],
    preferredAircraft: ['A320', 'B787', 'A350', 'B777'],
    palette: {
      earthColor: 0x6b6046,
      hillColor: 0x695a46,
      roofColor: 0xcbd5e1,
      facadeAccentColor: 0xd97706,
      towerTint: 0xdfd8cb,
      signBgHex: '#18181b',
      signTextHex: '#fef3c7',
      signAccentHex: '#f97316',
      mountainScale: 0.45,
    },
  },
  {
    id: 'mumbai',
    kind: 'airport',
    country: 'INDIA',
    city: 'Mumbai',
    iata: 'BOM',
    icao: 'VABX',
    fictionalName: 'Mumbai Arabian Bay Hub',
    terminalBannerPrimary: 'मुंबई अरब सागर अंतरराष्ट्रीय · T2',
    terminalBannerSecondary: 'MUMBAI ARABIAN BAY INTL',
    runwayLabel: '27 / 09',
    mapX: 46,
    mapY: 66,
    climate: 'coastal_humid',
    winterTempC: 24,
    summerTempC: 33,
    snowCapable: false,
    unlockXp: 250,
    unlockCost: 2200,
    travelMinutesFromBeijing: 390,
    contractMultiplier: 1.25,
    flightPrefix: 'AB',
    fictionalAirlines: [
      { code: 'AB', name: 'Arabian Coast Air', localName: 'अरेबियन कोस्ट', accentColor: '#0284c7' },
      { code: 'DY', name: 'Deccan Sky', localName: 'डेक्कन स्काई', accentColor: '#f97316' },
      { code: 'KT', name: 'Konkan Wings', localName: 'कोंकण विंग्स', accentColor: '#0f766e' },
    ],
    preferredAircraft: ['A320', 'B777', 'B787', 'A350'],
    palette: {
      earthColor: 0x455849,
      hillColor: 0x465a52,
      roofColor: 0xdce4ea,
      facadeAccentColor: 0x0284c7,
      towerTint: 0xd8dee6,
      signBgHex: '#0f172a',
      signTextHex: '#f8fafc',
      signAccentHex: '#38bdf8',
      mountainScale: 0.55,
    },
  },
  {
    id: 'varanasi',
    kind: 'airport',
    country: 'INDIA',
    city: 'Varanasi',
    iata: 'VNS',
    icao: 'VEBX',
    fictionalName: 'Kashi Heritage Airfield',
    terminalBannerPrimary: 'काशी हेरिटेज हवाई अड्डा',
    terminalBannerSecondary: 'KASHI HERITAGE AIRPORT · VNS',
    runwayLabel: '27 / 09',
    mapX: 58,
    mapY: 54,
    climate: 'monsoon_hot',
    winterTempC: 10,
    summerTempC: 38,
    snowCapable: false,
    unlockXp: 200,
    unlockCost: 1600,
    travelMinutesFromBeijing: 325,
    contractMultiplier: 1.1,
    flightPrefix: 'KH',
    fictionalAirlines: [
      { code: 'KH', name: 'Kashi Express', localName: 'काशी एक्सप्रेस', accentColor: '#ea580c' },
      { code: 'DY', name: 'Deccan Sky', localName: 'डेक्कन स्काई', accentColor: '#f97316' },
    ],
    preferredAircraft: ['A320', 'C919', 'ARJ21'],
    palette: {
      earthColor: 0x716448,
      hillColor: 0x78634a,
      roofColor: 0xe6d5b8,
      facadeAccentColor: 0xb45309,
      towerTint: 0xe7d9c2,
      signBgHex: '#2c1810',
      signTextHex: '#fef3c7',
      signAccentHex: '#f59e0b',
      mountainScale: 0.25,
    },
  },
  {
    id: 'lucknow',
    kind: 'airport',
    country: 'INDIA',
    city: 'Lucknow',
    iata: 'LKO',
    icao: 'VILX',
    fictionalName: 'Awadh Gateway International',
    terminalBannerPrimary: 'अवध गेटवे अंतरराष्ट्रीय हवाई अड्डा',
    terminalBannerSecondary: 'AWADH GATEWAY INTL · LKO',
    runwayLabel: '27 / 09',
    mapX: 55,
    mapY: 49,
    climate: 'monsoon_hot',
    winterTempC: 9,
    summerTempC: 38,
    snowCapable: false,
    unlockXp: 300,
    unlockCost: 2400,
    travelMinutesFromBeijing: 315,
    contractMultiplier: 1.12,
    flightPrefix: 'AW',
    fictionalAirlines: [
      { code: 'AW', name: 'Awadh Airways', localName: 'अवध एयरवेज', accentColor: '#16a34a' },
      { code: 'MA', name: 'Monsoon Air', localName: 'मानसून एयर', accentColor: '#dc2626' },
    ],
    preferredAircraft: ['A320', 'C919', 'ARJ21', 'B787'],
    palette: {
      earthColor: 0x626243,
      hillColor: 0x60604c,
      roofColor: 0xdfe4e8,
      facadeAccentColor: 0x15803d,
      towerTint: 0xd9d8d0,
      signBgHex: '#0d261a',
      signTextHex: '#ecfdf5',
      signAccentHex: '#22c55e',
      mountainScale: 0.22,
    },
  },

  // CHINA
  {
    id: 'beijing',
    kind: 'airport',
    country: 'CHINA',
    city: 'Beijing',
    iata: 'PKX',
    icao: 'ZBXH',
    fictionalName: 'Beijing Xingcheng Hub T3',
    terminalBannerPrimary: '北京兴城国际机场 · T3 航站楼',
    terminalBannerSecondary: 'BEIJING XINGCHENG INTL · TERMINAL 3',
    runwayLabel: '36R / 18L',
    mapX: 84,
    mapY: 32,
    climate: 'continental_cold',
    winterTempC: -6,
    summerTempC: 29,
    snowCapable: true,
    unlockXp: 0,
    unlockCost: 0,
    travelMinutesFromBeijing: 0,
    contractMultiplier: 1.0,
    flightPrefix: 'DS',
    fictionalAirlines: [
      { code: 'DS', name: 'Dragon Star', localName: '龙星航空', accentColor: '#c81e2b' },
      { code: 'EC', name: 'East Cloud Air', localName: '东云航空', accentColor: '#1d4ed8' },
      { code: 'SC', name: 'South Crest', localName: '南岭航空', accentColor: '#0284c7' },
      { code: 'SH', name: 'Shu Skyways', localName: '蜀天航空', accentColor: '#b91c1c' },
    ],
    preferredAircraft: ['C919', 'B777', 'ARJ21', 'A350'],
    palette: {
      earthColor: 0x3b4439,
      hillColor: 0x3d4854,
      roofColor: 0xd4cfc7,
      facadeAccentColor: 0xc81e2b,
      towerTint: 0xd6d9de,
      signBgHex: '#0b1220',
      signTextHex: '#f8fafc',
      signAccentHex: '#f59e0b',
      mountainScale: 1.0,
    },
  },
  {
    id: 'shanghai',
    kind: 'airport',
    country: 'CHINA',
    city: 'Shanghai',
    iata: 'PVG',
    icao: 'ZSPX',
    fictionalName: 'Shanghai East Harbor Hub',
    terminalBannerPrimary: '上海东港国际机场 · T2',
    terminalBannerSecondary: 'SHANGHAI EAST HARBOR INTL',
    runwayLabel: '34L / 16R',
    mapX: 89,
    mapY: 49,
    climate: 'coastal_humid',
    winterTempC: 4,
    summerTempC: 31,
    snowCapable: true,
    unlockXp: 250,
    unlockCost: 2600,
    travelMinutesFromBeijing: 135,
    contractMultiplier: 1.25,
    flightPrefix: 'EH',
    fictionalAirlines: [
      { code: 'EH', name: 'East Harbor Jet', localName: '东港航空', accentColor: '#0284c7' },
      { code: 'EC', name: 'East Cloud Air', localName: '东云航空', accentColor: '#1d4ed8' },
      { code: 'DS', name: 'Dragon Star', localName: '龙星航空', accentColor: '#c81e2b' },
    ],
    preferredAircraft: ['C919', 'B777', 'A350', 'B787'],
    palette: {
      earthColor: 0x35494a,
      hillColor: 0x455a66,
      roofColor: 0xcbd5e1,
      facadeAccentColor: 0x0ea5e9,
      towerTint: 0xd1dae3,
      signBgHex: '#081726',
      signTextHex: '#e0f2fe',
      signAccentHex: '#38bdf8',
      mountainScale: 0.35,
    },
  },
  {
    id: 'guangzhou',
    kind: 'airport',
    country: 'CHINA',
    city: 'Guangzhou',
    iata: 'CAN',
    icao: 'ZGGX',
    fictionalName: 'Pearl Delta International',
    terminalBannerPrimary: '广州珠江三角洲国际机场',
    terminalBannerSecondary: 'PEARL DELTA INTL · CAN',
    runwayLabel: '02R / 20L',
    mapX: 83,
    mapY: 63,
    climate: 'coastal_humid',
    winterTempC: 15,
    summerTempC: 34,
    snowCapable: false,
    unlockXp: 450,
    unlockCost: 3400,
    travelMinutesFromBeijing: 195,
    contractMultiplier: 1.3,
    flightPrefix: 'PD',
    fictionalAirlines: [
      { code: 'PD', name: 'Pearl Delta Air', localName: '珠三角航空', accentColor: '#0369a1' },
      { code: 'SC', name: 'South Crest', localName: '南岭航空', accentColor: '#0284c7' },
      { code: 'DS', name: 'Dragon Star', localName: '龙星航空', accentColor: '#c81e2b' },
    ],
    preferredAircraft: ['A350', 'B777', 'C919', 'A320'],
    palette: {
      earthColor: 0x334d39,
      hillColor: 0x3a5442,
      roofColor: 0xd6dee6,
      facadeAccentColor: 0x0284c7,
      towerTint: 0xd4dae0,
      signBgHex: '#091522',
      signTextHex: '#f1f5f9',
      signAccentHex: '#38bdf8',
      mountainScale: 0.65,
    },
  },

  // IRAN
  {
    id: 'tehran',
    kind: 'airport',
    country: 'IRAN',
    city: 'Tehran',
    iata: 'IKA',
    icao: 'OIAX',
    fictionalName: 'Tehran Alborz International',
    terminalBannerPrimary: 'فرودگاه بین‌المللی البرز تهران',
    terminalBannerSecondary: 'TEHRAN ALBORZ INTL · IKA',
    runwayLabel: '29R / 11L',
    mapX: 24,
    mapY: 36,
    climate: 'highland_cold',
    winterTempC: -3,
    summerTempC: 31,
    snowCapable: true,
    unlockXp: 150,
    unlockCost: 1200,
    travelMinutesFromBeijing: 410,
    contractMultiplier: 1.2,
    flightPrefix: 'PA',
    fictionalAirlines: [
      { code: 'PA', name: 'Parsian Sky', localName: 'آسمان پارسیان', accentColor: '#047857' },
      { code: 'AL', name: 'Alborz Wings', localName: 'بال البرز', accentColor: '#1e3a8a' },
      { code: 'SR', name: 'Silk Plateau Air', localName: 'هواپیمایی فلات', accentColor: '#b91c1c' },
    ],
    preferredAircraft: ['A320', 'B777', 'A350', 'B787'],
    palette: {
      earthColor: 0x7c6a53,
      hillColor: 0x7b6a58,
      roofColor: 0xd5dadf,
      facadeAccentColor: 0x059669,
      towerTint: 0xd8cfc4,
      signBgHex: '#0f231e',
      signTextHex: '#ecfdf5',
      signAccentHex: '#10b981',
      mountainScale: 1.55,
    },
  },
  {
    id: 'mashhad',
    kind: 'airport',
    country: 'IRAN',
    city: 'Mashhad',
    iata: 'MHD',
    icao: 'OIMX',
    fictionalName: 'Khorasan Horizon Airport',
    terminalBannerPrimary: 'فرودگاه بین‌المللی افق خراسان',
    terminalBannerSecondary: 'KHORASAN HORIZON · MHD',
    runwayLabel: '31R / 13L',
    mapX: 33,
    mapY: 34,
    climate: 'highland_cold',
    winterTempC: -5,
    summerTempC: 30,
    snowCapable: true,
    unlockXp: 350,
    unlockCost: 2600,
    travelMinutesFromBeijing: 365,
    contractMultiplier: 1.22,
    flightPrefix: 'KH',
    fictionalAirlines: [
      { code: 'KR', name: 'Khorasan Air', localName: 'هواپیمایی خراسان', accentColor: '#0284c7' },
      { code: 'PA', name: 'Parsian Sky', localName: 'آسمان پارسیان', accentColor: '#047857' },
    ],
    preferredAircraft: ['A320', 'C919', 'B787', 'ARJ21'],
    palette: {
      earthColor: 0x806c55,
      hillColor: 0x7d6c5d,
      roofColor: 0xdbe3e8,
      facadeAccentColor: 0x0284c7,
      towerTint: 0xe0d8cc,
      signBgHex: '#0f202c',
      signTextHex: '#f0f9ff',
      signAccentHex: '#38bdf8',
      mountainScale: 1.35,
    },
  },
  {
    id: 'isfahan',
    kind: 'airport',
    country: 'IRAN',
    city: 'Isfahan',
    iata: 'IFN',
    icao: 'OIFX',
    fictionalName: 'Zayandeh Oasis Airport',
    terminalBannerPrimary: 'فرودگاه بین‌المللی زاینده اصفهان',
    terminalBannerSecondary: 'ZAYANDEH OASIS · IFN',
    runwayLabel: '26R / 08L',
    mapX: 26,
    mapY: 46,
    climate: 'arid_desert',
    winterTempC: 1,
    summerTempC: 35,
    snowCapable: true,
    unlockXp: 500,
    unlockCost: 3200,
    travelMinutesFromBeijing: 425,
    contractMultiplier: 1.28,
    flightPrefix: 'ZY',
    fictionalAirlines: [
      { code: 'ZY', name: 'Zayandeh Wings', localName: 'بال زاینده', accentColor: '#0e7490' },
      { code: 'PA', name: 'Parsian Sky', localName: 'آسمان پارسیان', accentColor: '#047857' },
    ],
    preferredAircraft: ['A320', 'C919', 'ARJ21'],
    palette: {
      earthColor: 0x91795c,
      hillColor: 0x8b7156,
      roofColor: 0xd9e1e6,
      facadeAccentColor: 0x0891b2,
      towerTint: 0xe2d5c1,
      signBgHex: '#0c232e',
      signTextHex: '#ecfeff',
      signAccentHex: '#22d3ee',
      mountainScale: 1.15,
    },
  },

  // IRAQ (Najaf playable airport + Karbala overland road destination!)
  {
    id: 'najaf',
    kind: 'airport',
    country: 'IRAQ',
    city: 'Najaf',
    iata: 'NJF',
    icao: 'ORNX',
    fictionalName: 'Najaf International Airport',
    terminalBannerPrimary: 'مطار النجف الدولي · بوابة الفرات',
    terminalBannerSecondary: 'NAJAF INTERNATIONAL AIRPORT · NJF',
    runwayLabel: '28 / 10',
    mapX: 14,
    mapY: 45,
    climate: 'arid_desert',
    winterTempC: 12,
    summerTempC: 41,
    snowCapable: false,
    unlockXp: 0,
    unlockCost: 0,
    travelMinutesFromBeijing: 495,
    contractMultiplier: 1.18,
    flightPrefix: 'ME',
    fictionalAirlines: [
      { code: 'ME', name: 'Mesopotamia Air', localName: 'طيران الرافدين', accentColor: '#0284c7' },
      { code: 'EU', name: 'Euphrates Express', localName: 'نهر الفرات', accentColor: '#0f766e' },
      { code: 'PA', name: 'Parsian Sky', localName: 'آسمان پارسیان', accentColor: '#047857' },
    ],
    preferredAircraft: ['A320', 'B787', 'A350', 'B777'],
    palette: {
      earthColor: 0x9c8664,
      hillColor: 0x9a825f,
      roofColor: 0xe4dfd3,
      facadeAccentColor: 0x0284c7,
      towerTint: 0xe6dac5,
      signBgHex: '#0d2233',
      signTextHex: '#f8fafc',
      signAccentHex: '#38bdf8',
      mountainScale: 0.3,
    },
    nearbyRoadDestinations: ['karbala'],
  },
  {
    id: 'karbala',
    kind: 'road_destination',
    country: 'IRAQ',
    city: 'Karbala',
    displayName: 'Karbala (Overland Road Link)',
    nearestAirportId: 'najaf',
    roadDistanceKm: 82,
    roadDurationMin: 75,
    highwayName: 'Highway 1 · Najaf–Karbala Corridor',
    mapX: 12,
    mapY: 41,
    description:
      'Karbala does not have an international airport. Passengers and cargo arrive at Najaf International Airport (NJF) and complete the 82 km journey by overland shuttle coach or logistics truck.',
    shuttleMissionReward: 1850,
    shuttleMissionXp: 165,
  },

  // PAKISTAN
  {
    id: 'islamabad',
    kind: 'airport',
    country: 'PAKISTAN',
    city: 'Islamabad',
    iata: 'ISB',
    icao: 'OPBX',
    fictionalName: 'Islamabad Margalla Hub',
    terminalBannerPrimary: 'اسلام آباد مارگلہ انٹرنیشنل ایئرپورٹ',
    terminalBannerSecondary: 'ISLAMABAD MARGALLA INTL · ISB',
    runwayLabel: '28L / 10R',
    mapX: 43,
    mapY: 36,
    climate: 'highland_cold',
    winterTempC: 2,
    summerTempC: 33,
    snowCapable: true,
    unlockXp: 150,
    unlockCost: 1400,
    travelMinutesFromBeijing: 310,
    contractMultiplier: 1.18,
    flightPrefix: 'MG',
    fictionalAirlines: [
      { code: 'MG', name: 'Margalla Air', localName: 'مارگلہ ایئر', accentColor: '#15803d' },
      { code: 'IN', name: 'Indus Crest', localName: 'انڈس کریسٹ', accentColor: '#0284c7' },
      { code: 'DS', name: 'Dragon Star', localName: '龙星航空', accentColor: '#c81e2b' },
    ],
    preferredAircraft: ['B777', 'A320', 'C919', 'B787'],
    palette: {
      earthColor: 0x4c5a44,
      hillColor: 0x4a5d4b,
      roofColor: 0xdce4ea,
      facadeAccentColor: 0x16a34a,
      towerTint: 0xd7ded8,
      signBgHex: '#0a2216',
      signTextHex: '#ecfdf5',
      signAccentHex: '#22c55e',
      mountainScale: 1.4,
    },
  },
  {
    id: 'lahore',
    kind: 'airport',
    country: 'PAKISTAN',
    city: 'Lahore',
    iata: 'LHE',
    icao: 'OPLX',
    fictionalName: 'Lahore Ravi Gateway',
    terminalBannerPrimary: 'لاہور راوی گیٹ وے انٹرنیشنل',
    terminalBannerSecondary: 'LAHORE RAVI GATEWAY · LHE',
    runwayLabel: '36R / 18L',
    mapX: 45,
    mapY: 42,
    climate: 'monsoon_hot',
    winterTempC: 8,
    summerTempC: 38,
    snowCapable: false,
    unlockXp: 300,
    unlockCost: 2300,
    travelMinutesFromBeijing: 335,
    contractMultiplier: 1.2,
    flightPrefix: 'RV',
    fictionalAirlines: [
      { code: 'RV', name: 'Ravi Skyways', localName: 'راوی ایئرویز', accentColor: '#166534' },
      { code: 'MG', name: 'Margalla Air', localName: 'مارگلہ ایئر', accentColor: '#15803d' },
    ],
    preferredAircraft: ['A320', 'B777', 'B787', 'A350'],
    palette: {
      earthColor: 0x5c5b42,
      hillColor: 0x5f5a47,
      roofColor: 0xe3dfd6,
      facadeAccentColor: 0x15803d,
      towerTint: 0xe0d8c8,
      signBgHex: '#0e2417',
      signTextHex: '#f0fdf4',
      signAccentHex: '#4ade80',
      mountainScale: 0.4,
    },
  },
  {
    id: 'karachi',
    kind: 'airport',
    country: 'PAKISTAN',
    city: 'Karachi',
    iata: 'KHI',
    icao: 'OPKX',
    fictionalName: 'Karachi Sindh Coast Hub',
    terminalBannerPrimary: 'کراچی سندھ کوسٹ انٹرنیشنل',
    terminalBannerSecondary: 'KARACHI SINDH COAST · KHI',
    runwayLabel: '25L / 07R',
    mapX: 38,
    mapY: 57,
    climate: 'arid_desert',
    winterTempC: 20,
    summerTempC: 34,
    snowCapable: false,
    unlockXp: 400,
    unlockCost: 2800,
    travelMinutesFromBeijing: 395,
    contractMultiplier: 1.24,
    flightPrefix: 'SK',
    fictionalAirlines: [
      { code: 'SK', name: 'Sindh Coast Air', localName: 'سندھ کوسٹ ایئر', accentColor: '#0f766e' },
      { code: 'MG', name: 'Margalla Air', localName: 'مارگلہ ایئر', accentColor: '#15803d' },
      { code: 'ME', name: 'Mesopotamia Air', localName: 'طيران الرافدين', accentColor: '#0284c7' },
    ],
    preferredAircraft: ['B777', 'A350', 'A320', 'B787'],
    palette: {
      earthColor: 0x8f7e60,
      hillColor: 0x8a795d,
      roofColor: 0xdce2e6,
      facadeAccentColor: 0x0f766e,
      towerTint: 0xe1d8ca,
      signBgHex: '#0a2124',
      signTextHex: '#ecfeff',
      signAccentHex: '#2dd4bf',
      mountainScale: 0.45,
    },
  },
];

export function getAllAirports(): AirportDefinition[] {
  return MAP_DESTINATIONS.filter((d): d is AirportDefinition => d.kind === 'airport');
}

export function getAirportById(id: string): AirportDefinition {
  return (
    getAllAirports().find((a) => a.id === id) ??
    getAllAirports().find((a) => a.id === 'beijing')!
  );
}

export function getDestinationById(id: string): MapDestination | undefined {
  return MAP_DESTINATIONS.find((d) => d.id === id);
}

export function getRoadDestinationForAirport(
  airportId: string,
): RoadDestinationDefinition | undefined {
  return MAP_DESTINATIONS.find(
    (d): d is RoadDestinationDefinition =>
      d.kind === 'road_destination' && d.nearestAirportId === airportId,
  );
}

export function estimateRouteInfo(
  fromAirport: AirportDefinition,
  toDestination: MapDestination,
): { distanceKm: number; flightMinutes: number; roadMinutes: number; label: string } {
  const dx = toDestination.mapX - fromAirport.mapX;
  const dy = toDestination.mapY - fromAirport.mapY;
  const roughKm = Math.round(Math.max(120, Math.hypot(dx * 54, dy * 62)));
  if (toDestination.kind === 'road_destination') {
    const nearest = getAirportById(toDestination.nearestAirportId);
    const airKm = Math.round(
      Math.hypot((nearest.mapX - fromAirport.mapX) * 54, (nearest.mapY - fromAirport.mapY) * 62),
    );
    const airMin = airKm < 50 ? 0 : Math.max(45, Math.round((airKm / 780) * 60 + 25));
    return {
      distanceKm: airKm + toDestination.roadDistanceKm,
      flightMinutes: airMin,
      roadMinutes: toDestination.roadDurationMin,
      label:
        airMin > 0
          ? `Fly to ${nearest.iata} (${Math.round(airMin / 60 * 10) / 10}h) + ${toDestination.roadDistanceKm} km road (${toDestination.roadDurationMin}m)`
          : `${toDestination.roadDistanceKm} km road from ${nearest.iata} (${toDestination.roadDurationMin}m)`,
    };
  }
  const airMin = fromAirport.id === toDestination.id ? 0 : Math.max(45, Math.round((roughKm / 780) * 60 + 25));
  return {
    distanceKm: fromAirport.id === toDestination.id ? 0 : roughKm,
    flightMinutes: airMin,
    roadMinutes: 0,
    label:
      airMin === 0
        ? 'Current Active Hub'
        : `${roughKm.toLocaleString()} km · ~${Math.floor(airMin / 60)}h ${airMin % 60}m flight`,
  };
}

export function getSeasonalWeatherForAirport(
  airport: AirportDefinition,
  season: SeasonId,
  dayHour: number,
): { weather: WeatherId; temperatureC: number; timeOfDay: TimeOfDayId } {
  const h = ((dayHour % 24) + 24) % 24;
  const isEarlyMorning = h >= 5 && h < 8.5;
  const isNight = h >= 19.5 || h < 6.0;
  const timeOfDay: TimeOfDayId = isNight
    ? 'night'
    : h < 11.5
      ? 'morning'
      : h < 16.5
        ? 'overcast'
        : 'dusk';

  const baseTemp =
    season === 'winter'
      ? airport.winterTempC
      : season === 'summer'
        ? airport.summerTempC
        : Math.round((airport.winterTempC + airport.summerTempC) * 0.5);
  const diurnalOffset = isNight ? -4 : h >= 12 && h <= 16 ? 3 : 0;
  const temperatureC = baseTemp + diurnalOffset;

  if (season === 'winter') {
    if (airport.snowCapable) {
      if (temperatureC <= -3 && isNight) return { weather: 'clear_winter_night', temperatureC, timeOfDay };
      if (temperatureC <= -1 && isEarlyMorning) return { weather: 'frosty_morning', temperatureC, timeOfDay };
      if (airport.climate === 'highland_cold' && temperatureC <= 0) {
        return { weather: 'heavy_snow', temperatureC, timeOfDay };
      }
      if (airport.climate === 'continental_cold' && temperatureC <= 1) {
        return { weather: 'light_snow', temperatureC, timeOfDay };
      }
      return { weather: 'freezing_fog', temperatureC, timeOfDay };
    }
    if (airport.climate === 'monsoon_hot' && isEarlyMorning) {
      return { weather: 'fog', temperatureC, timeOfDay };
    }
    return { weather: 'clear', temperatureC, timeOfDay };
  }

  if (season === 'autumn' && (airport.climate === 'monsoon_hot' || airport.climate === 'coastal_humid')) {
    return { weather: isEarlyMorning ? 'fog' : 'windy', temperatureC, timeOfDay };
  }
  if (season === 'summer' && airport.climate === 'coastal_humid') {
    return { weather: h > 14 && h < 19 ? 'rain' : 'clear', temperatureC, timeOfDay };
  }
  return { weather: 'clear', temperatureC, timeOfDay };
}

export function isWinterSnowWeather(weather: WeatherId): boolean {
  return (
    weather === 'light_snow' ||
    weather === 'heavy_snow' ||
    weather === 'snowstorm' ||
    weather === 'freezing_fog' ||
    weather === 'frosty_morning' ||
    weather === 'clear_winter_night'
  );
}

export function getSnowTargetAccumulation(weather: WeatherId): number {
  switch (weather) {
    case 'snowstorm':
      return 1.0;
    case 'heavy_snow':
      return 0.85;
    case 'light_snow':
      return 0.55;
    case 'freezing_fog':
    case 'frosty_morning':
      return 0.35;
    case 'clear_winter_night':
      return 0.45;
    default:
      return 0.0;
  }
}

export function getRoadTractionForWeather(
  weather: WeatherId,
  snowAccumulation: number,
): number {
  if (weather === 'snowstorm' || weather === 'heavy_snow') return 0.42;
  if (weather === 'light_snow' || weather === 'freezing_fog') return 0.58;
  if (weather === 'frosty_morning' || weather === 'clear_winter_night') return 0.72;
  if (weather === 'rain') return 0.84;
  if (snowAccumulation > 0.4) return 0.56;
  if (snowAccumulation > 0.15) return 0.72;
  return 1.0;
}

export function getAirportsByCountry(country: CountryId): AirportDefinition[] {
  return MAP_DESTINATIONS.filter(
    (d): d is AirportDefinition => d.kind === 'airport' && d.country === country,
  );
}

export function getCountryUnlockProgress(
  country: CountryId,
  unlockedIds: string[],
): {
  country: CountryId;
  unlocked: number;
  total: number;
  complete: boolean;
  isCountryAvailable: boolean;
  requiredPrevCountry: CountryId | null;
  prevUnlocked: number;
  prevTotal: number;
} {
  const airports = getAirportsByCountry(country);
  const unlocked = airports.filter((a) => unlockedIds.includes(a.id)).length;
  const total = airports.length;
  const complete = total > 0 && unlocked >= total;

  const orderIdx = COUNTRY_UNLOCK_ORDER.indexOf(country);
  if (orderIdx <= 0) {
    return {
      country,
      unlocked,
      total,
      complete,
      isCountryAvailable: true,
      requiredPrevCountry: null,
      prevUnlocked: 0,
      prevTotal: 0,
    };
  }

  const prevCountry = COUNTRY_UNLOCK_ORDER[orderIdx - 1];
  const prevAirports = getAirportsByCountry(prevCountry);
  const prevUnlocked = prevAirports.filter((a) => unlockedIds.includes(a.id)).length;
  const prevTotal = prevAirports.length;
  const prevComplete = prevTotal > 0 && prevUnlocked >= prevTotal;

  return {
    country,
    unlocked,
    total,
    complete,
    isCountryAvailable: prevComplete,
    requiredPrevCountry: prevCountry,
    prevUnlocked,
    prevTotal,
  };
}

export function isCountryUnlocked(country: CountryId, unlockedIds: string[]): boolean {
  return getCountryUnlockProgress(country, unlockedIds).isCountryAvailable;
}

export function isAirportUnlocked(
  airport: AirportDefinition,
  xp: number,
  unlockedIds: string[],
): boolean {
  if (airport.id === 'delhi') return true;
  if (!isCountryUnlocked(airport.country, unlockedIds)) return false;
  if (unlockedIds.includes(airport.id)) return true;
  return airport.unlockXp <= 0 && airport.unlockCost <= 0 && xp >= 0;
}
