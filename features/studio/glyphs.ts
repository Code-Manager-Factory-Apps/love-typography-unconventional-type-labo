import type { Side } from '../../shared/lang';

const punctuationNames: Record<string, string> = {
  ' ': 'Space', '!': 'Exclamation mark', '"': 'Quotation mark', '#': 'Number sign', '$': 'Dollar sign', '%': 'Percent sign', '&': 'Ampersand', "'": 'Apostrophe', '(': 'Left parenthesis', ')': 'Right parenthesis', '*': 'Asterisk', '+': 'Plus sign', ',': 'Comma', '-': 'Hyphen-minus', '.': 'Full stop', '/': 'Solidus', ':': 'Colon', ';': 'Semicolon', '<': 'Less-than sign', '=': 'Equals sign', '>': 'Greater-than sign', '?': 'Question mark', '@': 'Commercial at', '[': 'Left square bracket', '\\': 'Reverse solidus', ']': 'Right square bracket', '^': 'Circumflex accent', _: 'Low line', '`': 'Grave accent', '{': 'Left curly bracket', '|': 'Vertical line', '}': 'Right curly bracket', '~': 'Tilde',
  '\u060C': 'Arabic comma', '\u061B': 'Arabic semicolon', '\u061F': 'Arabic question mark', '\u0640': 'Arabic tatweel',
};

const arabicNames: Record<string, string> = {
  '\u0621': 'Arabic letter Hamza',
  '\u0622': 'Arabic letter Alef with Madda above',
  '\u0623': 'Arabic letter Alef with Hamza above',
  '\u0624': 'Arabic letter Waw with Hamza above',
  '\u0625': 'Arabic letter Alef with Hamza below',
  '\u0626': 'Arabic letter Yeh with Hamza above',
  '\u0627': 'Arabic letter Alef',
  '\u0628': 'Arabic letter Beh',
  '\u0629': 'Arabic letter Teh Marbuta',
  '\u062A': 'Arabic letter Teh',
  '\u062B': 'Arabic letter Theh',
  '\u062C': 'Arabic letter Jeem',
  '\u062D': 'Arabic letter Hah',
  '\u062E': 'Arabic letter Khah',
  '\u062F': 'Arabic letter Dal',
  '\u0630': 'Arabic letter Thal',
  '\u0631': 'Arabic letter Reh',
  '\u0632': 'Arabic letter Zain',
  '\u0633': 'Arabic letter Seen',
  '\u0634': 'Arabic letter Sheen',
  '\u0635': 'Arabic letter Sad',
  '\u0636': 'Arabic letter Dad',
  '\u0637': 'Arabic letter Tah',
  '\u0638': 'Arabic letter Zah',
  '\u0639': 'Arabic letter Ain',
  '\u063A': 'Arabic letter Ghain',
  '\u0641': 'Arabic letter Feh',
  '\u0642': 'Arabic letter Qaf',
  '\u0643': 'Arabic letter Kaf',
  '\u0644': 'Arabic letter Lam',
  '\u0645': 'Arabic letter Meem',
  '\u0646': 'Arabic letter Noon',
  '\u0647': 'Arabic letter Heh',
  '\u0648': 'Arabic letter Waw',
  '\u0649': 'Arabic letter Alef Maksura',
  '\u064A': 'Arabic letter Yeh',
  '\u064B': 'Arabic Fathatan',
  '\u064C': 'Arabic Dammatan',
  '\u064D': 'Arabic Kasratan',
  '\u064E': 'Arabic Fatha',
  '\u064F': 'Arabic Damma',
  '\u0650': 'Arabic Kasra',
  '\u0651': 'Arabic Shadda',
  '\u0652': 'Arabic Sukun',
  '\u0660': 'Arabic-Indic digit zero',
  '\u0661': 'Arabic-Indic digit one',
  '\u0662': 'Arabic-Indic digit two',
  '\u0663': 'Arabic-Indic digit three',
  '\u0664': 'Arabic-Indic digit four',
  '\u0665': 'Arabic-Indic digit five',
  '\u0666': 'Arabic-Indic digit six',
  '\u0667': 'Arabic-Indic digit seven',
  '\u0668': 'Arabic-Indic digit eight',
  '\u0669': 'Arabic-Indic digit nine',
  '\uFEFB': 'Arabic ligature Lam with Alef',
};

export const latinGlyphs = Array.from({ length: 95 }, (_, index) => String.fromCharCode(index + 32));

export const arabicGlyphs = [
  'ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي',
  'ء', 'أ', 'إ', 'آ', 'ؤ', 'ئ', 'ة', 'ى', 'لا', 'ـ',
  '\u064E', '\u064F', '\u0650', '\u0651', '\u0652', '\u064B', '\u064C', '\u064D',
  '،', '؛', '؟',
  '٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩',
];

export const glyphs = latinGlyphs;

export function glyphsForSide(side: Side): string[] {
  return side === 'ar' ? [...arabicGlyphs, ' '] : latinGlyphs;
}

export function glyphName(glyph: string): string {
  if (glyph === ' ') return 'Space';
  if (/^[A-Z]$/.test(glyph)) return `Latin capital letter ${glyph}`;
  if (/^[a-z]$/.test(glyph)) return `Latin small letter ${glyph}`;
  if (/^[0-9]$/.test(glyph)) return ['Digit zero', 'Digit one', 'Digit two', 'Digit three', 'Digit four', 'Digit five', 'Digit six', 'Digit seven', 'Digit eight', 'Digit nine'][Number(glyph)];
  return arabicNames[glyph] || punctuationNames[glyph] || 'Character';
}
