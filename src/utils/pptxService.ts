import JSZip from 'jszip';
import { PPTXPresentation, PPTXSlide } from '../types';

const STORAGE_KEY = 'qudrat_pptx_presentations_v1';

/**
 * Built-in presentations so teachers have rich slides ready immediately
 */
export const BUILT_IN_PRESENTATIONS: PPTXPresentation[] = [
  {
    id: 'qudrat_strategies_mastery',
    title: 'استراتيجيات التميز والتكتيكات الذهبية في اختبار القدرات (+95%)',
    fileName: 'استراتيجيات_القدرات_2026.pptx',
    slideCount: 8,
    uploadedAt: new Date().toISOString(),
    slides: [
      {
        id: 'strat_slide_1',
        slideNumber: 1,
        title: 'استراتيجيات التميز والتكتيكات الذهبية في اختبار القدرات',
        subTitle: 'دليل المعلم والشرح التفاعلي لاقتناص الدرجة الكاملة (+95%)',
        layout: 'hero',
        accentColor: '#f59e0b',
        contentParagraphs: [
          'أهلاً بكم في جلسة الشرح التفاعلية المباشرة لاختبار القدرات العامة.',
          'استخدم أدوات السبورة الذكية (القلم، التظليل، المسطرة، الحاسبة) لتدوين الملاحظات ومشاركة الحلول مع الطلاب خطوة بخطوة.'
        ],
        bulletPoints: [
          'إدارة الدقيقة الواحدة لكل سؤال دون توتر أو تسويف.',
          'تكتيك الاستبعاد الذكي للخيارين المتناقضين أو البعيدين.',
          'استيعاب المقروء: تقنية قراءة السؤال والخيارات قبل قراءة الفقرة.',
          'القوانين الذهبية للقسم الكمي وتفادي الفخاخ الحسابية الشائعة.'
        ]
      },
      {
        id: 'strat_slide_2',
        slideNumber: 2,
        title: 'تكتيك الاستبعاد الذكي (Smart Elimination)',
        subTitle: 'كيف ترفع نسبة صحة الإجابة من 25% إلى 50% أو 100% خلال 10 ثوانٍ؟',
        layout: 'split',
        accentColor: '#1777c5',
        contentParagraphs: [
          'في اختبار قياس، تم وضع الخيارات بعناية فائقة، لكن 70% من الأسئلة تحتوي على خيارين متطرفين يمكن استبعادهما فوراً بالنظر المنطقي.'
        ],
        bulletPoints: [
          'استبعاد الخيارات المتطرفة: إذا كانت الأرقام (12، 14، 16، 180) فالرقم 180 مستبعد غالباً.',
          'استبعاد الترادف في الخيارات: إذا كان هناك خياران يعنيان نفس الشيء لفظياً، كلاهما مستبعد.',
          'خيار "المعطيات غير كافية": اختره فقط إذا أمكن إيجاد نتيجتين مختلفتين صحيحتين للمسألة.',
          'تطبيق قلم الشرح: ظلل الكلمة المحورية في رأس السؤال قبل النظر للخيارات.'
        ]
      },
      {
        id: 'strat_slide_3',
        slideNumber: 3,
        title: 'القسم اللفظي: العلاقات العشر الأكثر تكراراً في التناظر',
        subTitle: 'تحديد نوع العلاقة والاتجاه هو مفتاح الحل المضمون',
        layout: 'table',
        accentColor: '#10b981',
        contentParagraphs: [
          'تأكد دائماً من الاتجاه (من اليمين إلى اليسار، أم من اليسار إلى اليمين)، وصياغة جملة مفيدة تربط بين الكلمتين.'
        ],
        tables: [
          [
            ['نوع العلاقة', 'مثال قياس', 'الجملة الرابطة التوضيحية'],
            ['كل إلى جزء', 'يوم : ساعة', 'اليوم يتكون من ساعات'],
            ['مكانية', 'محراب : مسجد', 'المحراب يقع داخل المسجد'],
            ['زمانية', 'نوم : ليل', 'النوم وقته في الليل'],
            ['سببية ونتيجة', 'فيروس : مرض', 'الفيروس يسبب المرض'],
            ['تدرج ومرحلية', 'طفل : شاب', 'الطفل يتدرج ويصبح شاباً'],
            ['أداة ووظيفتها', 'مشرط : جراح', 'المشرط أداة يستخدمها الجراح']
          ]
        ],
        bulletPoints: [
          'تنبيه مهم: انتبه لانعكاس العلاقة في الخيارات؛ فالعلاقة (جراح : مشرط) تختلف عن (مشرط : جراح).'
        ]
      },
      {
        id: 'strat_slide_4',
        slideNumber: 4,
        title: 'استيعاب المقروء: تقنية القراءة الانتقائية الفائقة',
        subTitle: 'لا تضيع 5 دقائق في قراءة النص كاملاً من البداية!',
        layout: 'content',
        accentColor: '#7c3aed',
        contentParagraphs: [
          'الخطأ الشائع لدى 80% من الطلاب هو قراءة النص المطول ثم الانتقال للأسئلة ونسيان التفاصيل، مما يضطرهم لإعادة قراءة النص 3 مرات!'
        ],
        bulletPoints: [
          'الخطوة 1: اقرأ رأس السؤال أولاً وحدد الكلمة المفتاحية (مثال: "في الفقرة 3"، "العام 2006"، "سبب انقراض...").',
          'الخطوة 2: اذهب مباشرة إلى الفقرة المحددة وابحث بالعين مسحاً سريعاً (Scanning) عن الكلمة المفتاحية.',
          'الخطوة 3: اقرأ الجملة التي تسبق الكلمة المفتاحية والجملة التي تليها لاقتناص الإجابة الدقيقة.',
          'الخطوة 4: سؤال "أنسب عنوان للنص" يُجاب عليه بعد الانتهاء من كافة أسئلة القطعة لأنك تكون قد فهمت الفكرة العامة الشاملة.'
        ]
      },
      {
        id: 'strat_slide_5',
        slideNumber: 5,
        title: 'القسم الكمي: القوانين الذهبية السريعة (بدون معادلات معقدة)',
        subTitle: 'قوانين المصافحات، المتتابعات، ومجموع الأعداد المتتالية',
        layout: 'split',
        accentColor: '#ea580c',
        contentParagraphs: [
          'استخدم قلم السبورة لكتابة التطبيق بالأرقام على هذه القوانين فوراً مع الطلاب.'
        ],
        bulletPoints: [
          'قانون المصافحات / المباريات: عدد المصافحات = ن × (ن - 1) ÷ 2  (حيث ن هو عدد الأشخاص).',
          'مجموع الأعداد من 1 إلى ن: المجموع = ن × (ن + 1) ÷ 2.',
          'قانون الصف (الموقع): مجموع الطلاب في الصف = (ترتيبه من الأمام + ترتيبه من الخلف) - 1.',
          'السرعة المتوسطة لرحلة ذهاب وإياب بنفس المسافة: (2 × س × ص) ÷ (س + ص).',
          'زمن العمل المشترك (حنفيتان / شخصان): حاصل ضربهما ÷ حاصل جمعهما.'
        ]
      },
      {
        id: 'strat_slide_6',
        slideNumber: 6,
        title: 'مسائل الأعمار والنسب المئوية: تكتيك التجريب الذكي',
        subTitle: 'كيف تبدأ بتجريب الخيار (ب) أو (ج) لتوفير نصف وقت السؤال؟',
        layout: 'content',
        accentColor: '#0284c7',
        contentParagraphs: [
          'مسألة تدريبية: عمر محمد ثلاثة أضعاف عمر ابنه، ومجموع عمريهما 48 سنة. ما عمر الابن؟',
          'الخيارات: [أ. 10 سنوات | ب. 12 سنة | ج. 14 سنة | د. 16 سنة]'
        ],
        bulletPoints: [
          'الحل السريع بالتجريب: جرّب (12) -> إذا كان الابن 12، فإن الأب 12 × 3 = 36. المجموع 12 + 36 = 48 سنة بالضبط! تم الحل في 8 ثوانٍ.',
          'الحل الرياضي بالقلم: س + 3س = 48  ==>  4س = 48  ==>  س = 12 سنة.',
          'قانون الزيادة أو النقصان المئوي: النسبة المئوية = (مقدار التغير ÷ القيمة الأصلية) × 100.'
        ]
      },
      {
        id: 'strat_slide_7',
        slideNumber: 7,
        title: 'الهندسة: المثلثات المشهورة والمساحات في اختبار قياس',
        subTitle: 'احفظ هذه النسب الثلاث لتجيب على 90% من مسائل الهندسة دون آلة حاسبة',
        layout: 'split',
        accentColor: '#d97706',
        contentParagraphs: [
          'يمكنك استخدام أداة المسطرة الهندسية لقياس ورسم الأشكال التوضيحية مباشرة على السبورة.'
        ],
        bulletPoints: [
          'مثلث فيثاغورس الشهير 1: (3 ، 4 ، 5) ومضاعفاته (6 ، 8 ، 10) و (9 ، 12 ، 15).',
          'مثلث فيثاغورس الشهير 2: (5 ، 12 ، 13) ومضاعفاته (10 ، 24 ، 26).',
          'المثلث الثلاثيني الستيني: الضلع المقابل لزاوية 30° يساوي نصف طول الوتر تماماً.',
          'المثلث المتطابق الضلعين القائم (45°-45°): الوتر = طول الضلع × جذر 2.',
          'مساحة الدائرة = ط نق²  |  محيط الدائرة = 2 ط نق (حيث ط = 3.14 أو 22/7).'
        ]
      },
      {
        id: 'strat_slide_8',
        slideNumber: 8,
        title: 'خريطة طريق يوم الاختبار والوصول لـ +95%',
        subTitle: 'نصائح ليلة الاختبار واستراتيجية إدارة الطاقة الذهنية',
        layout: 'hero',
        accentColor: '#16a34a',
        contentParagraphs: [
          'تذكر أن اختبار القدرات يقيس المهارة الذهنية وسرعة البديهة والهدوء، وليس الحفظ المجرد.'
        ],
        bulletPoints: [
          'النوم الكافي (7 ساعات على الأقل) ليلة الاختبار لضمان أقصى تركيز عصبي.',
          'لا تقف عند أي سؤال أكثر من دقيقة واحدة؛ ضع علامة مبدئية وانتقل فوراً ثم عد إليه لاحقاً.',
          'التظليل الفوري في ورقة الإجابة أو تأكيد الخيار حاسوبياً وعدم تأجيل التظليل لنهاية القسم.',
          'استعن بالله وثق بالتدريب والتأسيس الذي بذلته.. وبالتوفيق لجميع أبطال قدراتك!'
        ]
      }
    ]
  },
  {
    id: 'quantitative_formulas_bank',
    title: 'بنك قوانين ومسائل القسم الكمي (قوانين الجبر والهندسة)',
    fileName: 'قوانين_الكمي_والهندسة.pptx',
    slideCount: 5,
    uploadedAt: new Date().toISOString(),
    slides: [
      {
        id: 'quant_1',
        slideNumber: 1,
        title: 'بنك القوانين السريعة للقسم الكمي في قياس',
        subTitle: 'ملخص شامل للقوانين الأكثر تكراراً مع مساحات للشرح العملي على السبورة',
        layout: 'hero',
        accentColor: '#2563eb',
        contentParagraphs: [
          'هذا العرض التقديمي مخصص للتركيز على القوانين الحسابية الأكثر تكراراً في نماذج المحوسب والورقي.'
        ],
        bulletPoints: [
          'قوانين الأسس والجذور وقوى العدد 10.',
          'مسائل الحركات والسرعة والزمن.',
          'قوانين المضلعات والزوايا الداخلية والخارجية.',
          'مسائل الكسور والنسب المئوية والربح والخسارة.'
        ]
      },
      {
        id: 'quant_2',
        slideNumber: 2,
        title: 'قوانين الأسس والجذور الذهبية',
        subTitle: 'تبسيط العمليات الحسابية في ثوانٍ',
        layout: 'split',
        accentColor: '#059669',
        contentParagraphs: [
          'في الضرب نجمع الأسس إذا تشابهت الأساسات، وفي القسمة نطرح الأسس.'
        ],
        bulletPoints: [
          'س^أ × س^ب = س^(أ + ب)',
          'س^أ ÷ س^ب = س^(أ - ب)',
          '(س^أ)^ب = س^(أ × ب)',
          'أي عدد أسه صفر يساوي 1 (ما عدا صفر^صفر).',
          'س^-أ = 1 ÷ س^أ (الأس السالب يقلب الكسر).',
          'جذر(أ × ب) = جذر(أ) × جذر(ب)  |  تنبيه: جذر(أ + ب) لا يساوي جذر أ + جذر ب!'
        ]
      },
      {
        id: 'quant_3',
        slideNumber: 3,
        title: 'قوانين السرعة والحركة والمسافة',
        subTitle: 'المثلث الحركي الأساسي وزمن الالتقاء',
        layout: 'split',
        accentColor: '#d97706',
        contentParagraphs: [
          'المسافة = السرعة × الزمن  |  السرعة = المسافة ÷ الزمن  |  الزمن = المسافة ÷ السرعة'
        ],
        bulletPoints: [
          'جسمان يتحركان في اتجاهين متعاكسين (يقتربان): نجمع السرعتين (السرعة النسبية = ع1 + ع2).',
          'جسمان يتحركان في نفس الاتجاه (أحدهما يلاحق الآخر): نطرح السرعتين (السرعة النسبية = ع1 - ع2).',
          'زمن الالتقاء = المسافة بينهما ÷ السرعة النسبية.',
          'التحويل من كم/ساعة إلى م/ث: نضرب في 5 ÷ 18.',
          'التحويل من م/ث إلى كم/ساعة: نضرب في 18 ÷ 5.'
        ]
      },
      {
        id: 'quant_4',
        slideNumber: 4,
        title: 'الهندسة: زوايا المضلعات والأشكال الرباعية',
        subTitle: 'مجموع الزوايا الداخلية والخارجية وقوانين الأقطار',
        layout: 'content',
        accentColor: '#dc2626',
        contentParagraphs: [
          'استخدم القلم لرسم الأقطار وتدوين قياسات الزوايا على السبورة.'
        ],
        bulletPoints: [
          'مجموع قياسات الزوايا الداخلية لأي مضلع = (ن - 2) × 180°  (حيث ن عدد الأضلاع).',
          'المثلث = 180°  |  الرباعي = 360°  |  الخماسي = 540°  |  السداسي = 720°.',
          'قياس الزاوية الداخلية لمضلع منتظم = [(ن - 2) × 180°] ÷ ن  (السداسي المنتظم = 120°).',
          'مجموع الزوايا الخارجية لأي مضلع محدب دائماً = 360° مهما كان عدد أضلاعه.',
          'عدد أقطار المضلع = [ن × (ن - 3)] ÷ 2.'
        ]
      },
      {
        id: 'quant_5',
        slideNumber: 5,
        title: 'مسائل المقارنات الكمية: أسلوب الحل السريع',
        subTitle: 'القيمة الأولى أكبر (أ) - الثانية أكبر (ب) - متساويتان (ج) - المعطيات غير كافية (د)',
        layout: 'table',
        accentColor: '#4f46e5',
        contentParagraphs: [
          'استراتيجية التجريب بأرقام سالبة، موجبة، وكسور وصفر لكشف المعطيات غير الكافية.'
        ],
        tables: [
          [
            ['القيمة الأولى', 'القيمة الثانية', 'طريقة الحل السريع', 'الخيار الصائب'],
            ['(0.2)³', '(0.2)²', 'في الكسور بين 0 و 1 كلما زاد الأس صغرت القيمة', 'ب (الثانية أكبر)'],
            ['جذر(64 + 36)', 'جذر 64 + جذر 36', 'الأولى = جذر 100 = 10 | الثانية = 8 + 6 = 14', 'ب (الثانية أكبر)'],
            ['س²', 'س³ (س غير معرّفة)', 'إذا س = 2 فالأولى 4 والثانية 8 | إذا س = -2 فالأولى 4 والثانية -8', 'د (المعطيات غير كافية)'],
            ['مساحة مربع محيطه 20', 'مساحة مستطيل أبعاده 4 و 6', 'ضلع المربع 5 ومساحته 25 | مساحة المستطيل 24', 'أ (الأولى أكبر)']
          ]
        ]
      }
    ]
  },
  {
    id: 'verbal_skills_bank',
    title: 'أسرار وتدريبات القسم اللفظي (الخطأ السياقي وإكمال الجمل)',
    fileName: 'أسرار_القسم_اللفظي.pptx',
    slideCount: 4,
    uploadedAt: new Date().toISOString(),
    slides: [
      {
        id: 'verb_1',
        slideNumber: 1,
        title: 'إتقان القسم اللفظي: استراتيجيات الخطأ السياقي',
        subTitle: 'الكلمة الشاذة التي تفسد المعنى الحكيم للجملة',
        layout: 'hero',
        accentColor: '#0891b2',
        contentParagraphs: [
          'الخطأ السياقي لا يبحث عن خطأ نحوي أو إملائي، بل عن كلمة صحيحة لغوياً ولكنها غير مناسبة لسياق الجملة وتناقض معناها الحكيم.'
        ],
        bulletPoints: [
          'غالباً ما يكون عكس الكلمة هو الصواب (مثل: تزيد بدلاً من تنقص، نجاح بدلاً من فشل).',
          'الجمل في الغالب حكم أو أمثال أو حقائق علمية وأخلاقية مثبتة.',
          'استخدم قلم التظليل لتظليل الكلمات الأربع المرشحة ومقارنتها بالسياق العام.'
        ]
      },
      {
        id: 'verb_2',
        slideNumber: 2,
        title: 'نماذج تدريبية على الخطأ السياقي مع التحليل',
        subTitle: 'تدرب على اكتشاف الكلمة التي عكست المعنى',
        layout: 'content',
        accentColor: '#9333ea',
        contentParagraphs: [
          'نموذج 1: "إياك وفضول الكلام، فإنه يستر عيوبك، ويكشف ما خفي من محاسنك."',
          'التحليل: فضول الكلام (الكلام الزائد) لا يستر العيوب بل يكشفها! إذن الكلمة الخاطئة هي "يستر" والتصويب "يكشف".'
        ],
        bulletPoints: [
          'نموذج 2: "من زاد حياؤه ذهب سروره، واستهان به الناس."',
          'التحليل: الحياء فضيلة تزيد من سرور الإنسان واحترام الناس له، والكلمة الخاطئة هي "زاد" والتصويب "قلّ".',
          'نموذج 3: "الرجل الصالح هو الذي يظن بالناس السوء، ويرى في نفسه الفضل."',
          'التحليل: الرجل الصالح يظن بالناس الخير، والكلمة الخاطئة هي "السوء" أو "الصالح".'
        ]
      },
      {
        id: 'verb_3',
        slideNumber: 3,
        title: 'استراتيجيات إكمال الجمل: الروابط اللغوية والتوازي',
        subTitle: 'مفاتيح الربط الذهبي (لكن، على الرغم، بالرغم، إضافة إلى، لذلك)',
        layout: 'split',
        accentColor: '#059669',
        contentParagraphs: [
          'تقسم روابط الجمل إلى نوعين رئيسيين: روابط التوافق والتأييد، وروابط التعارض والاستدراك.'
        ],
        bulletPoints: [
          'روابط التعارض: (لكن، على الرغم من، غير أن، بل، إلا أن) ==> الفراغ الثاني يكون معاكساً في المعنى للأول.',
          'روابط التوافق: (لذلك، إضافة إلى، كما أن، وبالتالي) ==> الفراغ الثاني يسير في نفس اتجاه الفراغ الأول مدحاً أو ذماً.',
          'طريقة الحل: جرّب الكلمة الأولى في الفراغ الأول أولاً؛ إذا صلحت اختبر الكلمة الثانية، ولا تكتفِ بصحة كلمة واحدة.'
        ]
      },
      {
        id: 'verb_4',
        slideNumber: 4,
        title: 'تدريب تفاعلي مباشر على إكمال الجمل',
        subTitle: 'شارك مع الطلاب ودوّن الملاحظات بالقلم على الشريحة',
        layout: 'content',
        accentColor: '#e11d48',
        contentParagraphs: [
          'السؤال: "لا تجادل ......... فقد يخطئ الناس في ......... بينكما."',
          'الخيارات: [أ. الحكيم / المقارنة | ب. الأحمق / التفريق | ج. الجاهل / الجمع | د. العالم / الخصام]'
        ],
        bulletPoints: [
          'المفتاح الذهبي: الجدال مع الأحمق يجعل الناس لا يفرقون بين العاقل والأحمق.',
          'الإجابة الصحيحة المعتمدة في قياس: الخيار (ب) "الأحمق / التفريق".',
          'استخدم قلم التمييز لوضع خط تحت "يخطئ الناس" كدليل على أن الطرف الثاني شخص سلبي.'
        ]
      }
    ]
  }
];

/**
 * Extract text runs from an XML node safely
 */
function extractTextFromNode(node: Element): string {
  const textNodes = node.getElementsByTagName('a:t');
  let result = '';
  for (let i = 0; i < textNodes.length; i++) {
    result += (textNodes[i].textContent || '') + ' ';
  }
  return result.trim();
}

/**
 * Extract paragraph contents from an XML shape
 */
function extractParagraphsFromShape(shape: Element): { text: string; isBullet: boolean }[] {
  const paragraphs = shape.getElementsByTagName('a:p');
  const results: { text: string; isBullet: boolean }[] = [];

  for (let i = 0; i < paragraphs.length; i++) {
    const p = paragraphs[i];
    const text = extractTextFromNode(p);
    if (!text) continue;

    // Check if bullet point
    const pPr = p.getElementsByTagName('a:pPr')[0];
    const hasBullet = Boolean(
      pPr && (pPr.getElementsByTagName('a:buChar').length > 0 || pPr.getElementsByTagName('a:buAutoNum').length > 0)
    );

    results.push({ text, isBullet: hasBullet });
  }

  return results;
}

/**
 * Extract table from a shape
 */
function extractTableFromNode(tblNode: Element): string[][] {
  const rows = tblNode.getElementsByTagName('a:tr');
  const tableData: string[][] = [];

  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    const cells = row.getElementsByTagName('a:tc');
    const rowData: string[] = [];

    for (let c = 0; c < cells.length; c++) {
      const cell = cells[c];
      const text = extractTextFromNode(cell);
      rowData.push(text);
    }

    if (rowData.some(cellText => cellText.trim() !== '')) {
      tableData.push(rowData);
    }
  }

  return tableData;
}

/**
 * Parse a real PPTX file uploaded by the user using JSZip and XML parsing
 */
export async function parsePPTXFile(file: File): Promise<PPTXPresentation> {
  const arrayBuffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuffer);

  // 1. Find all slide files: ppt/slides/slide{N}.xml
  const slideFileNames: string[] = [];
  zip.forEach((relativePath) => {
    if (relativePath.match(/^ppt\/slides\/slide[0-9]+\.xml$/i)) {
      slideFileNames.push(relativePath);
    }
  });

  // Sort slides numerically: slide1.xml, slide2.xml, slide10.xml...
  slideFileNames.sort((a, b) => {
    const numA = parseInt(a.replace(/[^0-9]/g, ''), 10) || 0;
    const numB = parseInt(b.replace(/[^0-9]/g, ''), 10) || 0;
    return numA - numB;
  });

  if (slideFileNames.length === 0) {
    throw new Error('لم يتم العثور على شرائح في ملف العرض التقديمي (PPTX). تأكد من صحة الملف.');
  }

  const parser = new DOMParser();
  const slides: PPTXSlide[] = [];

  // Parse each slide
  for (let i = 0; i < slideFileNames.length; i++) {
    const slidePath = slideFileNames[i];
    const slideIndex = i + 1;
    const slideXmlStr = await zip.file(slidePath)?.async('string');
    if (!slideXmlStr) continue;

    const xmlDoc = parser.parseFromString(slideXmlStr, 'application/xml');

    // Check relationship file for images: ppt/slides/_rels/slide{N}.xml.rels
    const relsPath = slidePath.replace('ppt/slides/', 'ppt/slides/_rels/') + '.rels';
    const relsXmlStr = await zip.file(relsPath)?.async('string');
    const imageMap = new Map<string, string>(); // rId -> image file path

    if (relsXmlStr) {
      const relsDoc = parser.parseFromString(relsXmlStr, 'application/xml');
      const relElements = relsDoc.getElementsByTagName('Relationship');
      for (let r = 0; r < relElements.length; r++) {
        const rel = relElements[r];
        const type = rel.getAttribute('Type') || '';
        const id = rel.getAttribute('Id') || '';
        const target = rel.getAttribute('Target') || '';

        if (type.includes('image') && target && id) {
          // Normalize target path (e.g. "../media/image1.png" -> "ppt/media/image1.png")
          let cleanTarget = target.replace(/^\.\.\//, 'ppt/');
          if (!cleanTarget.startsWith('ppt/')) {
            cleanTarget = 'ppt/' + cleanTarget;
          }
          imageMap.set(id, cleanTarget);
        }
      }
    }

    // Extract images used on this slide
    const slideImages: string[] = [];
    const blipElements = xmlDoc.getElementsByTagName('a:blip');
    for (let b = 0; b < blipElements.length; b++) {
      const embedId = blipElements[b].getAttribute('r:embed');
      if (embedId && imageMap.has(embedId)) {
        const imagePath = imageMap.get(embedId)!;
        const imgFile = zip.file(imagePath);
        if (imgFile) {
          const mimeType = imagePath.endsWith('.jpg') || imagePath.endsWith('.jpeg')
            ? 'image/jpeg'
            : imagePath.endsWith('.svg')
            ? 'image/svg+xml'
            : 'image/png';
          const base64 = await imgFile.async('base64');
          slideImages.push(`data:${mimeType};base64,${base64}`);
        }
      }
    }

    // Extract title & texts
    let slideTitle = '';
    let slideSubTitle = '';
    const paragraphsList: string[] = [];
    const bulletList: string[] = [];
    const tablesList: string[][][] = [];

    // Extract shapes
    const shapes = xmlDoc.getElementsByTagName('p:sp');
    for (let s = 0; s < shapes.length; s++) {
      const shape = shapes[s];

      // Check placeholder type (title vs body)
      const ph = shape.getElementsByTagName('p:ph')[0];
      const phType = ph ? ph.getAttribute('type') : null;

      const shapeParagraphs = extractParagraphsFromShape(shape);

      if (phType === 'title' || phType === 'ctrTitle') {
        const titleText = shapeParagraphs.map(p => p.text).join(' ').trim();
        if (titleText && !slideTitle) {
          slideTitle = titleText;
          continue;
        }
      }

      if (phType === 'subTitle') {
        const subText = shapeParagraphs.map(p => p.text).join(' ').trim();
        if (subText && !slideSubTitle) {
          slideSubTitle = subText;
          continue;
        }
      }

      shapeParagraphs.forEach(item => {
        if (item.isBullet || item.text.startsWith('•') || item.text.startsWith('-')) {
          bulletList.push(item.text.replace(/^[•\-]\s*/, ''));
        } else {
          // If first shape and no title yet, check if it's short enough to be a title
          if (!slideTitle && item.text.length < 80) {
            slideTitle = item.text;
          } else {
            paragraphsList.push(item.text);
          }
        }
      });
    }

    // Extract tables
    const tableElements = xmlDoc.getElementsByTagName('a:tbl');
    for (let t = 0; t < tableElements.length; t++) {
      const tblData = extractTableFromNode(tableElements[t]);
      if (tblData.length > 0) {
        tablesList.push(tblData);
      }
    }

    if (!slideTitle) {
      slideTitle = `الشريحة ${slideIndex}`;
    }

    // Determine layout
    let layout: PPTXSlide['layout'] = 'content';
    if (slideIndex === 1 && (slideSubTitle || paragraphsList.length <= 2)) {
      layout = 'hero';
    } else if (tablesList.length > 0) {
      layout = 'table';
    } else if (slideImages.length > 0) {
      layout = 'split';
    }

    slides.push({
      id: `uploaded_slide_${slideIndex}_${Date.now()}`,
      slideNumber: slideIndex,
      title: slideTitle,
      subTitle: slideSubTitle,
      contentParagraphs: paragraphsList,
      bulletPoints: bulletList,
      images: slideImages,
      tables: tablesList.length > 0 ? tablesList : undefined,
      layout,
      accentColor: slideIndex % 2 === 0 ? '#1777c5' : '#f59e0b'
    });
  }

  const presentationName = file.name.replace(/\.pptx$/i, '').replace(/_/g, ' ');

  const presentation: PPTXPresentation = {
    id: `pres_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    title: presentationName || 'عرض تقديمي مخصص (PowerPoint)',
    fileName: file.name,
    slideCount: slides.length,
    slides,
    uploadedAt: new Date().toISOString()
  };

  saveUploadedPresentation(presentation);
  return presentation;
}

/**
 * Save custom uploaded presentation to localStorage
 */
export function saveUploadedPresentation(presentation: PPTXPresentation): void {
  try {
    const existing = getAllSavedPresentations();
    const updated = [presentation, ...existing.filter(p => p.id !== presentation.id)].slice(0, 8);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (err) {
    console.warn('Failed to save presentation to localStorage (probably quota):', err);
  }
}

/**
 * Retrieve saved uploaded presentations
 */
export function getAllSavedPresentations(): PPTXPresentation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

/**
 * Get all available presentations (built-in + uploaded)
 */
export function getAllAvailablePresentations(): PPTXPresentation[] {
  const uploaded = getAllSavedPresentations();
  return [...uploaded, ...BUILT_IN_PRESENTATIONS];
}
