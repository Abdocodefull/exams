import JSZip from 'jszip';

export interface PptxSlide {
  id: string;
  title: string;
  subtitle?: string;
  category?: string;
  badge?: string;
  bullets?: string[];
  notes?: string;
  formulaBox?: string;
  tipBox?: string;
  comparison?: {
    leftTitle: string;
    leftItems: string[];
    rightTitle: string;
    rightItems: string[];
  };
  imageUrl?: string;
  bgColor?: string;
  layout: 'cover' | 'content' | 'split' | 'formula' | 'comparison' | 'image_only';
}

export interface PptxDeck {
  id: string;
  title: string;
  description: string;
  author: string;
  createdAt: string;
  slides: PptxSlide[];
}

export const BUILTIN_PPTX_DECKS: PptxDeck[] = [
  {
    id: 'deck-qudrat-strategies',
    title: 'حقيبة استراتيجيات وتأسيس اختبار القدرات العامة',
    description: 'شرح مفصل وممنهج لأهم قواعد القسمين اللفظي والكمي وحيل الحل السريع',
    author: 'منصة قُدراتك التعليمية',
    createdAt: new Date().toISOString(),
    slides: [
      {
        id: 'strat-slide-1',
        layout: 'cover',
        category: 'البرنامج التدريبي الشامل',
        title: 'استراتيجيات التفوق والحل السريع في القدرات',
        subtitle: 'دليلك الممنهج لرفع الدرجة واجتياز الاختبار بامتياز (+90)',
        badge: 'قُدراتك 2026',
        bullets: [
          'إدارة الوقت: بمعدل دقيقة واحدة لكل مسألة',
          'التفكير الاستراتيجي والابتعاد عن العمليات الحسابية الطويلة',
          'إتقان مهارات القسم اللفظي: التناظر، إكمال الجمل، والخطأ السياقي',
          'إتقان مهارات القسم الكمي: الحساب، الجبر، والهندسة'
        ],
        tipBox: 'نصيحة ذهبية: القراءة السريعة والدقيقة لنص السؤال توفر عليك 40% من وقت الحل.'
      },
      {
        id: 'strat-slide-2',
        layout: 'content',
        category: 'القسم اللفظي – استراتيجيات التناظر',
        title: 'استراتيجية العلاقة والاتجاه في التناظر اللفظي',
        subtitle: 'المفتاح الذهبي لحل أي علاقة تناظر لفظي في ثوانٍ معدودة',
        badge: 'تناظر لفظي',
        bullets: [
          'كوّن جملة مفيدة واضحة تربط بين الكلمتين (مثال: "نار : دفء" -> النار تُعطي دفئاً).',
          'انتبه للاتجاه: العلاقة من اليمين إلى اليسار أم من اليسار إلى اليمين؟',
          'إذا تكررت العلاقة بين خيارين، ابحث عن الدقة أو الإيجابية والسلبية.',
          'العلاقات الأكثر تكراراً: سببية، مرحلية، جزء من كل، مكانية، واقترانية.'
        ],
        formulaBox: 'القاعدة: كلمة أ [علاقة واضحة] كلمة ب === الخيار الصحيح يجب أن يطابق نفس العلاقة والاتجاه تماماً.',
        tipBox: 'مثال: رئة : تنفس (عضو وظيفته) = عين : رؤية.'
      },
      {
        id: 'strat-slide-3',
        layout: 'content',
        category: 'القسم اللفظي – استيعاب المقروء',
        title: 'تكتيك قراءة الأسئلة أولاً في استيعاب المقروء',
        subtitle: 'كيف تكسب 5 دقائق كاملة في قطع النصوص الطويلة؟',
        badge: 'استيعاب المقروء',
        bullets: [
          'ابدأ بقراءة الأسئلة وتحديد الكلمات المفتاحية (Keyword) قبل قراءة القطعة.',
          'تحديد رقم الفقرة المطلوب في السؤال (وفقاً للفقرة 2، استنتج من الفقرة 4...).',
          'أسئلة العنوان الرئيسي أو الفكرة العامة تُجاب بعد الانتهاء من الأسئلة الفرعية.',
          'الضمائر وعودتها: ابحث عن أقرب اسم مذكر أو مؤنث يسبق الضمير مباشرة.'
        ],
        tipBox: 'تنبيه: لا تعتمد على معلوماتك الخارجية المسبقة، الإجابة دائماً داخل حدود النص القرائي فقط.'
      },
      {
        id: 'strat-slide-4',
        layout: 'formula',
        category: 'القسم الكمي – قوانين السرعة والزمن',
        title: 'مثلث الحركة السحري وقوانين السرعة والمسافة',
        subtitle: 'حل جميع مسائل اللحاق والقطارات والسرعة المتوسطة',
        badge: 'مسائل السرعة',
        bullets: [
          'المسافة = السرعة × الزمن',
          'السرعة = المسافة ÷ الزمن',
          'الزمن = المسافة ÷ السرعة',
          'السرعة المتوسطة (إذا كانت المسافات متساوية) = (2 × ع1 × ع2) ÷ (ع1 + ع2)'
        ],
        formulaBox: 'زمن اللحاق = (سرعة الجسم الأول × فارق زمن الانطلاق) ÷ فارق السرعتين',
        tipBox: 'احذر من تحويل الوحدات: للتحويل من (كم/ساعة) إلى (م/ثانية) اضرب في (5 ÷ 18).'
      },
      {
        id: 'strat-slide-5',
        layout: 'comparison',
        category: 'القسم الكمي – المقارنات الذهبية',
        title: 'تكتيكات أسئلة المقارنة بين كميتين',
        subtitle: 'متى نختار الخيار (د) المعطيات غير كافية؟',
        badge: 'مقارنات كمية',
        comparison: {
          leftTitle: 'حالات كفاية المعطيات (أ أو ب أو ج)',
          leftItems: [
            'وجود قيم عددية صريحة وثابتة للطرفين.',
            'الأشكال الهندسية المرسومة بقياسات وأبعاد محددة ومعلومة.',
            'المعادلات ذات الحل الوحيد الحقيقي.',
            'المتطابقات الرياضية المباشرة (مثل س² + ص²).'
          ],
          rightTitle: 'حالات عدم كفاية المعطيات (د)',
          rightItems: [
            'وجود متغير (س أو ص) بدون تحديد هل هو موجب أم سالب أم كسر أم صفر.',
            'أشكال هندسية غير مقاسة أو غير مرسومة على المقياس دون إشارات توازي.',
            'المسائل التي تعطي نتيجتين مختلفتين بتعويض قيمتين مختلفتين (مثلاً: س=0 وس=2).',
            'غياب شروط التعامد أو نصف القطر في الدوائر.'
          ]
        },
        tipBox: 'استراتيجية التعويض السريع: جرب دائماً (1، 0، -1، 0.5) عند مقارنة المتغيرات المجهولة.'
      },
      {
        id: 'strat-slide-6',
        layout: 'content',
        category: 'القسم الكمي – الهندسة والأشكال',
        title: 'قوانين مساحات الأشكال الهندسية الأكثر تكراراً',
        subtitle: 'المثلث، المربع، المستطيل، والدائرة والزوايا المحيطية',
        badge: 'قوانين هندسية',
        bullets: [
          'مساحة المثلث = ½ × القاعدة × الارتفاع',
          'مساحة الدائرة = ط × نق² | محيط الدائرة = 2 × ط × نق (حيث ط ≈ 3.14 أو 22/7)',
          'مساحة الجزء المظلل = مساحة الشكل الخارجي الأكبر - مساحة الشكل الداخلي',
          'مجموع زوايا المثلث = 180° | مجموع زوايا الشكل الرباعي = 360°',
          'المثلث المشهور (فيثاغورس): (3, 4, 5) ومضاعفاتها: (6, 8, 10)، (5, 12, 13).'
        ],
        formulaBox: 'الزاوية المحيطية المرسومة في نصف دائرة تكون دائماً قائمة وتساوي 90°.',
        tipBox: 'حيلة هندسية: إذا رسم مربع داخل دائرة، فإن قطر الدائرة = قطر المربع.'
      },
      {
        id: 'strat-slide-7',
        layout: 'content',
        category: 'القسم الكمي – التدرج والنسب',
        title: 'استراتيجية التدرج المنتظم في حل مسائل النسبة والربح',
        subtitle: 'الوصول للحل ذهنياً دون كتابة معادلات طويلة',
        badge: 'التدرج المنتظم',
        bullets: [
          'إذا كان 100% يمثل المبلغ الأصلي (س ريال).',
          'احذف صفراً للحصول على 10% فوراً.',
          'اقسم الـ 10% على 2 للحصول على 5% أو على 10 للحصول على 1%.',
          'اجمع أو اضرب للوصول للنسبة المطلوبة (مثال: 15% = 10% + 5%).',
          'مسائل التخفيض: سعر السلعة بعد تخفيض 20% = 80% من السعر الأصلي.'
        ],
        tipBox: 'مثال: سلعة قيمتها 400 ريال عليها خصم 25%. (10% = 40، 20% = 80، 5% = 20، إجمالي الخصم = 100 ريال، السعر النهائي = 300 ريال).'
      }
    ]
  },
  {
    id: 'deck-speed-math',
    title: 'تكتيكات الحساب الذهني الفوري والجبر',
    description: 'قواعد الآحاد، الأنماط، ومسائل الأعمار والمصافحات',
    author: 'أكاديمية قُدراتك للتميز',
    createdAt: new Date().toISOString(),
    slides: [
      {
        id: 'speed-slide-1',
        layout: 'cover',
        category: 'الحساب الذهني السريع',
        title: 'تكتيكات الحساب الذهني الفوري والآحاد',
        subtitle: 'حل المسائل الحسابية المعقدة في 15 ثانية',
        badge: 'سرعة البديهة',
        bullets: [
          'ضرب الآحاد لتحديد الجواب الصحيح من الخيارات فوراً',
          'قوانين المصافحات والدوريات والأعمار',
          'قوانين الأسس والجذور الذهبية',
          'استراتيجية تجريب الخيارات بذكاء (الوسط أولاً)'
        ],
        tipBox: 'تذكر: في اختبار القدرات لا تحتاج لحساب النواتج الضخمة كاملة، رقم الآحاد غالباً يحسم الخيار الصحيح.'
      },
      {
        id: 'speed-slide-2',
        layout: 'content',
        category: 'قوانين المصافحات والأعمار',
        title: 'قانون المصافحات والدوريات الزمانية',
        subtitle: 'المصافحات، أعياد الميلاد، وتحديد أيام الأسبوع',
        badge: 'قوانين دورية',
        bullets: [
          'عدد المصافحات بين (ن) من الأشخاص = [ ن × (ن - 1) ] ÷ 2',
          'دوريات الأيام: نقسم عدد الأيام على 7 ونحسب الباقي ابتداءً من اليوم التالي.',
          'دوريات الساعات: نقسم عدد الساعات على 24 ونحسب الباقي.',
          'مسائل الأعمار: أفضل طريقة هي تجريب الخيارات وتطبيق الفارق الزمني على الطرفين.'
        ],
        formulaBox: 'مثال مصافحات: 8 أشخاص صافح كل منهم الآخر مرة واحدة = (8 × 7) ÷ 2 = 56 ÷ 2 = 28 مصافحة.',
        tipBox: 'إذا كان اليوم السبت، بعد 50 يوماً؟ 50 ÷ 7 = 7 والباقي 1، إذن اليوم هو الأحد.'
      },
      {
        id: 'speed-slide-3',
        layout: 'formula',
        category: 'الجبر والأسس',
        title: 'المتطابقات الشهيرة وقوانين الأسس',
        subtitle: 'تبسيط الكسور الجبرية والجذور التربيعية والتكعيبية',
        badge: 'متطابقات جبرية',
        bullets: [
          'الفرق بين مربعين: س² - ص² = (س - ص)(س + ص)',
          'مربع مجموع حدين: (س + ص)² = س² + 2س ص + ص²',
          'مربع فرق حدين: (س - ص)² = س² - 2س ص + ص²',
          'في الضرب تُجمع الأسس (إذا توحد الأساس): س³ × س⁴ = س⁷',
          'في القسمة تُطرح الأسس: س⁶ ÷ س² = س⁴'
        ],
        formulaBox: 'أي عدد غير الصفر مرفوع للأس صفر يساوي 1 (س⁰ = 1). والأس السالب يقلب الكسر: س⁻¹ = 1/س.',
        tipBox: 'تطبيق شهير: (1001² - 999²) = (1001 - 999)(1001 + 999) = 2 × 2000 = 4000 فوراً!'
      }
    ]
  }
];

/**
 * Parse an uploaded .pptx file using JSZip
 */
export async function parsePptxFile(file: File): Promise<PptxDeck> {
  const zip = new JSZip();
  const zipContent = await zip.loadAsync(file);

  const slideFiles: string[] = [];
  zipContent.forEach((relativePath) => {
    if (relativePath.startsWith('ppt/slides/slide') && relativePath.endsWith('.xml')) {
      slideFiles.push(relativePath);
    }
  });

  // Sort slides in natural order: slide1, slide2, slide3...
  slideFiles.sort((a, b) => {
    const numA = parseInt(a.replace(/[^0-9]/g, ''), 10) || 0;
    const numB = parseInt(b.replace(/[^0-9]/g, ''), 10) || 0;
    return numA - numB;
  });

  // Check for media images
  const mediaMap: Record<string, string> = {};
  for (const path in zipContent.files) {
    if (path.startsWith('ppt/media/')) {
      const ext = path.split('.').pop()?.toLowerCase();
      if (['png', 'jpg', 'jpeg', 'svg', 'webp', 'gif'].includes(ext || '')) {
        try {
          const blob = await zipContent.file(path)?.async('blob');
          if (blob) {
            mediaMap[path] = URL.createObjectURL(blob);
          }
        } catch {}
      }
    }
  }

  const slides: PptxSlide[] = [];

  for (let i = 0; i < slideFiles.length; i++) {
    const slidePath = slideFiles[i];
    const xmlText = await zipContent.file(slidePath)?.async('text');
    if (!xmlText) continue;

    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml');

    // Extract all text elements (<a:t>)
    const textNodes = xmlDoc.getElementsByTagName('a:t');
    const texts: string[] = [];
    for (let t = 0; t < textNodes.length; t++) {
      const val = textNodes[t].textContent?.trim();
      if (val) texts.push(val);
    }

    // Determine Title, Subtitle, and Bullets
    let title = `الشريحة ${i + 1}`;
    let subtitle = '';
    const bullets: string[] = [];

    if (texts.length > 0) {
      title = texts[0];
      if (texts.length > 1) {
        if (texts[1].length < 80 && texts.length > 2) {
          subtitle = texts[1];
          bullets.push(...texts.slice(2));
        } else {
          bullets.push(...texts.slice(1));
        }
      }
    }

    // Check if slide contains an image link
    const firstMediaKey = Object.keys(mediaMap)[i] || undefined;
    const imageUrl = firstMediaKey ? mediaMap[firstMediaKey] : undefined;

    slides.push({
      id: `pptx-slide-${i + 1}-${Date.now()}`,
      layout: i === 0 && !imageUrl ? 'cover' : imageUrl && bullets.length === 0 ? 'image_only' : 'content',
      category: `عرض بوربوينت • شريحة ${i + 1}`,
      title: title || `شريحة ${i + 1}`,
      subtitle,
      badge: `شريحة ${i + 1} من ${slideFiles.length}`,
      bullets: bullets.length > 0 ? bullets : undefined,
      imageUrl,
      tipBox: bullets.length > 4 ? 'نصيحة المعلم: استخدم قلم وأدوات الشرح للتركيز على النقاط الرئيسية.' : undefined
    });
  }

  // Fallback if no slides extracted
  if (slides.length === 0) {
    slides.push({
      id: `slide-fallback-${Date.now()}`,
      layout: 'cover',
      category: 'عرض بوربوينت',
      title: file.name.replace(/\.[^/.]+$/, ''),
      subtitle: 'تم استيراد العرض التقديمي بنجاح ويمكنك الرسم والتفاعل عليه الآن',
      badge: 'شريحة 1 من 1',
      bullets: ['استخدم شريط الأدوات في الأسفل للرسم والتمييز بالليزر والكتابة بحرية.']
    });
  }

  const cleanTitle = file.name.replace(/\.[^/.]+$/, '').trim() || 'عرض تقديمي بوربوينت';

  return {
    id: `pptx-deck-${Date.now()}`,
    title: cleanTitle,
    description: `عرض تقديمي تم استيراده من ملف (${file.name}) يحتوي على ${slides.length} شريحة`,
    author: 'المعلم',
    createdAt: new Date().toISOString(),
    slides
  };
}

/**
 * Create a PowerPoint deck from user-uploaded slide images (PNG/JPG/WEBP)
 */
export async function createDeckFromImages(files: FileList | File[], titleName = 'شرائح عرض صور'): Promise<PptxDeck> {
  const fileArray = Array.from(files);
  const slides: PptxSlide[] = [];

  for (let i = 0; i < fileArray.length; i++) {
    const file = fileArray[i];
    const objectUrl = URL.createObjectURL(file);
    slides.push({
      id: `img-slide-${i + 1}-${Date.now()}`,
      layout: 'image_only',
      category: `شريحة مصورة • ${i + 1}`,
      title: file.name.replace(/\.[^/.]+$/, ''),
      badge: `صورة ${i + 1} من ${fileArray.length}`,
      imageUrl: objectUrl
    });
  }

  return {
    id: `deck-images-${Date.now()}`,
    title: titleName,
    description: `عرض شرائح مصور تم إنشاؤه من ${fileArray.length} صورة`,
    author: 'المعلم',
    createdAt: new Date().toISOString(),
    slides
  };
}
