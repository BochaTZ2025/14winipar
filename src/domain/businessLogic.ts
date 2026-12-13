import {
  type BonusRule,
  type BetRow,
  type CashoutQuote,
  Lang,
  type League,
  type MatchRow,
  type Odd,
  type Payout,
  type PayoutConfig,
  type Selection,
  type SystemBetOption,
} from './types';

export type CountryCode = string;
export type DepositMethodType = 'ussd' | 'card';

export interface CountrySpec {
  code: CountryCode;
  displayName: string;
  countryName: string;
  flag: string;
  currency: string;
  dialPrefix: string;
  localDigits: number;
  minLocalDigits?: number;
  maxLocalDigits?: number;
  placeholder: string;
  depositMethods: DepositMethodType[];
  active: boolean;
  region?: 'Africa' | 'Americas' | 'Europe' | 'Asia & Middle East' | 'Oceania';
}

export interface CurrencySpec {
  code: string;
  name: string;
  symbol: string;
}

export const SUPPORTED_CURRENCIES: CurrencySpec[] = [
  { code: 'USD', name: 'US Dollar', symbol: '$' },
  { code: 'EUR', name: 'Euro', symbol: '€' },
  { code: 'GBP', name: 'British Pound', symbol: '£' },
  { code: 'TZS', name: 'Tanzanian Shilling', symbol: 'TZS' },
  { code: 'UGX', name: 'Ugandan Shilling', symbol: 'UGX' },
  { code: 'KES', name: 'Kenyan Shilling', symbol: 'KES' },
  { code: 'RWF', name: 'Rwandan Franc', symbol: 'RWF' },
  { code: 'NGN', name: 'Nigerian Naira', symbol: '₦' },
  { code: 'GHS', name: 'Ghanaian Cedi', symbol: 'GH₵' },
  { code: 'ZAR', name: 'South African Rand', symbol: 'R' },
  { code: 'ETB', name: 'Ethiopian Birr', symbol: 'ETB' },
  { code: 'ZMW', name: 'Zambian Kwacha', symbol: 'ZMW' },
  { code: 'CDF', name: 'Congolese Franc', symbol: 'CDF' },
  { code: 'MZN', name: 'Mozambican Metical', symbol: 'MZN' },
  { code: 'XOF', name: 'West African CFA Franc', symbol: 'XOF' },
  { code: 'XAF', name: 'Central African CFA Franc', symbol: 'XAF' },
  { code: 'EGP', name: 'Egyptian Pound', symbol: 'EGP' },
  { code: 'MAD', name: 'Moroccan Dirham', symbol: 'MAD' },
  { code: 'BWP', name: 'Botswana Pula', symbol: 'BWP' },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'CA$' },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$' },
  { code: 'NZD', name: 'New Zealand Dollar', symbol: 'NZ$' },
  { code: 'BRL', name: 'Brazilian Real', symbol: 'R$' },
  { code: 'MXN', name: 'Mexican Peso', symbol: 'MX$' },
  { code: 'ARS', name: 'Argentine Peso', symbol: 'ARS' },
  { code: 'COP', name: 'Colombian Peso', symbol: 'COP' },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF' },
  { code: 'SEK', name: 'Swedish Krona', symbol: 'SEK' },
  { code: 'PLN', name: 'Polish Zloty', symbol: 'PLN' },
  { code: 'TRY', name: 'Turkish Lira', symbol: '₺' },
  { code: 'AED', name: 'UAE Dirham', symbol: 'AED' },
  { code: 'SAR', name: 'Saudi Riyal', symbol: 'SAR' },
  { code: 'QAR', name: 'Qatari Riyal', symbol: 'QAR' },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹' },
  { code: 'PKR', name: 'Pakistani Rupee', symbol: 'PKR' },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥' },
  { code: 'CNY', name: 'Chinese Yuan', symbol: 'CN¥' },
  { code: 'KRW', name: 'South Korean Won', symbol: '₩' },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$' },
  { code: 'MYR', name: 'Malaysian Ringgit', symbol: 'RM' },
  { code: 'THB', name: 'Thai Baht', symbol: '฿' },
  { code: 'IDR', name: 'Indonesian Rupiah', symbol: 'IDR' },
  { code: 'PHP', name: 'Philippine Peso', symbol: '₱' },
];

export const COUNTRY_SPECS: Record<string, CountrySpec> = {
  US: {
    code: 'US',
    displayName: 'United States (+1)',
    countryName: 'United States',
    flag: '🇺🇸',
    currency: 'USD',
    dialPrefix: '1',
    localDigits: 10,
    placeholder: '555 123 4567',
    depositMethods: ['card'],
    active: true,
    region: 'Americas',
  },
  GB: {
    code: 'GB',
    displayName: 'United Kingdom (+44)',
    countryName: 'United Kingdom',
    flag: '🇬🇧',
    currency: 'GBP',
    dialPrefix: '44',
    localDigits: 10,
    minLocalDigits: 9,
    maxLocalDigits: 10,
    placeholder: '07700 900123',
    depositMethods: ['card'],
    active: true,
    region: 'Europe',
  },
  CA: {
    code: 'CA',
    displayName: 'Canada (+1)',
    countryName: 'Canada',
    flag: '🇨🇦',
    currency: 'CAD',
    dialPrefix: '1',
    localDigits: 10,
    placeholder: '416 555 0199',
    depositMethods: ['card'],
    active: true,
    region: 'Americas',
  },
  DE: {
    code: 'DE',
    displayName: 'Germany (+49)',
    countryName: 'Germany',
    flag: '🇩🇪',
    currency: 'EUR',
    dialPrefix: '49',
    localDigits: 10,
    minLocalDigits: 9,
    maxLocalDigits: 12,
    placeholder: '0151 23456789',
    depositMethods: ['card'],
    active: true,
    region: 'Europe',
  },
  FR: {
    code: 'FR',
    displayName: 'France (+33)',
    countryName: 'France',
    flag: '🇫🇷',
    currency: 'EUR',
    dialPrefix: '33',
    localDigits: 9,
    placeholder: '06 12 34 56 78',
    depositMethods: ['card'],
    active: true,
    region: 'Europe',
  },
  ES: {
    code: 'ES',
    displayName: 'Spain (+34)',
    countryName: 'Spain',
    flag: '🇪🇸',
    currency: 'EUR',
    dialPrefix: '34',
    localDigits: 9,
    placeholder: '612 345 678',
    depositMethods: ['card'],
    active: true,
    region: 'Europe',
  },
  IT: {
    code: 'IT',
    displayName: 'Italy (+39)',
    countryName: 'Italy',
    flag: '🇮🇹',
    currency: 'EUR',
    dialPrefix: '39',
    localDigits: 10,
    minLocalDigits: 8,
    maxLocalDigits: 11,
    placeholder: '312 345 6789',
    depositMethods: ['card'],
    active: true,
    region: 'Europe',
  },
  NL: {
    code: 'NL',
    displayName: 'Netherlands (+31)',
    countryName: 'Netherlands',
    flag: '🇳🇱',
    currency: 'EUR',
    dialPrefix: '31',
    localDigits: 9,
    placeholder: '06 12345678',
    depositMethods: ['card'],
    active: true,
    region: 'Europe',
  },
  PT: {
    code: 'PT',
    displayName: 'Portugal (+351)',
    countryName: 'Portugal',
    flag: '🇵🇹',
    currency: 'EUR',
    dialPrefix: '351',
    localDigits: 9,
    placeholder: '912 345 678',
    depositMethods: ['card'],
    active: true,
    region: 'Europe',
  },
  BE: {
    code: 'BE',
    displayName: 'Belgium (+32)',
    countryName: 'Belgium',
    flag: '🇧🇪',
    currency: 'EUR',
    dialPrefix: '32',
    localDigits: 9,
    placeholder: '0470 12 34 56',
    depositMethods: ['card'],
    active: true,
    region: 'Europe',
  },
  CH: {
    code: 'CH',
    displayName: 'Switzerland (+41)',
    countryName: 'Switzerland',
    flag: '🇨🇭',
    currency: 'CHF',
    dialPrefix: '41',
    localDigits: 9,
    placeholder: '079 123 45 67',
    depositMethods: ['card'],
    active: true,
    region: 'Europe',
  },
  SE: {
    code: 'SE',
    displayName: 'Sweden (+46)',
    countryName: 'Sweden',
    flag: '🇸🇪',
    currency: 'SEK',
    dialPrefix: '46',
    localDigits: 9,
    minLocalDigits: 8,
    maxLocalDigits: 10,
    placeholder: '070 123 45 67',
    depositMethods: ['card'],
    active: true,
    region: 'Europe',
  },
  PL: {
    code: 'PL',
    displayName: 'Poland (+48)',
    countryName: 'Poland',
    flag: '🇵🇱',
    currency: 'PLN',
    dialPrefix: '48',
    localDigits: 9,
    placeholder: '501 234 567',
    depositMethods: ['card'],
    active: true,
    region: 'Europe',
  },
  TR: {
    code: 'TR',
    displayName: 'Turkey (+90)',
    countryName: 'Turkey',
    flag: '🇹🇷',
    currency: 'TRY',
    dialPrefix: '90',
    localDigits: 10,
    placeholder: '0532 123 45 67',
    depositMethods: ['card'],
    active: true,
    region: 'Europe',
  },
  BR: {
    code: 'BR',
    displayName: 'Brazil (+55)',
    countryName: 'Brazil',
    flag: '🇧🇷',
    currency: 'BRL',
    dialPrefix: '55',
    localDigits: 11,
    minLocalDigits: 10,
    maxLocalDigits: 11,
    placeholder: '11 91234 5678',
    depositMethods: ['card'],
    active: true,
    region: 'Americas',
  },
  MX: {
    code: 'MX',
    displayName: 'Mexico (+52)',
    countryName: 'Mexico',
    flag: '🇲🇽',
    currency: 'MXN',
    dialPrefix: '52',
    localDigits: 10,
    placeholder: '55 1234 5678',
    depositMethods: ['card'],
    active: true,
    region: 'Americas',
  },
  AR: {
    code: 'AR',
    displayName: 'Argentina (+54)',
    countryName: 'Argentina',
    flag: '🇦🇷',
    currency: 'ARS',
    dialPrefix: '54',
    localDigits: 10,
    minLocalDigits: 9,
    maxLocalDigits: 11,
    placeholder: '11 1234 5678',
    depositMethods: ['card'],
    active: true,
    region: 'Americas',
  },
  CO: {
    code: 'CO',
    displayName: 'Colombia (+57)',
    countryName: 'Colombia',
    flag: '🇨🇴',
    currency: 'COP',
    dialPrefix: '57',
    localDigits: 10,
    placeholder: '300 123 4567',
    depositMethods: ['card'],
    active: true,
    region: 'Americas',
  },
  TZ: {
    code: 'TZ',
    displayName: 'Tanzania (+255)',
    countryName: 'Tanzania',
    flag: '🇹🇿',
    currency: 'TZS',
    dialPrefix: '255',
    localDigits: 9,
    placeholder: '0712 345 678',
    depositMethods: ['ussd', 'card'],
    active: true,
    region: 'Africa',
  },
  UG: {
    code: 'UG',
    displayName: 'Uganda (+256)',
    countryName: 'Uganda',
    flag: '🇺🇬',
    currency: 'UGX',
    dialPrefix: '256',
    localDigits: 9,
    placeholder: '0772 123 456',
    depositMethods: ['ussd', 'card'],
    active: true,
    region: 'Africa',
  },
  KE: {
    code: 'KE',
    displayName: 'Kenya (+254)',
    countryName: 'Kenya',
    flag: '🇰🇪',
    currency: 'KES',
    dialPrefix: '254',
    localDigits: 9,
    placeholder: '0712 345 678',
    depositMethods: ['card'],
    active: true,
    region: 'Africa',
  },
  RW: {
    code: 'RW',
    displayName: 'Rwanda (+250)',
    countryName: 'Rwanda',
    flag: '🇷🇼',
    currency: 'RWF',
    dialPrefix: '250',
    localDigits: 9,
    placeholder: '0782 123 456',
    depositMethods: ['card'],
    active: true,
    region: 'Africa',
  },
  NG: {
    code: 'NG',
    displayName: 'Nigeria (+234)',
    countryName: 'Nigeria',
    flag: '🇳🇬',
    currency: 'NGN',
    dialPrefix: '234',
    localDigits: 10,
    placeholder: '0803 123 4567',
    depositMethods: ['card'],
    active: true,
    region: 'Africa',
  },
  GH: {
    code: 'GH',
    displayName: 'Ghana (+233)',
    countryName: 'Ghana',
    flag: '🇬🇭',
    currency: 'GHS',
    dialPrefix: '233',
    localDigits: 9,
    placeholder: '024 123 4567',
    depositMethods: ['card'],
    active: true,
    region: 'Africa',
  },
  ZA: {
    code: 'ZA',
    displayName: 'South Africa (+27)',
    countryName: 'South Africa',
    flag: '🇿🇦',
    currency: 'ZAR',
    dialPrefix: '27',
    localDigits: 9,
    placeholder: '082 123 4567',
    depositMethods: ['card'],
    active: true,
    region: 'Africa',
  },
  ET: {
    code: 'ET',
    displayName: 'Ethiopia (+251)',
    countryName: 'Ethiopia',
    flag: '🇪🇹',
    currency: 'ETB',
    dialPrefix: '251',
    localDigits: 9,
    placeholder: '0911 234 567',
    depositMethods: ['card'],
    active: true,
    region: 'Africa',
  },
  CD: {
    code: 'CD',
    displayName: 'DR Congo (+243)',
    countryName: 'DR Congo',
    flag: '🇨🇩',
    currency: 'CDF',
    dialPrefix: '243',
    localDigits: 9,
    placeholder: '081 234 5678',
    depositMethods: ['card'],
    active: true,
    region: 'Africa',
  },
  ZM: {
    code: 'ZM',
    displayName: 'Zambia (+260)',
    countryName: 'Zambia',
    flag: '🇿🇲',
    currency: 'ZMW',
    dialPrefix: '260',
    localDigits: 9,
    placeholder: '097 123 4567',
    depositMethods: ['card'],
    active: true,
    region: 'Africa',
  },
  MZ: {
    code: 'MZ',
    displayName: 'Mozambique (+258)',
    countryName: 'Mozambique',
    flag: '🇲🇿',
    currency: 'MZN',
    dialPrefix: '258',
    localDigits: 9,
    placeholder: '84 123 4567',
    depositMethods: ['card'],
    active: true,
    region: 'Africa',
  },
  BW: {
    code: 'BW',
    displayName: 'Botswana (+267)',
    countryName: 'Botswana',
    flag: '🇧🇼',
    currency: 'BWP',
    dialPrefix: '267',
    localDigits: 8,
    placeholder: '71 123 456',
    depositMethods: ['card'],
    active: true,
    region: 'Africa',
  },
  CI: {
    code: 'CI',
    displayName: "Cote d'Ivoire (+225)",
    countryName: "Cote d'Ivoire",
    flag: '🇨🇮',
    currency: 'XOF',
    dialPrefix: '225',
    localDigits: 10,
    minLocalDigits: 8,
    maxLocalDigits: 10,
    placeholder: '07 12 34 56 78',
    depositMethods: ['card'],
    active: true,
    region: 'Africa',
  },
  SN: {
    code: 'SN',
    displayName: 'Senegal (+221)',
    countryName: 'Senegal',
    flag: '🇸🇳',
    currency: 'XOF',
    dialPrefix: '221',
    localDigits: 9,
    placeholder: '77 123 45 67',
    depositMethods: ['card'],
    active: true,
    region: 'Africa',
  },
  CM: {
    code: 'CM',
    displayName: 'Cameroon (+237)',
    countryName: 'Cameroon',
    flag: '🇨🇲',
    currency: 'XAF',
    dialPrefix: '237',
    localDigits: 9,
    placeholder: '6 71 23 45 67',
    depositMethods: ['card'],
    active: true,
    region: 'Africa',
  },
  EG: {
    code: 'EG',
    displayName: 'Egypt (+20)',
    countryName: 'Egypt',
    flag: '🇪🇬',
    currency: 'EGP',
    dialPrefix: '20',
    localDigits: 10,
    placeholder: '010 1234 5678',
    depositMethods: ['card'],
    active: true,
    region: 'Africa',
  },
  MA: {
    code: 'MA',
    displayName: 'Morocco (+212)',
    countryName: 'Morocco',
    flag: '🇲🇦',
    currency: 'MAD',
    dialPrefix: '212',
    localDigits: 9,
    placeholder: '06 12 34 56 78',
    depositMethods: ['card'],
    active: true,
    region: 'Africa',
  },
  AE: {
    code: 'AE',
    displayName: 'UAE (+971)',
    countryName: 'United Arab Emirates',
    flag: '🇦🇪',
    currency: 'AED',
    dialPrefix: '971',
    localDigits: 9,
    placeholder: '050 123 4567',
    depositMethods: ['card'],
    active: true,
    region: 'Asia & Middle East',
  },
  SA: {
    code: 'SA',
    displayName: 'Saudi Arabia (+966)',
    countryName: 'Saudi Arabia',
    flag: '🇸🇦',
    currency: 'SAR',
    dialPrefix: '966',
    localDigits: 9,
    placeholder: '050 123 4567',
    depositMethods: ['card'],
    active: true,
    region: 'Asia & Middle East',
  },
  QA: {
    code: 'QA',
    displayName: 'Qatar (+974)',
    countryName: 'Qatar',
    flag: '🇶🇦',
    currency: 'QAR',
    dialPrefix: '974',
    localDigits: 8,
    placeholder: '5512 3456',
    depositMethods: ['card'],
    active: true,
    region: 'Asia & Middle East',
  },
  IN: {
    code: 'IN',
    displayName: 'India (+91)',
    countryName: 'India',
    flag: '🇮🇳',
    currency: 'INR',
    dialPrefix: '91',
    localDigits: 10,
    placeholder: '98765 43210',
    depositMethods: ['card'],
    active: true,
    region: 'Asia & Middle East',
  },
  PK: {
    code: 'PK',
    displayName: 'Pakistan (+92)',
    countryName: 'Pakistan',
    flag: '🇵🇰',
    currency: 'PKR',
    dialPrefix: '92',
    localDigits: 10,
    placeholder: '0300 1234567',
    depositMethods: ['card'],
    active: true,
    region: 'Asia & Middle East',
  },
  JP: {
    code: 'JP',
    displayName: 'Japan (+81)',
    countryName: 'Japan',
    flag: '🇯🇵',
    currency: 'JPY',
    dialPrefix: '81',
    localDigits: 10,
    minLocalDigits: 9,
    maxLocalDigits: 11,
    placeholder: '090 1234 5678',
    depositMethods: ['card'],
    active: true,
    region: 'Asia & Middle East',
  },
  KR: {
    code: 'KR',
    displayName: 'South Korea (+82)',
    countryName: 'South Korea',
    flag: '🇰🇷',
    currency: 'KRW',
    dialPrefix: '82',
    localDigits: 10,
    minLocalDigits: 9,
    maxLocalDigits: 11,
    placeholder: '010 1234 5678',
    depositMethods: ['card'],
    active: true,
    region: 'Asia & Middle East',
  },
  CN: {
    code: 'CN',
    displayName: 'China (+86)',
    countryName: 'China',
    flag: '🇨🇳',
    currency: 'CNY',
    dialPrefix: '86',
    localDigits: 11,
    placeholder: '138 0013 8000',
    depositMethods: ['card'],
    active: true,
    region: 'Asia & Middle East',
  },
  SG: {
    code: 'SG',
    displayName: 'Singapore (+65)',
    countryName: 'Singapore',
    flag: '🇸🇬',
    currency: 'SGD',
    dialPrefix: '65',
    localDigits: 8,
    placeholder: '8123 4567',
    depositMethods: ['card'],
    active: true,
    region: 'Asia & Middle East',
  },
  MY: {
    code: 'MY',
    displayName: 'Malaysia (+60)',
    countryName: 'Malaysia',
    flag: '🇲🇾',
    currency: 'MYR',
    dialPrefix: '60',
    localDigits: 9,
    minLocalDigits: 8,
    maxLocalDigits: 10,
    placeholder: '012 345 6789',
    depositMethods: ['card'],
    active: true,
    region: 'Asia & Middle East',
  },
  TH: {
    code: 'TH',
    displayName: 'Thailand (+66)',
    countryName: 'Thailand',
    flag: '🇹🇭',
    currency: 'THB',
    dialPrefix: '66',
    localDigits: 9,
    placeholder: '081 234 5678',
    depositMethods: ['card'],
    active: true,
    region: 'Asia & Middle East',
  },
  ID: {
    code: 'ID',
    displayName: 'Indonesia (+62)',
    countryName: 'Indonesia',
    flag: '🇮🇩',
    currency: 'IDR',
    dialPrefix: '62',
    localDigits: 10,
    minLocalDigits: 9,
    maxLocalDigits: 12,
    placeholder: '0812 3456 7890',
    depositMethods: ['card'],
    active: true,
    region: 'Asia & Middle East',
  },
  PH: {
    code: 'PH',
    displayName: 'Philippines (+63)',
    countryName: 'Philippines',
    flag: '🇵🇭',
    currency: 'PHP',
    dialPrefix: '63',
    localDigits: 10,
    placeholder: '0917 123 4567',
    depositMethods: ['card'],
    active: true,
    region: 'Asia & Middle East',
  },
  AU: {
    code: 'AU',
    displayName: 'Australia (+61)',
    countryName: 'Australia',
    flag: '🇦🇺',
    currency: 'AUD',
    dialPrefix: '61',
    localDigits: 9,
    placeholder: '0412 345 678',
    depositMethods: ['card'],
    active: true,
    region: 'Oceania',
  },
  NZ: {
    code: 'NZ',
    displayName: 'New Zealand (+64)',
    countryName: 'New Zealand',
    flag: '🇳🇿',
    currency: 'NZD',
    dialPrefix: '64',
    localDigits: 9,
    minLocalDigits: 8,
    maxLocalDigits: 10,
    placeholder: '021 123 4567',
    depositMethods: ['card'],
    active: true,
    region: 'Oceania',
  },
};

export const ACTIVE_COUNTRIES: CountrySpec[] = Object.values(COUNTRY_SPECS)
  .filter((c) => c.active)
  .sort((a, b) => a.countryName.localeCompare(b.countryName));

export function getCountryByCode(code?: string | null): CountrySpec {
  const upper = (code || '').trim().toUpperCase();
  if (upper && upper in COUNTRY_SPECS) {
    return COUNTRY_SPECS[upper];
  }
  return COUNTRY_SPECS.US;
}

export function getCountryByCurrency(currency?: string | null): CountrySpec {
  const upper = (currency || '').trim().toUpperCase();
  return ACTIVE_COUNTRIES.find((c) => c.currency === upper) ?? COUNTRY_SPECS.US;
}

export function detectDefaultCountryCode(): CountryCode {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const tzMap: Array<[string, string]> = [
      ['Africa/Dar_es_Salaam', 'TZ'],
      ['Africa/Kampala', 'UG'],
      ['Africa/Nairobi', 'KE'],
      ['Africa/Kigali', 'RW'],
      ['Africa/Lagos', 'NG'],
      ['Africa/Accra', 'GH'],
      ['Africa/Johannesburg', 'ZA'],
      ['Africa/Addis_Ababa', 'ET'],
      ['Africa/Cairo', 'EG'],
      ['Africa/Casablanca', 'MA'],
      ['Europe/London', 'GB'],
      ['Europe/Berlin', 'DE'],
      ['Europe/Paris', 'FR'],
      ['Europe/Madrid', 'ES'],
      ['Europe/Rome', 'IT'],
      ['Europe/Amsterdam', 'NL'],
      ['Europe/Lisbon', 'PT'],
      ['Europe/Brussels', 'BE'],
      ['Europe/Zurich', 'CH'],
      ['Europe/Stockholm', 'SE'],
      ['Europe/Warsaw', 'PL'],
      ['Europe/Istanbul', 'TR'],
      ['America/Toronto', 'CA'],
      ['America/Vancouver', 'CA'],
      ['America/Sao_Paulo', 'BR'],
      ['America/Mexico_City', 'MX'],
      ['America/Buenos_Aires', 'AR'],
      ['America/Bogota', 'CO'],
      ['Asia/Dubai', 'AE'],
      ['Asia/Riyadh', 'SA'],
      ['Asia/Qatar', 'QA'],
      ['Asia/Kolkata', 'IN'],
      ['Asia/Karachi', 'PK'],
      ['Asia/Tokyo', 'JP'],
      ['Asia/Seoul', 'KR'],
      ['Asia/Shanghai', 'CN'],
      ['Asia/Singapore', 'SG'],
      ['Asia/Kuala_Lumpur', 'MY'],
      ['Asia/Bangkok', 'TH'],
      ['Asia/Jakarta', 'ID'],
      ['Asia/Manila', 'PH'],
      ['Australia/Sydney', 'AU'],
      ['Pacific/Auckland', 'NZ'],
    ];
    for (const [prefix, code] of tzMap) {
      if (tz === prefix) return code;
    }
    if (typeof navigator !== 'undefined' && navigator.language) {
      const regionPart = navigator.language.split('-')[1]?.toUpperCase();
      if (regionPart && regionPart in COUNTRY_SPECS) return regionPart;
    }
  } catch {
    // ignore in non-browser contexts
  }
  return 'US';
}

export interface MobileNetwork {
  id: 'VODACOM' | 'TIGO' | 'AIRTEL' | 'HALOTEL';
  name: string;
  wallet: string;
  gateway: string;
}

const NETWORKS: Record<MobileNetwork['id'], MobileNetwork> = {
  VODACOM: { id: 'VODACOM', name: 'Vodacom', wallet: 'M-Pesa', gateway: 'SonicPesa' },
  TIGO: { id: 'TIGO', name: 'Tigo', wallet: 'Mixx by Yas', gateway: 'TaifaPay' },
  AIRTEL: { id: 'AIRTEL', name: 'Airtel', wallet: 'Airtel Money', gateway: 'TaifaPay' },
  HALOTEL: { id: 'HALOTEL', name: 'Halotel', wallet: 'HaloPesa', gateway: 'TaifaPay' },
};

const TZ_PREFIX_TO_NET = new Map<string, MobileNetwork>([
  ['074', NETWORKS.VODACOM],
  ['075', NETWORKS.VODACOM],
  ['076', NETWORKS.VODACOM],
  ['079', NETWORKS.VODACOM],
  ['071', NETWORKS.TIGO],
  ['065', NETWORKS.TIGO],
  ['067', NETWORKS.TIGO],
  ['077', NETWORKS.TIGO],
  ['078', NETWORKS.AIRTEL],
  ['068', NETWORKS.AIRTEL],
  ['069', NETWORKS.AIRTEL],
  ['061', NETWORKS.HALOTEL],
  ['062', NETWORKS.HALOTEL],
]);

export const NetworkHelper = {
  allNetworks(): MobileNetwork[] {
    return [NETWORKS.VODACOM, NETWORKS.TIGO, NETWORKS.AIRTEL, NETWORKS.HALOTEL];
  },

  detectNetwork(raw?: string | null): MobileNetwork | null {
    if (!raw) return null;
    const digits = raw.replace(/\D/g, '');
    if (digits.length < 3) return null;
    const local = digits.startsWith('255') ? `0${digits.slice(3)}` : digits;
    if (local.length < 3) return null;
    return TZ_PREFIX_TO_NET.get(local.slice(0, 3)) ?? null;
  },

  formatLocalPhone(raw: string): string {
    let digits = raw.replace(/\D/g, '');
    if (digits.startsWith('255')) digits = `0${digits.slice(3)}`;
    if (!digits.startsWith('0') && (digits.startsWith('6') || digits.startsWith('7'))) {
      digits = `0${digits}`;
    }
    digits = digits.slice(0, 10);
    if (digits.length <= 4) return digits;
    if (digits.length <= 7) return `${digits.slice(0, 4)} ${digits.slice(4)}`;
    return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
  },
};

export const CountryHelper = {
  normalizePhoneForCountry(raw: string, country: CountrySpec): string | null {
    let digits = raw.replace(/\D/g, '');
    if (!digits) return null;
    if (digits.startsWith(country.dialPrefix) && digits.length > country.dialPrefix.length + 5) {
      digits = digits.slice(country.dialPrefix.length);
    }
    if (country.code !== 'US' && country.code !== 'CA' && digits.startsWith('0')) {
      digits = digits.slice(1);
    }
    const minLen = country.minLocalDigits ?? country.localDigits;
    const maxLen = country.maxLocalDigits ?? country.localDigits;
    if (digits.length < minLen || digits.length > maxLen) return null;

    if (country.code === 'TZ') {
      if (!digits.startsWith('6') && !digits.startsWith('7')) return null;
      return `${country.dialPrefix}${digits}`;
    }
    if (country.code === 'UG') {
      if (!digits.startsWith('7')) return null;
      return `${country.dialPrefix}${digits}`;
    }
    if (country.code === 'KE') {
      if (!digits.startsWith('7') && !digits.startsWith('1')) return null;
      return `${country.dialPrefix}${digits}`;
    }
    if (country.code === 'RW') {
      if (!digits.startsWith('7')) return null;
      return `${country.dialPrefix}${digits}`;
    }
    if (country.code === 'NG') {
      if (!digits.startsWith('7') && !digits.startsWith('8') && !digits.startsWith('9')) return null;
      return `${country.dialPrefix}${digits}`;
    }
    if (country.code === 'GH') {
      if (!digits.startsWith('2') && !digits.startsWith('5') && !digits.startsWith('3')) return null;
      return `${country.dialPrefix}${digits}`;
    }
    if (country.code === 'ZA') {
      if (!digits.startsWith('6') && !digits.startsWith('7') && !digits.startsWith('8')) return null;
      return `${country.dialPrefix}${digits}`;
    }
    return `${country.dialPrefix}${digits}`;
  },

  formatDisplayPhone(e164Digits?: string | null): string {
    if (!e164Digits) return '';
    const d = e164Digits.replace(/\D/g, '');
    if (d.startsWith('255') && d.length === 12) {
      return `0${d.slice(3, 6)} ${d.slice(6, 9)} ${d.slice(9, 12)}`;
    }
    if (d.startsWith('256') && d.length === 12) {
      return `0${d.slice(3, 6)} ${d.slice(6, 9)} ${d.slice(9, 12)}`;
    }
    if (d.startsWith('254') && d.length === 12) {
      return `+254 ${d.slice(3, 6)} ${d.slice(6, 9)} ${d.slice(9, 12)}`;
    }
    return d ? `+${d}` : '';
  },

  trustedBadge(countryCode?: string | null, lang: Lang = Lang.EN): string {
    const spec = getCountryByCode(countryCode);
    const sw = lang === Lang.SW;
    return sw
      ? `${spec.flag} Inaaminika ${spec.countryName}`
      : `${spec.flag} Trusted in ${spec.countryName}`;
  },

  trustedStatement(
    countryCode?: string | null,
    currency?: string | null,
    lang: Lang = Lang.EN
  ): string {
    const spec = getCountryByCode(countryCode);
    const curr = (currency || spec.currency || 'USD').toUpperCase();
    const sw = lang === Lang.SW;
    const isUssd = spec.code === 'TZ' || spec.code === 'UG';
    if (isUssd) {
      return sw
        ? `${spec.flag} Inaaminika nchini ${spec.countryName} — Malipo ya haraka kwa Simu na Kadi katika ${curr}, michezo 18+ na uwazi kamili.`
        : `${spec.flag} Trusted in ${spec.countryName} — Verified Mobile Money & Card payouts in ${curr}, provably fair games & 18+ player protection.`;
    }
    return sw
      ? `${spec.flag} Inaaminika nchini ${spec.countryName} — Malipo salama ya Mastercard/Visa katika ${curr}, odds za moja kwa moja na ulinzi wa 18+.`
      : `${spec.flag} Trusted in ${spec.countryName} — Encrypted Mastercard & Visa payouts in ${curr}, transparent odds & 18+ responsible play.`;
  },
};

export const PhoneAuthHelper = {
  validPin(pin: string): boolean {
    return /^\d{4}$/.test(pin);
  },
};

const TICKET_CHARSET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function randomFromCharset(length: number): string {
  let out = '';
  const buf = new Uint32Array(length);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(buf);
    for (let i = 0; i < length; i++) {
      out += TICKET_CHARSET[buf[i] % TICKET_CHARSET.length];
    }
  } else {
    for (let i = 0; i < length; i++) {
      out += TICKET_CHARSET[Math.floor(Math.random() * TICKET_CHARSET.length)];
    }
  }
  return out;
}

export const TicketCodeHelper = {
  countryPrefix(countryCode?: string | null): string {
    return getCountryByCode(countryCode).code;
  },

  countryNameFromPrefix(prefix?: string | null): string {
    return getCountryByCode(prefix).countryName;
  },

  generateTicketId(): string {
    return `W${randomFromCharset(7)}`;
  },

  buildVerificationCode(countryPrefix: string, ticketId: string): string {
    const p = this.countryPrefix(countryPrefix);
    const body = ticketId.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 8);
    const suffix = randomFromCharset(3);
    return `${p}${body}${suffix}`;
  },

  maskPhone(phone?: string | null): string {
    const d = (phone || '').replace(/\D/g, '');
    if (d.length < 7) return 'WinPari Winner';
    const prefix = d.slice(0, 3);
    const tail = d.slice(-3);
    return `+${prefix} *** ${tail}`;
  },
};

export type PaymentGatewayChoice = 'ABLINER';

export interface DepositChannelInfo {
  id: string;
  name: string;
  wallet: string;
  gateway: string;
}

export interface DepositRouting {
  method: DepositMethodType;
  network: DepositChannelInfo;
  gateway: PaymentGatewayChoice;
  gatewayLabel: string;
}

export const PaymentRouting = {
  supportsUssdPush(countryCode?: string | null): boolean {
    const upper = (countryCode || '').trim().toUpperCase();
    return upper === 'TZ' || upper === 'UG';
  },

  availableDepositMethods(countryCode?: string | null): DepositMethodType[] {
    return this.supportsUssdPush(countryCode) ? ['ussd', 'card'] : ['card'];
  },

  resolveDepositRouting(
    phoneDigits: string,
    country: CountrySpec = COUNTRY_SPECS.TZ,
    preferredMethod: DepositMethodType = 'ussd'
  ): DepositRouting {
    const allowedMethods = this.availableDepositMethods(country.code);
    const effectiveMethod: DepositMethodType = allowedMethods.includes(preferredMethod)
      ? preferredMethod
      : 'card';

    if (effectiveMethod === 'card') {
      return {
        method: 'card',
        network: {
          id: 'CARD',
          name: 'Mastercard / Visa',
          wallet: 'Mastercard / Card Checkout',
          gateway: 'Abliner',
        },
        gateway: 'ABLINER',
        gatewayLabel: 'Abliner Mastercard',
      };
    }

    if (country.code === 'UG') {
      const d = phoneDigits.replace(/\D/g, '');
      const local = d.startsWith('256') ? `0${d.slice(3)}` : d;
      const isAirtelUg = local.startsWith('070') || local.startsWith('074') || local.startsWith('075');
      return {
        method: 'ussd',
        network: {
          id: isAirtelUg ? 'AIRTEL' : 'MTN',
          name: isAirtelUg ? 'Airtel UG' : 'MTN MoMo',
          wallet: isAirtelUg ? 'Airtel Money UG' : 'MTN Mobile Money',
          gateway: 'Abliner',
        },
        gateway: 'ABLINER',
        gatewayLabel: 'Abliner USSD Push',
      };
    }

    const net = NetworkHelper.detectNetwork(phoneDigits) ?? NETWORKS.VODACOM;
    return {
      method: 'ussd',
      network: {
        ...net,
        gateway: 'Abliner',
      },
      gateway: 'ABLINER',
      gatewayLabel: 'Abliner USSD Push',
    };
  },
};

export const DEFAULT_PAYOUT_CONFIG: PayoutConfig = {
  minLegs: 3,
  minOddsPerLeg: 1.3,
  bonusRules: [
    { minLegs: 3, pct: 3.0 },
    { minLegs: 4, pct: 5.0 },
    { minLegs: 5, pct: 10.0 },
    { minLegs: 6, pct: 15.0 },
    { minLegs: 8, pct: 25.0 },
    { minLegs: 10, pct: 40.0 },
    { minLegs: 12, pct: 60.0 },
    { minLegs: 15, pct: 80.0 },
    { minLegs: 20, pct: 100.0 },
  ],
  taxEnabled: true,
  taxRate: 10.0,
  taxIncludeBonus: false,
  maxPayout: 50_000_000.0,
};

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export const PayoutCalculator = {
  calculatePayout(
    stake: number,
    selections: Selection[],
    cfg: PayoutConfig = DEFAULT_PAYOUT_CONFIG,
    isBetBuilder = false,
    freeBetStake = 0.0
  ): Payout {
    if (!Number.isFinite(stake) || stake <= 0 || selections.length === 0) {
      return {
        totalOdds: 0,
        validLegs: 0,
        bonusPct: 0,
        rawPayout: 0,
        winBonus: 0,
        gross: 0,
        taxable: 0,
        tax: 0,
        payout: 0,
        taxEnabled: cfg.taxEnabled,
        taxRate: cfg.taxRate,
      };
    }

    const totalOdds = selections.reduce((acc, s) => acc * s.price, 1.0);
    const validLegsCount = isBetBuilder
      ? (() => {
          const matchGroups = new Map<string, Selection[]>();
          for (const sel of selections) {
            const list = matchGroups.get(sel.matchId) ?? [];
            list.push(sel);
            matchGroups.set(sel.matchId, list);
          }
          let count = 0;
          matchGroups.forEach((legs) => {
            const combined = legs.reduce((a, b) => a * b.price, 1.0);
            if (combined >= cfg.minOddsPerLeg) count++;
          });
          return count;
        })()
      : selections.filter((s) => s.price >= cfg.minOddsPerLeg).length;

    let bonusPct = 0.0;
    const sortedRules: BonusRule[] = [...cfg.bonusRules].sort((a, b) => a.minLegs - b.minLegs);
    for (const rule of sortedRules) {
      if (validLegsCount >= rule.minLegs && rule.pct > bonusPct) {
        bonusPct = rule.pct;
      }
    }

    const isFreeBet = freeBetStake > 0.0;
    const rawPayout = isFreeBet
      ? Math.max(0.0, round2(stake * (totalOdds - 1.0)))
      : round2(stake * totalOdds);
    const winBonus = !isFreeBet && bonusPct > 0.0 ? round2((rawPayout * bonusPct) / 100.0) : 0.0;
    let gross = round2(rawPayout + winBonus);
    if (cfg.maxPayout > 0.0 && gross > cfg.maxPayout) {
      gross = cfg.maxPayout;
    }

    let taxable = 0.0;
    let tax = 0.0;
    if (cfg.taxEnabled && cfg.taxRate > 0.0) {
      const effectiveStake = isFreeBet ? 0.0 : stake;
      const base = cfg.taxIncludeBonus ? gross : rawPayout;
      taxable = Math.max(0.0, round2(base - effectiveStake));
      tax = round2((taxable * cfg.taxRate) / 100.0);
    }

    const finalPayout = Math.max(0.0, round2(gross - tax));
    return {
      totalOdds,
      validLegs: validLegsCount,
      bonusPct,
      rawPayout,
      winBonus,
      gross,
      taxable,
      tax,
      payout: finalPayout,
      taxEnabled: cfg.taxEnabled,
      taxRate: cfg.taxRate,
    };
  },
};

export const BetBuilderHelper = {
  buildGroups(selections: Selection[]): Array<{ matchId: string; matchLabel: string; legs: Selection[]; combinedOdds: number }> {
    const map = new Map<string, Selection[]>();
    for (const s of selections) {
      const list = map.get(s.matchId) ?? [];
      list.push(s);
      map.set(s.matchId, list);
    }
    return Array.from(map.entries()).map(([matchId, legs]) => ({
      matchId,
      matchLabel: legs[0]?.matchLabel || '',
      legs,
      combinedOdds: legs.reduce((acc, l) => acc * l.price, 1.0),
    }));
  },

  hasSameMatchMultiple(selections: Selection[]): boolean {
    const counts = new Map<string, number>();
    for (const s of selections) {
      counts.set(s.matchId, (counts.get(s.matchId) ?? 0) + 1);
    }
    for (const v of counts.values()) {
      if (v > 1) return true;
    }
    return false;
  },
};

export const SystemBetCalculator = {
  nCr(n: number, k: number): number {
    if (k < 0 || k > n) return 0;
    if (k === 0 || k === n) return 1;
    let res = 1;
    for (let i = 1; i <= Math.min(k, n - k); i++) {
      res = Math.floor((res * (n - i + 1)) / i);
    }
    return res;
  },

  optionsFor(selections: Selection[]): SystemBetOption[] {
    const n = selections.length;
    if (n < 3) return [];
    const distinctMatches = new Set(selections.map((s) => s.matchId)).size;
    if (distinctMatches < n) return [];
    const options: SystemBetOption[] = [];
    for (let k = 2; k < n; k++) {
      const c = this.nCr(n, k);
      if (c >= 2 && c <= 120) {
        options.push({ k, n, combinations: c, label: `System ${k}/${n} (${c} bets)` });
      }
    }
    return options;
  },

  calculateSystemPayout(
    totalStake: number,
    selections: Selection[],
    k: number,
    cfg: PayoutConfig = DEFAULT_PAYOUT_CONFIG
  ): Payout {
    const n = selections.length;
    const combos = this.generateCombinations(selections, k);
    if (combos.length === 0 || totalStake <= 0) {
      return PayoutCalculator.calculatePayout(0, [], cfg);
    }
    const perComboStake = totalStake / combos.length;
    let rawSum = 0.0;
    let avgOdds = 0.0;
    for (const combo of combos) {
      const odds = combo.reduce((acc, s) => acc * s.price, 1.0);
      avgOdds += odds;
      rawSum += perComboStake * odds;
    }
    rawSum = round2(rawSum);
    const totalOdds = round2(avgOdds / combos.length);
    let tax = 0.0;
    let taxable = 0.0;
    if (cfg.taxEnabled && cfg.taxRate > 0.0) {
      taxable = Math.max(0.0, round2(rawSum - totalStake));
      tax = round2((taxable * cfg.taxRate) / 100.0);
    }
    const finalPayout = Math.max(0.0, round2(Math.min(rawSum, cfg.maxPayout) - tax));
    return {
      totalOdds,
      validLegs: n,
      bonusPct: 0.0,
      rawPayout: rawSum,
      winBonus: 0.0,
      gross: rawSum,
      taxable,
      tax,
      payout: finalPayout,
      taxEnabled: cfg.taxEnabled,
      taxRate: cfg.taxRate,
    };
  },

  generateCombinations<T>(items: T[], k: number): T[][] {
    if (k <= 0 || k > items.length) return [];
    const result: T[][] = [];
    const current: T[] = [];
    function backtrack(start: number) {
      if (current.length === k) {
        result.push([...current]);
        return;
      }
      for (let i = start; i < items.length; i++) {
        current.push(items[i]);
        backtrack(i + 1);
        current.pop();
      }
    }
    backtrack(0);
    return result;
  },
};

export const CashoutHelper = {
  quoteForBet(bet: BetRow, liveMatchesById: Map<string, MatchRow>): CashoutQuote {
    if (bet.status !== 'pending') {
      return {
        eligible: false,
        reason: 'Tiketi imeshakamilika',
        amount: 0,
        wonLegs: 0,
        pendingLegs: 0,
        lostLegs: 0,
        cashoutPct: 0,
      };
    }
    if (bet.freeBetAmount > 0) {
      return {
        eligible: false,
        reason: 'Cash Out haipatikani kwa Free Bet',
        amount: 0,
        wonLegs: 0,
        pendingLegs: 0,
        lostLegs: 0,
        cashoutPct: 0,
      };
    }
    const lost = bet.legs.filter((l) => l.result === 'lost').length;
    if (lost > 0) {
      return {
        eligible: false,
        reason: 'Mechi moja imeshapoteza',
        amount: 0,
        wonLegs: 0,
        pendingLegs: 0,
        lostLegs: lost,
        cashoutPct: 0,
      };
    }

    const wonLegs = bet.legs.filter((l) => l.result === 'won').length;
    const pendingLegs = bet.legs.filter((l) => l.result === 'pending').length;

    let liveMomentum = 1.0;
    for (const leg of bet.legs) {
      if (leg.result === 'pending') {
        const match = liveMatchesById.get(leg.matchId);
        if (match && match.status === 'live') {
          const homeAhead = match.homeScore > match.awayScore;
          const awayAhead = match.awayScore > match.homeScore;
          const lbl = leg.selectionLabel.trim().toLowerCase();
          if (lbl === '1' && homeAhead) liveMomentum *= 1.18;
          else if (lbl === '2' && awayAhead) liveMomentum *= 1.18;
          else if (lbl === 'x' && match.homeScore === match.awayScore) liveMomentum *= 1.14;
          else if ((lbl === '1' && awayAhead) || (lbl === '2' && homeAhead)) liveMomentum *= 0.72;
          else liveMomentum *= 0.96;
        }
      }
    }

    const progressRatio = bet.legs.length === 0 ? 0 : wonLegs / bet.legs.length;
    const baseFactor = (0.76 + progressRatio * 0.18) * Math.min(Math.max(liveMomentum, 0.55), 1.3);
    const wonOdds = bet.legs
      .filter((l) => l.result === 'won')
      .reduce((acc, l) => acc * l.price, 1.0);
    const fairEarned = bet.stake * wonOdds * 0.92;
    const riskAdjusted = bet.finalPayout * baseFactor * (wonLegs > 0 ? 0.52 + progressRatio * 0.42 : 0.25);

    let quote = Math.max(bet.stake * 0.65, Math.max(fairEarned * 0.85, riskAdjusted));
    quote = Math.min(quote, bet.finalPayout * 0.93);
    const rounded = Math.round(quote * 100) / 100;
    const pct = bet.finalPayout > 0 ? Math.min(99, Math.max(1, Math.round((rounded / bet.finalPayout) * 100))) : 0;

    return {
      eligible: rounded >= 50.0,
      reason: '',
      amount: rounded,
      wonLegs,
      pendingLegs,
      lostLegs: 0,
      cashoutPct: pct,
    };
  },
};

export interface OddSlot {
  header: string;
  odd: Odd | null;
}

export interface MarketRow {
  marketName: string;
  headers: string[];
  slots: OddSlot[];
}

export const MarketViewHelper = {
  matchesCode(marketCode: string, wantCode: string): boolean {
    const code = marketCode.trim().toUpperCase();
    const want = wantCode.trim().toUpperCase();
    if (want === 'ALL') return true;
    if (want === '1X2') return code === '1X2' || code === 'ML';
    if (want === 'GG/NG' || want === 'BTTS') return code === 'GG/NG' || code === 'BTTS' || code.includes('BOTH TEAMS');
    if (want.startsWith('O/U') || want === 'TOTAL') {
      return code === want || code.startsWith('O/U') || code === 'TOTAL';
    }
    return code === want;
  },

  pickFeaturedRow(match: MatchRow, preferredMarket = 'all'): MarketRow {
    const want = (preferredMarket || 'all').trim().toUpperCase();
    const preferred =
      want !== 'ALL'
        ? match.markets.find((mk) => mk.code.trim().toUpperCase() === want) ??
          match.markets.find((mk) => this.matchesCode(mk.code, want))
        : undefined;

    const m =
      preferred ??
      match.markets.find((mk) => mk.code === '1X2') ??
      match.markets.find((mk) => mk.code === 'ML') ??
      match.markets[0];
    if (!m) return { marketName: '1X2', headers: ['1', 'X', '2'], slots: [] };

    if (m.code === '1X2') {
      const headers = ['1', 'X', '2'];
      return {
        marketName: m.name,
        headers,
        slots: headers.map((h) => ({ header: h, odd: m.odds.find((o) => o.label === h) ?? null })),
      };
    }

    if (m.code === 'DC') {
      const headers = ['1X', '12', 'X2'];
      return {
        marketName: m.name,
        headers,
        slots: headers.map((h) => ({ header: h, odd: m.odds.find((o) => o.label === h) ?? null })),
      };
    }

    const top = m.odds.slice(0, 3);
    return {
      marketName: m.name,
      headers: top.map((o) => o.label),
      slots: top.map((o) => ({ header: o.label, odd: o })),
    };
  },

  totalOddsCount(match: MatchRow): number {
    return match.markets.reduce((sum, mk) => sum + mk.odds.length, 0);
  },
};

export interface QuickMatchSummary {
  featuredCount: number;
  upcomingCount: number;
  upcoming6hCount: number;
  liveCount: number;
}

export const MatchFilterHelper = {
  normalizeStatus(status?: string | null): string {
    return (status || '').trim().toLowerCase();
  },

  isLive(m: MatchRow): boolean {
    const s = this.normalizeStatus(m.status);
    return s === 'live' || s === 'in_play';
  },

  isUpcoming(m: MatchRow): boolean {
    const s = this.normalizeStatus(m.status);
    return s === 'scheduled' || s === 'upcoming';
  },

  isFinished(m: MatchRow): boolean {
    const s = this.normalizeStatus(m.status);
    return s === 'finished' || s === 'ft' || s === 'aet' || s === 'pen' || s === 'ended' || s === 'post';
  },

  bySport(matches: MatchRow[], sportSlug: string): MatchRow[] {
    if (!sportSlug || sportSlug === 'all') return matches;
    const want = sportSlug.trim().toLowerCase();
    return matches.filter((m) => {
      const s = m.league.sport.slug.trim().toLowerCase();
      if (want === 'efootball') return s === 'efootball' || s === 'esoccer';
      return s === want;
    });
  },

  withMarketAndOdds(matches: MatchRow[], marketFilter: string, maxOdds: number | null): MatchRow[] {
    return matches.filter((m) => {
      if (marketFilter !== 'all') {
        if (!m.markets.some((mk) => MarketViewHelper.matchesCode(mk.code, marketFilter))) return false;
      }
      if (maxOdds != null) {
        const scopedMarkets =
          marketFilter !== 'all'
            ? m.markets.filter((mk) => MarketViewHelper.matchesCode(mk.code, marketFilter))
            : m.markets;
        const prices = scopedMarkets.flatMap((mk) => mk.odds).map((o) => o.price);
        if (!prices.some((p) => p <= maxOdds)) return false;
      }
      return true;
    });
  },

  withinHours(matches: MatchRow[], hours: number, nowMs = Date.now()): MatchRow[] {
    const cutoff = nowMs + hours * 3_600_000;
    return matches.filter((m) => {
      const t = TimeFormatter.parseIsoMs(m.kickoff);
      if (t == null) return false;
      return t >= nowMs - 1_800_000 && t <= cutoff;
    });
  },

  upcomingWindow(matches: MatchRow[], windowKey: string, nowMs = Date.now()): MatchRow[] {
    if (windowKey === 'all') return matches;
    const eatFmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Dar_es_Salaam',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const todayStr = eatFmt.format(new Date(nowMs));
    const tomorrowStr = eatFmt.format(new Date(nowMs + 86_400_000));

    return matches.filter((m) => {
      const ms = TimeFormatter.parseIsoMs(m.kickoff);
      if (ms == null) return false;
      if (windowKey === '1h') return ms >= nowMs - 600_000 && ms <= nowMs + 1 * 3_600_000;
      if (windowKey === '3h') return ms >= nowMs - 600_000 && ms <= nowMs + 3 * 3_600_000;
      if (windowKey === '6h') return ms >= nowMs - 1_800_000 && ms <= nowMs + 6 * 3_600_000;
      const dateStr = eatFmt.format(new Date(ms));
      if (windowKey === 'today') return dateStr === todayStr;
      if (windowKey === 'tomorrow') return dateStr === tomorrowStr;
      if (windowKey === 'weekend') {
        const wd = new Intl.DateTimeFormat('en-US', {
          timeZone: 'Africa/Dar_es_Salaam',
          weekday: 'short',
        }).format(new Date(ms));
        return wd === 'Fri' || wd === 'Sat' || wd === 'Sun';
      }
      return true;
    });
  },

  search(matches: MatchRow[], query: string): MatchRow[] {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return matches.filter(
      (m) =>
        m.home.name.toLowerCase().includes(q) ||
        m.away.name.toLowerCase().includes(q) ||
        m.league.name.toLowerCase().includes(q) ||
        (m.league.country || '').toLowerCase().includes(q)
    );
  },

  sortByKickoff(matches: MatchRow[]): MatchRow[] {
    return [...matches].sort(
      (a, b) => (TimeFormatter.parseIsoMs(a.kickoff) ?? Number.MAX_SAFE_INTEGER) - (TimeFormatter.parseIsoMs(b.kickoff) ?? Number.MAX_SAFE_INTEGER)
    );
  },

  leaguePriority(league: League): number {
    const n = league.name.toLowerCase();
    const id = league.id.toLowerCase();
    const country = (league.country || '').toLowerCase();
    if (n.includes('nbc premier') || id.includes('tz-nbc')) return 1;
    if (n === 'premier league' || id.includes('eng.1') || id.includes('eng-epl') || (n.includes('premier league') && country.includes('england'))) return 2;
    if (n.includes('champions league') || id.includes('uefa.champions') || id.includes('ucl')) return 3;
    if (n.includes('europa league') || n.includes('conference league')) return 4;
    if (n.includes('laliga') || n.includes('la liga') || id.includes('esp.1') || id.includes('esp-liga')) return 5;
    if (n === 'serie a' || id.includes('ita.1') || id.includes('ita-seriea')) return 6;
    if (n.includes('bundesliga') || id.includes('ger.1')) return 7;
    if (n.includes('ligue 1') || id.includes('fra.1')) return 8;
    if (n.includes('caf') || country.includes('tanzania') || country.includes('uganda')) return 9;
    if (n === 'nba' || id.includes('nba')) return 10;
    if (n === 'mls' || id.includes('usa.1')) return 11;
    if (league.sport.slug === 'basketball') return 12;
    if (league.sport.slug === 'tennis') return 13;
    if (league.sport.slug === 'cricket') return 14;
    if (league.sport.slug === 'hockey') return 15;
    if (league.sport.slug === 'efootball') return 16;
    return 50;
  },

  groupAndSortByLeague(matches: MatchRow[]): Array<{ league: League; matches: MatchRow[]; liveCount: number }> {
    const map = new Map<string, { league: League; matches: MatchRow[]; liveCount: number }>();
    for (const m of matches) {
      const isLiveMatch = this.isLive(m);
      const existing = map.get(m.league.id);
      if (existing) {
        existing.matches.push(m);
        if (isLiveMatch) existing.liveCount += 1;
      } else {
        map.set(m.league.id, {
          league: m.league,
          matches: [m],
          liveCount: isLiveMatch ? 1 : 0,
        });
      }
    }

    const groups = Array.from(map.values());
    for (const g of groups) {
      g.matches.sort((a, b) => {
        const al = this.isLive(a) ? 0 : 1;
        const bl = this.isLive(b) ? 0 : 1;
        if (al !== bl) return al - bl;
        if (al === 0) {
          return (b.liveMinute ?? 0) - (a.liveMinute ?? 0);
        }
        return (
          (TimeFormatter.parseIsoMs(a.kickoff) ?? Number.MAX_SAFE_INTEGER) -
          (TimeFormatter.parseIsoMs(b.kickoff) ?? Number.MAX_SAFE_INTEGER)
        );
      });
    }

    groups.sort((a, b) => {
      const pa = this.leaguePriority(a.league);
      const pb = this.leaguePriority(b.league);
      if (pa !== pb) return pa - pb;
      if (a.liveCount !== b.liveCount) return b.liveCount - a.liveCount;
      return a.league.name.localeCompare(b.league.name);
    });

    return groups;
  },

  summary(matches: MatchRow[], nowMs = Date.now()): QuickMatchSummary {
    const upcoming = matches.filter((m) => this.isUpcoming(m));
    const live = matches.filter((m) => this.isLive(m));
    const upcoming6h = this.withinHours(upcoming, 6, nowMs);
    const featured = upcoming.length + live.length;
    return {
      featuredCount: featured,
      upcomingCount: upcoming.length,
      upcoming6hCount: upcoming6h.length,
      liveCount: live.length,
    };
  },
};

const TZ = 'Africa/Dar_es_Salaam';

export const TimeFormatter = {
  parseIsoMs(iso?: string | null): number | null {
    if (!iso) return null;
    const ms = Date.parse(iso);
    return Number.isNaN(ms) ? null : ms;
  },

  kickoffDateAndTime(iso?: string | null): { date: string; time: string } {
    const ms = this.parseIsoMs(iso);
    if (ms == null) return { date: '', time: '' };
    const d = new Date(ms);
    const date = new Intl.DateTimeFormat('en-GB', {
      timeZone: TZ,
      weekday: 'short',
      day: '2-digit',
      month: '2-digit',
    }).format(d);
    const time = new Intl.DateTimeFormat('en-GB', {
      timeZone: TZ,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(d);
    return { date, time };
  },

  ticketTime(iso?: string | null): string {
    const ms = this.parseIsoMs(iso);
    if (ms == null) return iso || '';
    const d = new Date(ms);
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: TZ,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(d);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
    return `${get('day')} ${get('month')} ${get('year')} · ${get('hour')}:${get('minute')}`;
  },

  exactReceiptTime(iso?: string | null): string {
    const ms = this.parseIsoMs(iso);
    if (ms == null) return iso || '';
    const d = new Date(ms);
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: TZ,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(d);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
    return `${get('day')} ${get('month')} ${get('year')} · ${get('hour')}:${get('minute')}:${get('second')} EAT (UTC+3)`;
  },

  statementDate(iso?: string | null): string {
    const ms = this.parseIsoMs(iso);
    if (ms == null) return iso || '';
    const d = new Date(ms);
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: TZ,
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(d);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
    return `${get('day')} ${get('month')}, ${get('hour')}:${get('minute')}`;
  },
};

export const MatchTimeFormatter = {
  normalizeBasketballPeriod(raw?: string | number | null): string {
    if (raw == null) return '';
    const s = String(raw).trim();
    if (!s) return '';
    const lower = s.toLowerCase();
    if (lower === 'ht' || lower.includes('halftime') || lower.includes('half time') || lower === 'half') {
      return 'HT';
    }
    if (lower === 'ft' || lower.includes('ended') || lower.includes('finished') || lower === 'final') {
      return 'FT';
    }
    if (/^q[1-4]$/i.test(s)) return s.toUpperCase();
    if (/^ot\d*$/i.test(s)) return s.toUpperCase();
    if (lower.includes('overtime') || lower === 'ot') return 'OT';
    if (lower.includes('1st') || lower === '1' || lower === 'p1') return 'Q1';
    if (lower.includes('2nd') || lower === '2' || lower === 'p2') return 'Q2';
    if (lower.includes('3rd') || lower === '3' || lower === 'p3') return 'Q3';
    if (lower.includes('4th') || lower === '4' || lower === 'p4') return 'Q4';
    if (/^[5-9]$/.test(s)) {
      const n = Number(s) - 4;
      return n === 1 ? 'OT' : `OT${n}`;
    }
    return s;
  },

  formatBasketballBadge(
    match: Pick<MatchRow, 'livePeriod' | 'liveClock' | 'liveMinute'>,
    compact = false
  ): string {
    const rawPeriod = (match.livePeriod || '').trim();
    const rawClock = (match.liveClock || '').trim();

    if (rawPeriod && /\d{1,2}:\d{2}/.test(rawPeriod)) {
      return compact ? rawPeriod.replace(/\s*·\s*/, ' ') : rawPeriod;
    }

    const period = this.normalizeBasketballPeriod(rawPeriod);
    if (period === 'HT' || period === 'FT') return period;

    const cleanPeriod = period && period.toUpperCase() !== 'LIVE' ? period : '';
    if (cleanPeriod && rawClock) {
      return compact ? `${cleanPeriod} ${rawClock}` : `${cleanPeriod} · ${rawClock}`;
    }
    if (cleanPeriod) return cleanPeriod;
    if (rawClock) return rawClock;
    if (match.liveMinute != null && match.liveMinute > 0) {
      return `${match.liveMinute}'`;
    }
    return 'LIVE';
  },

  formatLiveClockBadge(
    match: Pick<MatchRow, 'liveMinute' | 'livePeriod' | 'liveClock' | 'league'>
  ): string {
    const slug = (match.league?.sport?.slug || 'football').toLowerCase();
    if (slug === 'basketball') {
      return this.formatBasketballBadge(match, false);
    }
    const period = (match.livePeriod || '').trim();
    const clock = (match.liveClock || '').trim();
    if (slug === 'football' || slug === 'efootball') {
      if (period === 'HT') return 'HT';
      const min = match.liveMinute != null && match.liveMinute > 0 ? `${match.liveMinute}'` : '';
      if (min && period && period.toUpperCase() !== 'LIVE') return `${min} · ${period}`;
      return min || period || 'LIVE';
    }
    if (period && clock && !period.includes(clock)) return `${period} · ${clock}`;
    if (period && period.toUpperCase() !== 'LIVE') return period;
    if (clock) return clock;
    if (match.liveMinute != null && match.liveMinute > 1) return `${match.liveMinute}'`;
    return 'LIVE';
  },

  formatCompactLiveTime(
    match: Pick<MatchRow, 'liveMinute' | 'livePeriod' | 'liveClock' | 'league'>
  ): string {
    const slug = (match.league?.sport?.slug || 'football').toLowerCase();
    if (slug === 'basketball') {
      return this.formatBasketballBadge(match, true);
    }
    const period = (match.livePeriod || '').trim();
    if (slug === 'football' || slug === 'efootball') {
      if (period === 'HT') return 'HT';
      return `${match.liveMinute ?? 1}'`;
    }
    if (period && period.toUpperCase() !== 'LIVE') return period;
    if (match.liveClock) return match.liveClock;
    if (match.liveMinute != null && match.liveMinute > 1) return `${match.liveMinute}'`;
    return 'LIVE';
  },
};

export const MoneyFormatter = {
  tsh(amount: number): string {
    const n = Number.isFinite(amount) ? amount : 0;
    return n.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  },

  money(amount: number, currency = 'TZS'): string {
    return `${currency} ${this.tsh(amount)}`;
  },

  intComma(n: number): string {
    return Math.round(n).toLocaleString('en-US');
  },

  signedAmount(amount: number): string {
    return `${amount >= 0 ? '+' : '-'}${this.tsh(Math.abs(amount))}`;
  },
};

export const AviatorLogic = {
  multiplierAt(elapsedMs: number): number {
    if (elapsedMs <= 0) return 1.0;
    const sec = elapsedMs / 1000.0;
    const raw = Math.exp(0.085 * sec);
    return Math.round(Math.max(1.0, raw) * 100) / 100;
  },

  validStake(stake: number, min: number, max: number, balance: number): boolean {
    return Number.isFinite(stake) && stake >= min && stake <= max && stake <= balance;
  },

  fairHash(roundId: string, crashPoint: number): string {
    const seed = `${roundId}:${crashPoint.toFixed(2)}:winpari-fair-v1`;
    let h1 = 0xdeadbeef;
    let h2 = 0x41c6ce57;
    for (let i = 0; i < seed.length; i++) {
      const ch = seed.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    const hex = (v: number) => (v >>> 0).toString(16).padStart(8, '0');
    return `${hex(h1)}${hex(h2)}`.slice(0, 16);
  },
};

export const StatementHelper = {
  typeLabel(type: string, lang: Lang): string {
    const sw = lang === Lang.SW;
    switch (type) {
      case 'deposit':
        return sw ? 'Kuweka' : 'Deposit';
      case 'withdrawal':
        return sw ? 'Kutoa' : 'Withdraw';
      case 'bet_stake':
        return sw ? 'Dau' : 'Bet stake';
      case 'bet_win':
        return sw ? 'Ushindi' : 'Bet win';
      case 'cashout':
        return 'Cash Out';
      case 'aviator_stake':
        return 'Aviator dau';
      case 'aviator_win':
        return 'Aviator ushindi';
      case 'casino_stake':
        return 'Kasino dau';
      case 'casino_win':
        return 'Kasino ushindi';
      case 'casino_refund':
        return sw ? 'Kasino marejesho' : 'Casino refund';
      case 'bonus_credit':
        return 'Bonus';
      default:
        return type;
    }
  },

  toCsv(rows: Array<{ id: string; type: string; amount: number; balanceBefore: number; balanceAfter: number; reference: string | null; description: string | null; createdAt: string }>): string {
    const escape = (raw?: string | null) => {
      if (!raw) return '""';
      const cleaned = raw.trimStart();
      const guarded = ['=', '+', '-', '@', '\t', '\r'].includes(cleaned.charAt(0)) ? `'${raw}` : raw;
      return `"${guarded.replace(/"/g, '""')}"`;
    };
    const header = 'ID,Type,Amount,Balance Before,Balance After,Reference,Description,Created At';
    const body = rows.map((r) =>
      [
        escape(r.id),
        escape(r.type),
        r.amount.toFixed(2),
        r.balanceBefore.toFixed(2),
        r.balanceAfter.toFixed(2),
        escape(r.reference),
        escape(r.description),
        escape(r.createdAt),
      ].join(',')
    );
    return [header, ...body].join('\n');
  },
};

export const StringsDict = {
  t(lang: Lang, key: string): string {
    const sw = lang === Lang.SW;
    switch (key) {
      case 'sports': return sw ? 'Michezo' : 'Sports';
      case 'live': return 'Live';
      case 'aviator': return 'Aviator';
      case 'casino': return sw ? 'Kasino' : 'Casino';
      case 'virtuals': return sw ? 'Michezo pepe' : 'Virtuals';
      case 'promotions': return sw ? 'Ofa' : 'Offers';
      case 'upcoming': return sw ? 'Zijazo' : 'Upcoming';
      case 'help': return sw ? 'Msaada' : 'Help';
      case 'joinNow': return 'JOIN NOW';
      case 'login': return 'LOGIN';
      case 'betslip': return sw ? 'Mkeka' : 'Betslip';
      case 'placeBet': return sw ? 'WEKA DAU' : 'PLACE BET';
      case 'myBets': return sw ? 'Bets Zangu' : 'My Bets';
      case 'wallet': return sw ? 'Pochi' : 'Wallet';
      case 'account': return sw ? 'Akaunti' : 'Account';
      case 'deposit': return sw ? 'Weka Pesa' : 'Deposit';
      case 'withdraw': return sw ? 'Toa Pesa' : 'Withdraw';
      case 'search': return sw ? 'Tafuta' : 'Search';
      case 'menu': return 'Menu';
      case 'home': return 'Home';
      case 'games': return sw ? 'Michezo' : 'Games';
      case 'me': return sw ? 'Mimi' : 'Me';
      case 'jackpot': return 'Jackpot';
      default: return key;
    }
  },
};

export const OddsFormatter = {
  format(decimalPrice: number, fmt: 'decimal' | 'fractional' | 'american' = 'decimal'): string {
    const p = Number.isFinite(decimalPrice) && decimalPrice > 1 ? decimalPrice : 1.01;
    if (fmt === 'decimal') return p.toFixed(2);
    if (fmt === 'american') {
      if (p >= 2.0) return `+${Math.round((p - 1) * 100)}`;
      return `-${Math.round(100 / Math.max(0.01, p - 1))}`;
    }
    // Fractional approximation (nearest /10 or /20 simplified)
    const num = Math.round((p - 1) * 20);
    const den = 20;
    const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
    const g = gcd(num, den) || 1;
    return `${Math.max(1, Math.round(num / g))}/${Math.max(1, Math.round(den / g))}`;
  },
};

export const Cut1Helper = {
  /** Cut-1 Multi-Bet Insurance (#29): 5+ legs with min odds >= 1.25 refunds 100% stake as Free Bet if exactly 1 leg loses */
  isTicketEligible(selections: Selection[]): boolean {
    if (selections.length < 5) return false;
    const uniqueMatches = new Set(selections.map((s) => s.matchId)).size;
    if (uniqueMatches < 5) return false;
    return selections.filter((s) => s.price >= 1.25).length >= 5;
  },

  shouldTriggerRefund(legs: Array<{ result: string; price: number }>, minLegs = 5): boolean {
    if (legs.length < minLegs) return false;
    const lost = legs.filter((l) => l.result === 'lost');
    const wonOrVoid = legs.filter((l) => l.result === 'won' || l.result === 'void');
    return lost.length === 1 && wonOrVoid.length === legs.length - 1;
  },
};

export const TwoUpHelper = {
  /** 2-Up Early Payout (#2): Pre-match 1X2 home ('1') or away ('2') wins early if team leads by 2+ goals */
  isEligibleLeg(marketName: string, selectionLabel: string): boolean {
    const m = marketName.trim().toUpperCase();
    const l = selectionLabel.trim();
    return (m === '1X2' || m === 'FULLTIME RESULT') && (l === '1' || l === '2');
  },

  triggersEarlyPayout(
    marketName: string,
    selectionLabel: string,
    homeScore: number,
    awayScore: number
  ): boolean {
    if (!this.isEligibleLeg(marketName, selectionLabel)) return false;
    const l = selectionLabel.trim();
    if (l === '1' && homeScore - awayScore >= 2) return true;
    if (l === '2' && awayScore - homeScore >= 2) return true;
    return false;
  },
};

export const CurrencyConverter = {
  TZS_TO_UGX: 1.42,
  TZS_RATES: {
    TZS: 1,
    UGX: 1.42,
    KES: 0.05,
    RWF: 0.52,
    NGN: 0.62,
    GHS: 0.006,
    ZAR: 0.007,
    USD: 0.0004,
    EUR: 0.00037,
    GBP: 0.00031,
    CAD: 0.00055,
    AUD: 0.00062,
    NZD: 0.00067,
    CHF: 0.00035,
    SEK: 0.0042,
    PLN: 0.0016,
    TRY: 0.014,
    AED: 0.00147,
    SAR: 0.0015,
    QAR: 0.00145,
    INR: 0.034,
    PKR: 0.11,
    JPY: 0.06,
    CNY: 0.0029,
    KRW: 0.56,
    SGD: 0.00054,
    MYR: 0.0018,
    THB: 0.014,
    IDR: 6.4,
    PHP: 0.023,
    BRL: 0.0023,
    MXN: 0.008,
    ARS: 0.4,
    COP: 1.65,
    ETB: 0.05,
    ZMW: 0.011,
    CDF: 1.12,
    MZN: 0.025,
    BWP: 0.0055,
    XOF: 0.24,
    XAF: 0.24,
    EGP: 0.02,
    MAD: 0.004,
  } as Record<string, number>,
  rateFromTzs(targetCurrency: string): number {
    return this.TZS_RATES[targetCurrency.toUpperCase()] ?? 0.0004;
  },
  convertFromTzs(amountTzs: number, targetCurrency: string): number {
    const code = targetCurrency.toUpperCase();
    const rate = this.rateFromTzs(code);
    const val = amountTzs * rate;
    if (rate < 0.02) {
      return Math.max(1, Math.round(val));
    }
    return Math.round(val);
  },
  convert(amount: number, fromCurrency: string, toCurrency: string): number {
    const fromRate = this.rateFromTzs(fromCurrency);
    const toRate = this.rateFromTzs(toCurrency);
    if (!fromRate || fromCurrency.toUpperCase() === toCurrency.toUpperCase()) return Math.round(amount);
    return Math.max(1, Math.round((amount / fromRate) * toRate));
  },
  limitsForCurrency(currency: string) {
    const code = (currency || 'USD').toUpperCase();
    const rate = this.rateFromTzs(code);
    const isLowUnit = rate < 0.01;
    const minBet = isLowUnit ? 1 : Math.max(1, this.convertFromTzs(500, code));
    const maxBet = isLowUnit ? 2000 : this.convertFromTzs(5_000_000, code);
    const minDeposit = isLowUnit ? 2 : Math.max(1, this.convertFromTzs(1000, code));
    const maxDeposit = isLowUnit ? 5000 : this.convertFromTzs(5_000_000, code);
    const minWithdrawal = isLowUnit ? 5 : Math.max(2, this.convertFromTzs(2000, code));
    const maxWithdrawal = isLowUnit ? 10000 : this.convertFromTzs(10_000_000, code);
    return { minBet, maxBet, minDeposit, maxDeposit, minWithdrawal, maxWithdrawal };
  },
};

