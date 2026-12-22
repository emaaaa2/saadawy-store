// Suggestions for the checkout "Area / City" box, per governorate (keys match governorates.ts).
// The customer can still type an area that isn't listed. Each entry: [Arabic, English].

import type { ShippingSettings } from '~~/shared/utils/shipping'

type Area = readonly [ar: string, en: string]

export const AREAS: Record<string, readonly Area[]> = {
  Cairo: [
    ['مدينة نصر', 'Nasr City'], ['مصر الجديدة', 'Heliopolis'], ['التجمع الخامس', 'Fifth Settlement'],
    ['القاهرة الجديدة', 'New Cairo'], ['الرحاب', 'Al Rehab'], ['مدينتي', 'Madinaty'], ['الشروق', 'El Shorouk'],
    ['العبور', 'El Obour'], ['بدر', 'Badr City'], ['المعادي', 'Maadi'], ['حلوان', 'Helwan'],
    ['15 مايو', '15th of May'], ['المقطم', 'Mokattam'], ['الزمالك', 'Zamalek'], ['وسط البلد', 'Downtown'],
    ['جاردن سيتي', 'Garden City'], ['العباسية', 'Abbasiya'], ['شبرا', 'Shubra'], ['روض الفرج', 'Rod El Farag'],
    ['الزيتون', 'El Zeitoun'], ['حدائق القبة', 'Hadayek El Kobba'], ['عين شمس', 'Ain Shams'],
    ['المطرية', 'El Matareya'], ['المرج', 'El Marg'], ['السلام', 'El Salam'], ['النزهة', 'El Nozha'],
    ['شيراتون', 'Sheraton'], ['جسر السويس', 'Gesr El Suez'], ['الزاوية الحمراء', 'El Zawya El Hamra'],
    ['الساحل', 'El Sahel'], ['السيدة زينب', 'Sayeda Zeinab'], ['مصر القديمة', 'Old Cairo'],
    ['دار السلام', 'Dar El Salam'], ['البساتين', 'El Basatin'], ['الخليفة', 'El Khalifa'],
    ['المنيل', 'El Manial'], ['التبين', 'El Tebbin'],
  ],
  Giza: [
    ['الدقي', 'Dokki'], ['المهندسين', 'Mohandessin'], ['العجوزة', 'Agouza'], ['الهرم', 'Haram'],
    ['فيصل', 'Faisal'], ['إمبابة', 'Imbaba'], ['بولاق الدكرور', 'Bulaq El Dakrour'], ['العمرانية', 'Omraniya'],
    ['الجيزة', 'Giza'], ['حدائق الأهرام', 'Hadayek El Ahram'], ['6 أكتوبر', '6th of October'],
    ['الشيخ زايد', 'Sheikh Zayed'], ['الحوامدية', 'El Hawamdeya'], ['البدرشين', 'El Badrashein'],
    ['العياط', 'El Ayat'], ['الصف', 'El Saff'], ['أطفيح', 'Atfih'], ['أوسيم', 'Awsim'],
    ['كرداسة', 'Kerdasa'], ['أبو النمرس', 'Abu El Nomros'], ['الوراق', 'El Warraq'], ['المنيب', 'El Moneeb'],
  ],
  Qalyubia: [
    ['بنها', 'Banha'], ['شبرا الخيمة', 'Shubra El Kheima'], ['القناطر الخيرية', 'El Qanater El Khayreya'],
    ['قليوب', 'Qalyub'], ['الخانكة', 'El Khanka'], ['طوخ', 'Toukh'], ['كفر شكر', 'Kafr Shukr'],
    ['شبين القناطر', 'Shebin El Qanater'], ['قها', 'Qaha'], ['الخصوص', 'El Khosous'], ['العبور', 'El Obour'],
  ],
  Alexandria: [
    ['سموحة', 'Smouha'], ['سيدي جابر', 'Sidi Gaber'], ['ستانلي', 'Stanley'], ['سان ستيفانو', 'San Stefano'],
    ['ميامي', 'Miami'], ['المندرة', 'El Mandara'], ['العصافرة', 'El Asafra'], ['سيدي بشر', 'Sidi Bishr'],
    ['المنتزه', 'Montaza'], ['أبو قير', 'Abu Qir'], ['محرم بك', 'Moharam Bek'], ['المنشية', 'El Mansheya'],
    ['محطة الرمل', 'Raml Station'], ['كليوباترا', 'Cleopatra'], ['الإبراهيمية', 'Ibrahimiya'],
    ['كامب شيزار', 'Camp Caesar'], ['جليم', 'Gleem'], ['رشدي', 'Roushdy'], ['لوران', 'Loran'],
    ['العجمي', 'Agami'], ['الهانوفيل', 'Hanoville'], ['العامرية', 'El Amreya'], ['برج العرب', 'Borg El Arab'],
    ['الورديان', 'El Wardian'], ['كرموز', 'Karmouz'], ['الجمرك', 'El Gomrok'], ['المعمورة', 'Maamoura'],
  ],
  Dakahlia: [
    ['المنصورة', 'Mansoura'], ['طلخا', 'Talkha'], ['ميت غمر', 'Mit Ghamr'], ['دكرنس', 'Dekernes'],
    ['أجا', 'Aga'], ['السنبلاوين', 'El Senbellawein'], ['شربين', 'Sherbin'], ['بلقاس', 'Belqas'],
    ['المنزلة', 'El Manzala'], ['منية النصر', 'Minyat El Nasr'], ['تمي الأمديد', 'Tami El Amdid'],
    ['بني عبيد', 'Bani Ebeid'], ['الجمالية', 'El Gamaliya'], ['نبروه', 'Nabaroh'], ['جمصة', 'Gamasa'],
  ],
  Sharqia: [
    ['الزقازيق', 'Zagazig'], ['العاشر من رمضان', '10th of Ramadan'], ['بلبيس', 'Belbeis'],
    ['منيا القمح', 'Minya El Qamh'], ['أبو حماد', 'Abu Hammad'], ['فاقوس', 'Faqous'], ['ههيا', 'Hihya'],
    ['أبو كبير', 'Abu Kabir'], ['ديرب نجم', 'Diyarb Negm'], ['كفر صقر', 'Kafr Saqr'], ['الحسينية', 'El Husseiniya'],
    ['مشتول السوق', 'Mashtoul El Souk'], ['الإبراهيمية', 'El Ibrahimiya'], ['أولاد صقر', 'Awlad Saqr'],
  ],
  Monufia: [
    ['شبين الكوم', 'Shebin El Kom'], ['مدينة السادات', 'Sadat City'], ['منوف', 'Menouf'], ['أشمون', 'Ashmoun'],
    ['الباجور', 'El Bagour'], ['قويسنا', 'Quesna'], ['بركة السبع', 'Berket El Sab'], ['تلا', 'Tala'],
    ['الشهداء', 'El Shohada'], ['سرس الليان', 'Sers El Layan'],
  ],
  Gharbia: [
    ['طنطا', 'Tanta'], ['المحلة الكبرى', 'El Mahalla El Kubra'], ['كفر الزيات', 'Kafr El Zayat'],
    ['زفتى', 'Zefta'], ['السنطة', 'El Santa'], ['سمنود', 'Samanoud'], ['بسيون', 'Basyoun'], ['قطور', 'Qutour'],
  ],
  Beheira: [
    ['دمنهور', 'Damanhour'], ['كفر الدوار', 'Kafr El Dawar'], ['رشيد', 'Rashid'], ['إدكو', 'Edku'],
    ['أبو المطامير', 'Abu El Matamir'], ['أبو حمص', 'Abu Hummus'], ['الدلنجات', 'El Delengat'],
    ['المحمودية', 'El Mahmoudiya'], ['الرحمانية', 'El Rahmaniya'], ['إيتاي البارود', 'Itay El Baroud'],
    ['حوش عيسى', 'Hosh Issa'], ['شبراخيت', 'Shubrakhit'], ['كوم حمادة', 'Kom Hamada'], ['وادي النطرون', 'Wadi El Natrun'],
    ['بدر', 'Badr'], ['النوبارية الجديدة', 'New Nubariya'],
  ],
  'Kafr El Sheikh': [
    ['كفر الشيخ', 'Kafr El Sheikh'], ['دسوق', 'Desouk'], ['فوه', 'Fuwwah'], ['مطوبس', 'Metoubes'],
    ['بيلا', 'Bila'], ['الحامول', 'El Hamoul'], ['سيدي سالم', 'Sidi Salem'], ['الرياض', 'El Reyad'],
    ['قلين', 'Qallin'], ['بلطيم', 'Baltim'],
  ],
  Damietta: [
    ['دمياط', 'Damietta'], ['دمياط الجديدة', 'New Damietta'], ['رأس البر', 'Ras El Bar'], ['فارسكور', 'Faraskour'],
    ['الزرقا', 'El Zarqa'], ['كفر سعد', 'Kafr Saad'], ['كفر البطيخ', 'Kafr El Battikh'], ['عزبة البرج', 'Ezbet El Borg'],
  ],
  'Port Said': [
    ['حي الشرق', 'El Sharq'], ['حي العرب', 'El Arab'], ['حي المناخ', 'El Manakh'], ['حي الضواحي', 'El Dawahy'],
    ['حي الزهور', 'El Zohour'], ['حي الجنوب', 'El Ganoub'], ['بورفؤاد', 'Port Fouad'],
  ],
  Ismailia: [
    ['الإسماعيلية', 'Ismailia'], ['فايد', 'Fayed'], ['القنطرة شرق', 'El Qantara Sharq'],
    ['القنطرة غرب', 'El Qantara Gharb'], ['التل الكبير', 'El Tal El Kebir'], ['أبو صوير', 'Abu Suwir'],
    ['القصاصين', 'El Qassasin'],
  ],
  Suez: [
    ['السويس', 'Suez'], ['الأربعين', 'El Arbaeen'], ['عتاقة', 'Ataqa'], ['فيصل', 'Faisal'], ['الجناين', 'El Ganayen'],
    ['العين السخنة', 'Ain Sokhna'],
  ],
  Fayoum: [
    ['الفيوم', 'Fayoum'], ['الفيوم الجديدة', 'New Fayoum'], ['سنورس', 'Sinnuris'], ['إطسا', 'Itsa'],
    ['طامية', 'Tamiya'], ['أبشواي', 'Ibshaway'], ['يوسف الصديق', 'Youssef El Seddik'],
  ],
  'Beni Suef': [
    ['بني سويف', 'Beni Suef'], ['بني سويف الجديدة', 'New Beni Suef'], ['الواسطى', 'El Wasta'], ['ناصر', 'Nasser'],
    ['إهناسيا', 'Ihnasya'], ['ببا', 'Beba'], ['الفشن', 'El Fashn'], ['سمسطا', 'Somosta'],
  ],
  Minya: [
    ['المنيا', 'Minya'], ['المنيا الجديدة', 'New Minya'], ['ملوي', 'Mallawi'], ['سمالوط', 'Samalut'],
    ['مطاي', 'Matay'], ['بني مزار', 'Beni Mazar'], ['مغاغة', 'Maghagha'], ['العدوة', 'El Edwa'],
    ['أبو قرقاص', 'Abu Qurqas'], ['دير مواس', 'Deir Mawas'],
  ],
  Asyut: [
    ['أسيوط', 'Asyut'], ['أسيوط الجديدة', 'New Asyut'], ['ديروط', 'Dayrout'], ['القوصية', 'El Qusiya'],
    ['منفلوط', 'Manfalut'], ['أبنوب', 'Abnoub'], ['أبو تيج', 'Abu Tig'], ['الغنايم', 'El Ghanayem'],
    ['ساحل سليم', 'Sahel Selim'], ['البداري', 'El Badari'], ['صدفا', 'Sidfa'], ['الفتح', 'El Fath'],
  ],
  Sohag: [
    ['سوهاج', 'Sohag'], ['سوهاج الجديدة', 'New Sohag'], ['أخميم', 'Akhmim'], ['جرجا', 'Girga'],
    ['طهطا', 'Tahta'], ['طما', 'Tama'], ['المراغة', 'El Maragha'], ['البلينا', 'El Balyana'],
    ['المنشأة', 'El Monshaa'], ['دار السلام', 'Dar El Salam'], ['ساقلتة', 'Saqulta'], ['جهينة', 'Juhayna'],
  ],
  Qena: [
    ['قنا', 'Qena'], ['قنا الجديدة', 'New Qena'], ['نجع حمادي', 'Nag Hammadi'], ['دشنا', 'Deshna'],
    ['قوص', 'Qus'], ['نقادة', 'Naqada'], ['فرشوط', 'Farshut'], ['أبو تشت', 'Abu Tesht'], ['قفط', 'Qift'],
    ['الوقف', 'El Waqf'],
  ],
  Luxor: [
    ['الأقصر', 'Luxor'], ['طيبة الجديدة', 'New Tiba'], ['الكرنك', 'Karnak'], ['البر الغربي', 'West Bank'],
    ['إسنا', 'Esna'], ['أرمنت', 'Armant'], ['القرنة', 'El Qurna'], ['الطود', 'El Tod'],
  ],
  Aswan: [
    ['أسوان', 'Aswan'], ['أسوان الجديدة', 'New Aswan'], ['كوم أمبو', 'Kom Ombo'], ['إدفو', 'Edfu'],
    ['دراو', 'Daraw'], ['نصر النوبة', 'Nasr El Nuba'], ['أبو سمبل', 'Abu Simbel'],
  ],
  'Red Sea': [
    ['الغردقة', 'Hurghada'], ['سفاجا', 'Safaga'], ['القصير', 'El Quseir'], ['مرسى علم', 'Marsa Alam'],
    ['رأس غارب', 'Ras Gharib'], ['الجونة', 'El Gouna'], ['شلاتين', 'Shalateen'],
  ],
  'New Valley': [
    ['الخارجة', 'El Kharga'], ['الداخلة', 'El Dakhla'], ['الفرافرة', 'El Farafra'], ['باريس', 'Paris'], ['بلاط', 'Balat'],
  ],
  Matrouh: [
    ['مرسى مطروح', 'Marsa Matrouh'], ['العلمين', 'El Alamein'], ['العلمين الجديدة', 'New Alamein'],
    ['الضبعة', 'El Dabaa'], ['الحمام', 'El Hammam'], ['سيدي عبد الرحمن', 'Sidi Abdel Rahman'],
    ['السلوم', 'El Salloum'], ['سيوة', 'Siwa'], ['النجيلة', 'El Negaila'],
  ],
  'North Sinai': [
    ['العريش', 'El Arish'], ['بئر العبد', 'Bir El Abd'], ['الشيخ زويد', 'Sheikh Zuweid'], ['رفح', 'Rafah'],
    ['الحسنة', 'El Hasana'], ['نخل', 'Nakhl'],
  ],
  'South Sinai': [
    ['شرم الشيخ', 'Sharm El Sheikh'], ['الطور', 'El Tor'], ['دهب', 'Dahab'], ['نويبع', 'Nuweiba'],
    ['طابا', 'Taba'], ['سانت كاترين', 'Saint Catherine'], ['رأس سدر', 'Ras Sedr'], ['أبو رديس', 'Abu Rudeis'],
  ],
}

/** A governorate's areas, with the new cities added in Dashboard → الشحن that the list doesn't have. */
export function areasFor(governorate: string, settings?: ShippingSettings | null): readonly Area[] {
  const list = AREAS[governorate] ?? []
  const known = new Set(list.flatMap(([ar, en]) => [foldPlace(ar), foldPlace(en)]))
  const cities = cityGroupOf(settings?.city_group).cities
    .filter((c) => c.governorate === governorate && !known.has(foldPlace(c.ar)) && !known.has(foldPlace(c.en)))
    .map((c): Area => [c.ar || c.en, c.en || c.ar])
  return [...cities, ...list]
}

/** Arabic name for a picked area (so the shop reads it the same whatever the customer's language). */
export function areaInArabic(governorate: string, typed: string, settings?: ShippingSettings | null) {
  const needle = typed.trim().toLowerCase()
  const hit = areasFor(governorate, settings).find(([ar, en]) => ar === typed.trim() || en.toLowerCase() === needle)
  return hit ? hit[0] : typed.trim()
}
