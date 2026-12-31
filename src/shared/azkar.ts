import type { SurahReaderData } from './types';
import { SURAHS } from './surahs';

export type AzkarCategory =
  | 'morning'
  | 'evening'
  | 'sleep'
  | 'wakeup'
  | 'prayer'
  | 'daily'
  | 'tasbeeh'
  | 'istighfar'
  | 'travel'
  | 'food';

export interface AzkarItem {
  id: string;
  category: AzkarCategory;
  arabic: string;
  translationEn: string;
  referenceEn: string;
  referenceAr: string;
  targetCount: number;
}

export const AZKAR_CATEGORIES: {
  id: AzkarCategory;
  labelEn: string;
  labelAr: string;
}[] = [
  { id: 'morning', labelEn: 'Morning Azkar', labelAr: 'أذكار الصباح' },
  { id: 'evening', labelEn: 'Evening Azkar', labelAr: 'أذكار المساء' },
  { id: 'prayer', labelEn: 'After Prayer', labelAr: 'أذكار بعد الصلاة' },
  { id: 'sleep', labelEn: 'Sleep Azkar', labelAr: 'أذكار النوم' },
  { id: 'wakeup', labelEn: 'Wake-up Azkar', labelAr: 'أذكار الاستيقاظ' },
  { id: 'tasbeeh', labelEn: 'Tasbeeh', labelAr: 'التسبيح' },
  { id: 'istighfar', labelEn: 'Istighfar', labelAr: 'الاستغفار' },
  { id: 'daily', labelEn: 'Daily Remembrance', labelAr: 'أذكار يومية' },
  { id: 'travel', labelEn: 'Travel Azkar', labelAr: 'دعاء السفر' },
  { id: 'food', labelEn: 'Food & Drink', labelAr: 'أذكار الطعام والشراب' },
];

/**
 * Authentic, reference-verified Azkar and Quranic supplications with full Arabic diacritics.
 * No fabricated religious content.
 */
export const VERIFIED_AZKAR: AzkarItem[] = [
  // --- MORNING AZKAR ---
  {
    id: 'azk_morn_kursi',
    category: 'morning',
    arabic:
      'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَنْ ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ',
    translationEn:
      'Allah — there is no deity except Him, the Ever-Living, the Sustainer of all existence. Neither drowsiness overtakes Him nor sleep...',
    referenceEn: 'Quran — Surah Al-Baqarah 2:255 (Ayat al-Kursi)',
    referenceAr: 'سورة البقرة: ٢٥٥ (آية الكرسي)',
    targetCount: 1,
  },
  {
    id: 'azk_morn_asbahna',
    category: 'morning',
    arabic:
      'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ.',
    translationEn:
      'We have reached the morning and at this very time all sovereignty belongs to Allah, and all praise is for Allah. None has the right to be worshipped except Allah, alone, without partner.',
    referenceEn: 'Sahih Muslim 2723',
    referenceAr: 'صحيح مسلم ٢٧٢٣',
    targetCount: 1,
  },
  {
    id: 'azk_morn_fitrah',
    category: 'morning',
    arabic:
      'أَصْبَحْنَا عَلَىٰ فِطْرَةِ الْإِسْلَامِ، وَعَلَىٰ كَلِمَةِ الْإِخْلَاصِ، وَعَلَىٰ دِينِ نَبِيِّنَا مُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ، وَعَلَىٰ مِلَّةِ أَبِينَا إِبْرَاهِيمَ حَنِيفًا مُسْلِمًا وَمَا كَانَ مِنَ الْمُشْرِكِينَ.',
    translationEn:
      'We rise upon the natural disposition of Islam, upon the word of sincere devotion, upon the religion of our Prophet Muhammad (peace be upon him), and upon the faith of our father Ibrahim.',
    referenceEn: 'Musnad Ahmad 15360 (Sahih)',
    referenceAr: 'مسند أحمد ١٥٣٦٠',
    targetCount: 1,
  },
  {
    id: 'azk_morn_bismillah_3',
    category: 'morning',
    arabic:
      'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ.',
    translationEn:
      'In the Name of Allah, with whose Name nothing on earth or in the heavens can cause harm, and He is the All-Hearing, the All-Knowing.',
    referenceEn: 'Sunan Abi Dawud 5088, Jami` at-Tirmidhi 3388',
    referenceAr: 'سنن أبي داود ٥٠٨٨ والترمذي ٣٣٨٨',
    targetCount: 3,
  },
  {
    id: 'azk_morn_ikhlas_3',
    category: 'morning',
    arabic:
      'قُلْ هُوَ اللَّهُ أَحَدٌ ۝ اللَّهُ الصَّمَدُ ۝ لَمْ يَلِدْ وَلَمْ يُولَدْ ۝ وَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ (وَالْمُعَوِّذَتَيْنِ)',
    translationEn:
      'Recite Surah Al-Ikhlas, Surah Al-Falaq, and Surah An-Nas three times in the morning and evening.',
    referenceEn: 'Sunan Abi Dawud 5082, Jami` at-Tirmidhi 3575',
    referenceAr: 'سنن أبي داود ٥٠٨٢ والترمذي ٣٥٧٥',
    targetCount: 3,
  },

  // --- EVENING AZKAR ---
  {
    id: 'azk_eve_amsayna',
    category: 'evening',
    arabic:
      'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ.',
    translationEn:
      'We have reached the evening and at this very time all sovereignty belongs to Allah, and all praise is for Allah. None has the right to be worshipped except Allah alone.',
    referenceEn: 'Sahih Muslim 2723',
    referenceAr: 'صحيح مسلم ٢٧٢٣',
    targetCount: 1,
  },
  {
    id: 'azk_eve_bika_amsayna',
    category: 'evening',
    arabic:
      'اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ الْمَصِيرُ.',
    translationEn:
      'O Allah, by Your leave we reach the evening, by Your leave we reach the morning, by Your leave we live and die, and to You is the final return.',
    referenceEn: 'Jami` at-Tirmidhi 3391',
    referenceAr: 'سنن الترمذي ٣٣٩١',
    targetCount: 1,
  },
  {
    id: 'azk_eve_audhu_kalimat',
    category: 'evening',
    arabic: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ.',
    translationEn: 'I seek refuge in the perfect words of Allah from the evil of what He has created.',
    referenceEn: 'Sahih Muslim 2709',
    referenceAr: 'صحيح مسلم ٢٧٠٩',
    targetCount: 3,
  },
  {
    id: 'azk_eve_hasbi',
    category: 'evening',
    arabic: 'حَسْبِيَ اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ ۖ عَلَيْهِ تَوَكَّلْتُ ۖ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ.',
    translationEn:
      'Sufficient for me is Allah; there is no deity except Him. On Him I have relied, and He is the Lord of the Great Throne.',
    referenceEn: 'Quran — Surah At-Tawbah 9:129',
    referenceAr: 'سورة التوبة: ١٢٩',
    targetCount: 7,
  },

  // --- AFTER PRAYER AZKAR ---
  {
    id: 'azk_pray_astaghfir3',
    category: 'prayer',
    arabic:
      'أَسْتَغْفِرُ اللَّهَ (ثَلَاثًا) — اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ.',
    translationEn:
      'I seek the forgiveness of Allah (three times). O Allah, You are Peace and from You comes peace. Blessed are You, O Possessor of Majesty and Honor.',
    referenceEn: 'Sahih Muslim 591',
    referenceAr: 'صحيح مسلم ٥٩١',
    targetCount: 1,
  },
  {
    id: 'azk_pray_subhan33',
    category: 'prayer',
    arabic: 'سُبْحَانَ اللَّهِ',
    translationEn: 'Glory is to Allah.',
    referenceEn: 'Sahih Muslim 597',
    referenceAr: 'صحيح مسلم ٥٩٧',
    targetCount: 33,
  },
  {
    id: 'azk_pray_hamd33',
    category: 'prayer',
    arabic: 'الْحَمْدُ لِلَّهِ',
    translationEn: 'All praise is due to Allah.',
    referenceEn: 'Sahih Muslim 597',
    referenceAr: 'صحيح مسلم ٥٩٧',
    targetCount: 33,
  },
  {
    id: 'azk_pray_akbar33',
    category: 'prayer',
    arabic: 'اللَّهُ أَكْبَرُ',
    translationEn: 'Allah is the Greatest.',
    referenceEn: 'Sahih Muslim 597',
    referenceAr: 'صحيح مسلم ٥٩٧',
    targetCount: 33,
  },
  {
    id: 'azk_pray_tahlil1',
    category: 'prayer',
    arabic:
      'لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ.',
    translationEn:
      'None has the right to be worshipped except Allah, alone, without partner; to Him belongs all sovereignty and praise, and He is over all things omnipotent (completing 100).',
    referenceEn: 'Sahih Muslim 597',
    referenceAr: 'صحيح مسلم ٥٩٧',
    targetCount: 1,
  },

  // --- SLEEP AZKAR ---
  {
    id: 'azk_sleep_bismika',
    category: 'sleep',
    arabic: 'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا.',
    translationEn: 'In Your Name, O Allah, I die and I live.',
    referenceEn: 'Sahih al-Bukhari 6324',
    referenceAr: 'صحيح البخاري ٦٣٢٤',
    targetCount: 1,
  },
  {
    id: 'azk_sleep_wadatu',
    category: 'sleep',
    arabic:
      'بِاسْمِكَ رَبِّي وَضَعْتُ جَنْبِي، وَبِكَ أَرْفَعُهُ، فَإِنْ أَمْسَكْتَ نَفْسِي فَارْحَمْهَا، وَإِنْ أَرْسَلْتَهَا فَاحْفَظْهَا بِمَا تَحْفَظُ بِهِ عِبَادَكَ الصَّالِحِينَ.',
    translationEn:
      'In Your Name my Lord I lie down, and in Your Name I rise. If You hold my soul then have mercy on it, and if You release it then protect it as You protect Your righteous servants.',
    referenceEn: 'Sahih al-Bukhari 6320, Sahih Muslim 2714',
    referenceAr: 'صحيح البخاري ٦٣٢٠ ومسلم ٢٧١٤',
    targetCount: 1,
  },
  {
    id: 'azk_sleep_kursi',
    category: 'sleep',
    arabic: 'قِرَاءَةُ آيَةِ الْكُرْسِيِّ قَبْلَ النَّوْمِ (البقرة: ٢٥٥).',
    translationEn: 'Recite Ayat al-Kursi before sleeping for protection until morning.',
    referenceEn: 'Sahih al-Bukhari 2311',
    referenceAr: 'صحيح البخاري ٢٣١١',
    targetCount: 1,
  },

  // --- WAKE-UP AZKAR ---
  {
    id: 'azk_wake_hamd',
    category: 'wakeup',
    arabic: 'الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ.',
    translationEn: 'All praise is for Allah who gave us life after having taken it from us, and unto Him is the resurrection.',
    referenceEn: 'Sahih al-Bukhari 6312',
    referenceAr: 'صحيح البخاري ٦٣١٢',
    targetCount: 1,
  },
  {
    id: 'azk_wake_afani',
    category: 'wakeup',
    arabic: 'الْحَمْدُ لِلَّهِ الَّذِي عَافَانِي فِي جَسَدِي، وَرَدَّ عَلَيَّ رُوحِي، وَأَذِنَ لِي بِذِكْرِهِ.',
    translationEn:
      'All praise is for Allah who restored health to my body, returned my soul to me, and permitted me to remember Him.',
    referenceEn: 'Jami` at-Tirmidhi 3401',
    referenceAr: 'سنن الترمذي ٣٤٠١',
    targetCount: 1,
  },

  // --- TASBEEH ---
  {
    id: 'azk_tasbeeh_wabihamdihi',
    category: 'tasbeeh',
    arabic: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ.',
    translationEn: 'Glory is to Allah and praise is to Him.',
    referenceEn: 'Sahih al-Bukhari 6405, Sahih Muslim 2691',
    referenceAr: 'صحيح البخاري ٦٤٠٥ ومسلم ٢٦٩١',
    targetCount: 100,
  },
  {
    id: 'azk_tasbeeh_adheem',
    category: 'tasbeeh',
    arabic: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ.',
    translationEn:
      'Glory and praise be to Allah; Glory be to Allah, the Supreme (two phrases light on the tongue, heavy in the scales, beloved to the Most Merciful).',
    referenceEn: 'Sahih al-Bukhari 6406, Sahih Muslim 2694',
    referenceAr: 'صحيح البخاري ٦٤٠٦ ومسلم ٢٦٩٤',
    targetCount: 33,
  },

  // --- ISTIGHFAR ---
  {
    id: 'azk_istighfar_sayyid',
    category: 'istighfar',
    arabic:
      'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَٰهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَىٰ عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ لَكَ بِذَنْبِي فَاغْفِرْ لِي، فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ.',
    translationEn:
      'Sayyid al-Istighfar: O Allah, You are my Lord, none has the right to be worshipped except You. You created me and I am Your servant... Forgive me, for none forgives sins except You.',
    referenceEn: 'Sahih al-Bukhari 6306',
    referenceAr: 'صحيح البخاري ٦٣٠٦ (سيد الاستغفار)',
    targetCount: 1,
  },
  {
    id: 'azk_istighfar_atubu',
    category: 'istighfar',
    arabic: 'أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ.',
    translationEn: 'I seek the forgiveness of Allah and repent to Him.',
    referenceEn: 'Sahih al-Bukhari 6307',
    referenceAr: 'صحيح البخاري ٦٣٠٧',
    targetCount: 100,
  },

  // --- DAILY REMEMBRANCE ---
  {
    id: 'azk_daily_hawqala',
    category: 'daily',
    arabic: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ.',
    translationEn: 'There is no power and no strength except through Allah (a treasure from the treasures of Paradise).',
    referenceEn: 'Sahih al-Bukhari 4205, Sahih Muslim 2704',
    referenceAr: 'صحيح البخاري ٤٢٠٥ ومسلم ٢٧٠٤',
    targetCount: 10,
  },
  {
    id: 'azk_daily_salawat',
    category: 'daily',
    arabic: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَىٰ نَبِيِّنَا مُحَمَّدٍ.',
    translationEn: 'O Allah, send blessings and peace upon our Prophet Muhammad.',
    referenceEn: 'Sahih Muslim 408',
    referenceAr: 'صحيح مسلم ٤٠٨',
    targetCount: 10,
  },
  {
    id: 'azk_daily_baqiyat',
    category: 'daily',
    arabic: 'سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَٰهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ.',
    translationEn: 'Glory be to Allah, all praise be to Allah, there is no deity except Allah, and Allah is the Greatest.',
    referenceEn: 'Sahih Muslim 2137',
    referenceAr: 'صحيح مسلم ٢١٣٧',
    targetCount: 10,
  },

  // --- TRAVEL AZKAR ---
  {
    id: 'azk_travel_main',
    category: 'travel',
    arabic:
      'اللَّهُ أَكْبَرُ، اللَّهُ أَكْبَرُ، اللَّهُ أَكْبَرُ — سُبْحَانَ الَّذِي سَخَّرَ لَنَا هَٰذَا وَمَا كُنَّا لَهُ مُقْرِنِينَ وَإِنَّا إِلَىٰ رَبِّنَا لَمُنْقَلِبُونَ. اللَّهُمَّ إِنَّا نَسْأَلُكَ فِي سَفَرِنَا هَٰذَا الْبِرَّ وَالتَّقْوَىٰ، وَمِنَ الْعَمَلِ مَا تَرْضَىٰ، اللَّهُمَّ هَوِّنْ عَلَيْنَا سَفَرَنَا هَٰذَا وَاطْوِ عَنَّا بُعْدَهُ.',
    translationEn:
      'Allah is the Greatest (3x). Exalted is He who subjected this to us, and we could not have otherwise subdued it, and indeed to our Lord we will return. O Allah, we ask You on this journey of ours for righteousness, piety, and deeds pleasing to You.',
    referenceEn: 'Sahih Muslim 1342, Quran 43:13–14',
    referenceAr: 'صحيح مسلم ١٣٤٢ وسورة الزخرف ١٣-١٤',
    targetCount: 1,
  },

  // --- FOOD & DRINK AZKAR ---
  {
    id: 'azk_food_before',
    category: 'food',
    arabic: 'بِسْمِ اللَّهِ (فَإِنْ نَسِيَ فِي أَوَّلِهِ فَلْيَقُلْ: بِسْمِ اللَّهِ أَوَّلَهُ وَآخِرَهُ).',
    translationEn: 'In the Name of Allah (if forgotten at the start: In the Name of Allah at its beginning and its end).',
    referenceEn: 'Sahih al-Bukhari 5376, Sunan Abi Dawud 3767',
    referenceAr: 'صحيح البخاري ٥٣٧٦ وأبو داود ٣٧٦٧',
    targetCount: 1,
  },
  {
    id: 'azk_food_after',
    category: 'food',
    arabic: 'الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنِي هَٰذَا وَرَزَقَنِيهِ مِنْ غَيْرِ حَوْلٍ مِنِّي وَلَا قُوَّةٍ.',
    translationEn:
      'All praise is for Allah who fed me this and provided it for me without any might or power from myself.',
    referenceEn: 'Sunan Abi Dawud 4023, Jami` at-Tirmidhi 3458',
    referenceAr: 'سنن أبي داود ٤٠٢٣ والترمذي ٣٤٥٨',
    targetCount: 1,
  },
];

/**
 * Verified Quran verses used for periodic reminders (Phase 6 Automatic Reminders).
 */
export const VERIFIED_QURAN_REMINDERS: {
  id: string;
  surahEn: string;
  surahAr: string;
  ayahRef: string;
  arabic: string;
  english: string;
}[] = [
  {
    id: 'qr_13_28',
    surahEn: 'Ar-Ra`d',
    surahAr: 'سورة الرعد',
    ayahRef: '13:28',
    arabic: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',
    english: 'Unquestionably, by the remembrance of Allah hearts are assured.',
  },
  {
    id: 'qr_94_5_6',
    surahEn: 'Ash-Sharh',
    surahAr: 'سورة الشرح',
    ayahRef: '94:5–6',
    arabic: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا',
    english: 'For indeed, with hardship will be ease. Indeed, with hardship will be ease.',
  },
  {
    id: 'qr_2_152',
    surahEn: 'Al-Baqarah',
    surahAr: 'سورة البقرة',
    ayahRef: '2:152',
    arabic: 'فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ',
    english: 'So remember Me; I will remember you. And be grateful to Me and do not deny Me.',
  },
  {
    id: 'qr_65_3',
    surahEn: 'At-Talaq',
    surahAr: 'سورة الطلاق',
    ayahRef: '65:3',
    arabic: 'وَمَنْ يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ',
    english: 'And whoever relies upon Allah — then He is sufficient for him.',
  },
  {
    id: 'qr_20_114',
    surahEn: 'Ta-Ha',
    surahAr: 'سورة طه',
    ayahRef: '20:114',
    arabic: 'وَقُلْ رَبِّ زِدْنِي عِلْمًا',
    english: 'And say, "My Lord, increase me in knowledge."',
  },
];

/**
 * Bundled verified Uthmani offline fallback Surahs so the Quran Reader works immediately
 * even before the first internet sync caches additional Surahs in IndexedDB.
 */
export const OFFLINE_VERIFIED_SURAHS: Record<number, SurahReaderData> = {
  1: {
    surahNumber: 1,
    nameAr: 'سُورَةُ ٱلْفَاتِحَةِ',
    nameEn: 'Al-Fatihah',
    source: 'offline-verified',
    ayahs: [
      { numberInSurah: 1, arabic: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ', english: 'In the name of Allah, the Entirely Merciful, the Especially Merciful.', juz: 1, page: 1 },
      { numberInSurah: 2, arabic: 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ', english: '[All] praise is [due] to Allah, Lord of the worlds -', juz: 1, page: 1 },
      { numberInSurah: 3, arabic: 'ٱلرَّحْمَٰنِ ٱلرَّحِيمِ', english: 'The Entirely Merciful, the Especially Merciful,', juz: 1, page: 1 },
      { numberInSurah: 4, arabic: 'مَٰلِكِ يَوْمِ ٱلدِّينِ', english: 'Sovereign of the Day of Recompense.', juz: 1, page: 1 },
      { numberInSurah: 5, arabic: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ', english: 'It is You we worship and You we ask for help.', juz: 1, page: 1 },
      { numberInSurah: 6, arabic: 'ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ', english: 'Guide us to the straight path -', juz: 1, page: 1 },
      { numberInSurah: 7, arabic: 'صِرَٰطَ ٱلَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ ٱلْمَغْضُوبِ عَلَيْهِمْ وَلَا ٱلضَّآلِّينَ', english: 'The path of those upon whom You have bestowed favor, not of those who have evoked [Your] anger or of those who are astray.', juz: 1, page: 1 },
    ],
  },
  103: {
    surahNumber: 103,
    nameAr: 'سُورَةُ ٱلْعَصْرِ',
    nameEn: 'Al-Asr',
    source: 'offline-verified',
    ayahs: [
      { numberInSurah: 1, arabic: 'وَٱلْعَصْرِ', english: 'By time,', juz: 30, page: 601 },
      { numberInSurah: 2, arabic: 'إِنَّ ٱلْإِنسَٰنَ لَفِي خُسْرٍ', english: 'Indeed, mankind is in loss,', juz: 30, page: 601 },
      { numberInSurah: 3, arabic: 'إِلَّا ٱلَّذِينَ ءَامَنُوا۟ وَعَمِلُوا۟ ٱلصَّٰلِحَٰتِ وَتَوَاصَوْا۟ بِٱلْحَقِّ وَتَوَاصَوْا۟ بِٱلصَّبْرِ', english: 'Except for those who have believed and done righteous deeds and advised each other to truth and advised each other to patience.', juz: 30, page: 601 },
    ],
  },
  108: {
    surahNumber: 108,
    nameAr: 'سُورَةُ ٱلْكَوْثَرِ',
    nameEn: 'Al-Kawthar',
    source: 'offline-verified',
    ayahs: [
      { numberInSurah: 1, arabic: 'إِنَّآ أَعْطَيْنَٰكَ ٱلْكَوْثَرَ', english: 'Indeed, We have granted you, [O Muhammad], al-Kawthar.', juz: 30, page: 602 },
      { numberInSurah: 2, arabic: 'فَصَلِّ لِرَبِّكَ وَٱنْحَرْ', english: 'So pray to your Lord and sacrifice [to Him alone].', juz: 30, page: 602 },
      { numberInSurah: 3, arabic: 'إِنَّ شَانِئَكَ هُوَ ٱلْأَبْتَرُ', english: 'Indeed, your enemy is the one cut off.', juz: 30, page: 602 },
    ],
  },
  109: {
    surahNumber: 109,
    nameAr: 'سُورَةُ ٱلْكَافِرُونَ',
    nameEn: 'Al-Kafirun',
    source: 'offline-verified',
    ayahs: [
      { numberInSurah: 1, arabic: 'قُلْ يَٰٓأَيُّهَا ٱلْكَافِرُونَ', english: 'Say, "O disbelievers,', juz: 30, page: 603 },
      { numberInSurah: 2, arabic: 'لَآ أَعْبُدُ مَا تَعْبُدُونَ', english: 'I do not worship what you worship.', juz: 30, page: 603 },
      { numberInSurah: 3, arabic: 'وَلَآ أَنتُمْ عَٰبِدُونَ مَآ أَعْبُدُ', english: 'Nor are you worshippers of what I worship.', juz: 30, page: 603 },
      { numberInSurah: 4, arabic: 'وَلَآ أَنَا۠ عَابِدٌ مَّا عَبَدتُّمْ', english: 'Nor will I be a worshipper of what you worship.', juz: 30, page: 603 },
      { numberInSurah: 5, arabic: 'وَلَآ أَنتُمْ عَٰبِدُونَ مَآ أَعْبُدُ', english: 'Nor will you be worshippers of what I worship.', juz: 30, page: 603 },
      { numberInSurah: 6, arabic: 'لَكُمْ دِينُكُمْ وَلِىَ دِينِ', english: 'For you is your religion, and for me is my religion."', juz: 30, page: 603 },
    ],
  },
  110: {
    surahNumber: 110,
    nameAr: 'سُورَةُ ٱلنَّصْرِ',
    nameEn: 'An-Nasr',
    source: 'offline-verified',
    ayahs: [
      { numberInSurah: 1, arabic: 'إِذَا جَآءَ نَصْرُ ٱللَّهِ وَٱلْفَتْحُ', english: 'When the victory of Allah has come and the conquest,', juz: 30, page: 603 },
      { numberInSurah: 2, arabic: 'وَرَأَيْتَ ٱلنَّاسَ يَدْخُلُونَ فِى دِينِ ٱللَّهِ أَفْوَاجًا', english: 'And you see the people entering into the religion of Allah in multitudes,', juz: 30, page: 603 },
      { numberInSurah: 3, arabic: 'فَسَبِّحْ بِحَمْدِ رَبِّكَ وَٱسْتَغْفِرْهُ ۚ إِنَّهُۥ كَانَ تَوَّابًۢا', english: 'Then exalt [Him] with praise of your Lord and ask forgiveness of Him. Indeed, He is ever Accepting of repentance.', juz: 30, page: 603 },
    ],
  },
  112: {
    surahNumber: 112,
    nameAr: 'سُورَةُ ٱلْإِخْلَاصِ',
    nameEn: 'Al-Ikhlas',
    source: 'offline-verified',
    ayahs: [
      { numberInSurah: 1, arabic: 'قُلْ هُوَ ٱللَّهُ أَحَدٌ', english: 'Say, "He is Allah, [who is] One,', juz: 30, page: 604 },
      { numberInSurah: 2, arabic: 'ٱللَّهُ ٱلصَّمَدُ', english: 'Allah, the Eternal Refuge.', juz: 30, page: 604 },
      { numberInSurah: 3, arabic: 'لَمْ يَلِدْ وَلَمْ يُولَدْ', english: 'He neither begets nor is born,', juz: 30, page: 604 },
      { numberInSurah: 4, arabic: 'وَلَمْ يَكُن لَّهُۥ كُفُوًا أَحَدٌۢ', english: 'Nor is there to Him any equivalent."', juz: 30, page: 604 },
    ],
  },
  113: {
    surahNumber: 113,
    nameAr: 'سُورَةُ ٱلْفَلَقِ',
    nameEn: 'Al-Falaq',
    source: 'offline-verified',
    ayahs: [
      { numberInSurah: 1, arabic: 'قُلْ أَعُوذُ بِرَبِّ ٱلْفَلَقِ', english: 'Say, "I seek refuge in the Lord of daybreak', juz: 30, page: 604 },
      { numberInSurah: 2, arabic: 'مِن شَرِّ مَا خَلَقَ', english: 'From the evil of that which He created', juz: 30, page: 604 },
      { numberInSurah: 3, arabic: 'وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ', english: 'And from the evil of darkness when it settles', juz: 30, page: 604 },
      { numberInSurah: 4, arabic: 'وَمِن شَرِّ ٱلنَّفَّٰثَٰتِ فِى ٱلْعُقَدِ', english: 'And from the evil of the blowers in knots', juz: 30, page: 604 },
      { numberInSurah: 5, arabic: 'وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ', english: 'And from the evil of an envier when he envies."', juz: 30, page: 604 },
    ],
  },
  114: {
    surahNumber: 114,
    nameAr: 'سُورَةُ ٱلنَّاسِ',
    nameEn: 'An-Nas',
    source: 'offline-verified',
    ayahs: [
      { numberInSurah: 1, arabic: 'قُلْ أَعُوذُ بِرَبِّ ٱلنَّاسِ', english: 'Say, "I seek refuge in the Lord of mankind,', juz: 30, page: 604 },
      { numberInSurah: 2, arabic: 'مَلِكِ ٱلنَّاسِ', english: 'The Sovereign of mankind.', juz: 30, page: 604 },
      { numberInSurah: 3, arabic: 'إِلَٰهِ ٱلنَّاسِ', english: 'The God of mankind,', juz: 30, page: 604 },
      { numberInSurah: 4, arabic: 'مِن شَرِّ ٱلْوَسْوَاسِ ٱلْخَنَّاسِ', english: 'From the evil of the retreating whisperer -', juz: 30, page: 604 },
      { numberInSurah: 5, arabic: 'ٱلَّذِى يُوَسْوِسُ فِى صُدُورِ ٱلنَّاسِ', english: 'Who whispers [evil] into the breasts of mankind -', juz: 30, page: 604 },
      { numberInSurah: 6, arabic: 'مِنَ ٱلْجِنَّةِ وَٱلنَّاسِ', english: 'From among the jinn and mankind."', juz: 30, page: 604 },
    ],
  },
};

export function normalizeArabicText(text: string): string {
  return text
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .toLowerCase()
    .trim();
}

export function getHizbForPage(page: number): number {
  const clamped = Math.max(1, Math.min(604, page));
  if (clamped === 1) return 1;
  return Math.min(60, Math.floor((clamped - 2) / 10) + 1);
}

export function getFirstSurahForJuz(juz: number): number {
  const clamped = Math.max(1, Math.min(30, juz));
  const exact = SURAHS.find((s) => s.juz === clamped);
  if (exact) return exact.number;
  // Find the last surah starting at or before the Juz boundary page
  const approxPage = clamped === 1 ? 1 : (clamped - 1) * 20 + 2;
  let candidate = 1;
  for (const s of SURAHS) {
    if (s.startPage <= approxPage) candidate = s.number;
    else break;
  }
  return candidate;
}

export function getFirstSurahForHizb(hizb: number): number {
  const clamped = Math.max(1, Math.min(60, hizb));
  const approxPage = clamped === 1 ? 1 : (clamped - 1) * 10 + 2;
  let candidate = 1;
  for (const s of SURAHS) {
    if (s.startPage <= approxPage) candidate = s.number;
    else break;
  }
  return candidate;
}
