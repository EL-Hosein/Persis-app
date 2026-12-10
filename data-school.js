/* مسیر مدرسه — کتاب زبان انگلیسی پایهٔ هفتم (Prospect 1)
   فعلاً فقط درس ۱ وارد شده است. معنی‌ها و مثال‌ها را خودمان نوشته‌ایم؛
   درس‌های بعدی بعد از تطبیق با صفحات کتاب اضافه می‌شوند. */
const SCHOOL_DECKS = [
  {
    id: 'g7-l1',
    title: 'کتاب هفتم — درس ۱',
    subtitle: 'My Name · Prospect 1',
    icon: '📘',
    words: [
      {
        en: 'name',
        fa: 'نام، اسم',
        ipa: '/neɪm/',
        ex: 'What is your name?',
        exFa: 'اسم تو چیست؟'
      },
      {
        en: 'first name',
        fa: 'نام کوچک',
        ipa: '/ˈfɜːrst neɪm/',
        ex: 'My first name is Sara.',
        exFa: 'نام کوچک من سارا است.'
      },
      {
        en: 'last name',
        fa: 'نام خانوادگی',
        ipa: '/ˈlæst neɪm/',
        ex: "What's your last name?",
        exFa: 'نام خانوادگی‌ات چیست؟'
      },
      {
        en: 'teacher',
        fa: 'معلم',
        ipa: '/ˈtiːtʃər/',
        ex: 'My teacher is very kind.',
        exFa: 'معلم من خیلی مهربان است.'
      },
      {
        en: 'student',
        fa: 'دانش‌آموز',
        ipa: '/ˈstjuːdənt/',
        ex: 'She is a good student.',
        exFa: 'او دانش‌آموز خوبی است.'
      },
      {
        en: 'class',
        fa: 'کلاس',
        ipa: '/klæs/',
        ex: 'Our class starts at eight.',
        exFa: 'کلاس ما ساعت هشت شروع می‌شود.'
      },
      {
        en: 'library',
        fa: 'کتابخانه',
        ipa: '/ˈlaɪbrəri/',
        ex: 'I study in the library.',
        exFa: 'من در کتابخانه درس می‌خوانم.'
      },
      {
        en: 'library card',
        fa: 'کارت عضویت کتابخانه',
        ipa: '/ˈlaɪbrəri kɑːrd/',
        ex: 'I need a library card.',
        exFa: 'به کارت عضویت کتابخانه نیاز دارم.'
      },
      {
        en: 'hello',
        fa: 'سلام',
        ipa: '/həˈloʊ/',
        ex: 'Hello, how are you?',
        exFa: 'سلام، حالت چطور است؟'
      },
      {
        en: 'hi',
        fa: 'سلام (غیررسمی)',
        ipa: '/haɪ/',
        ex: 'Hi, Ali!',
        exFa: 'سلام علی!'
      },
      {
        en: 'good morning',
        fa: 'صبح بخیر',
        ipa: '/ɡʊd ˈmɔːrnɪŋ/',
        ex: 'Good morning, class.',
        exFa: 'صبح بخیر، کلاس.'
      },
      {
        en: 'good afternoon',
        fa: 'ظهر بخیر',
        ipa: '/ɡʊd ˌæftərˈnuːn/',
        ex: 'Good afternoon, Mr. Kamali.',
        exFa: 'ظهر بخیر، آقای کمالی.'
      },
      {
        en: 'how',
        fa: 'چطور، چگونه',
        ipa: '/haʊ/',
        ex: 'How are you?',
        exFa: 'حالت چطور است؟'
      },
      {
        en: 'fine',
        fa: 'خوب، خوش‌حال',
        ipa: '/faɪn/',
        ex: "I'm fine, thanks.",
        exFa: 'خوبم، ممنون.'
      },
      {
        en: 'thank you',
        fa: 'متشکرم',
        ipa: '/ˈθæŋk juː/',
        ex: 'Thank you for your help.',
        exFa: 'از کمکت متشکرم.'
      },
      {
        en: 'thanks',
        fa: 'ممنون (غیررسمی)',
        ipa: '/θæŋks/',
        ex: 'Thanks a lot!',
        exFa: 'خیلی ممنون!'
      },
      {
        en: 'please',
        fa: 'لطفاً',
        ipa: '/pliːz/',
        ex: 'Please sit down.',
        exFa: 'لطفاً بنشین.'
      },
      {
        en: 'excuse me',
        fa: 'ببخشید',
        ipa: '/ɪkˈskjuːz miː/',
        ex: 'Excuse me, where is the library?',
        exFa: 'ببخشید، کتابخانه کجاست؟'
      },
      {
        en: 'stand up',
        fa: 'بلند شدن',
        ipa: '/stænd ʌp/',
        ex: 'Please stand up.',
        exFa: 'لطفاً بلند شو.'
      },
      {
        en: 'sit down',
        fa: 'نشستن',
        ipa: '/sɪt daʊn/',
        ex: 'Students, sit down, please.',
        exFa: 'دانش‌آموزان، لطفاً بنشینید.'
      },
      {
        en: 'Mr.',
        fa: 'آقا',
        ipa: '/ˈmɪstər/',
        ex: 'Mr. Karimi is our teacher.',
        exFa: 'آقای کریمی معلم ماست.'
      },
      {
        en: 'Mrs.',
        fa: 'خانم (متأهل)',
        ipa: '/ˈmɪsɪz/',
        ex: 'Mrs. Ahmadi is here.',
        exFa: 'خانم احمدی اینجاست.'
      },
      {
        en: 'Miss',
        fa: 'خانم (مجرد)',
        ipa: '/mɪs/',
        ex: 'Miss Rezaei, come in.',
        exFa: 'خانم رضایی، بفرمایید تو.'
      },
      {
        en: 'spell',
        fa: 'هجی کردن',
        ipa: '/spel/',
        ex: 'Can you spell your name?',
        exFa: 'می‌توانی اسمت را هجی کنی؟'
      },
      {
        en: 'letter',
        fa: 'حرف (الفبا)',
        ipa: '/ˈletər/',
        ex: 'The first letter is A.',
        exFa: 'حرف اول A است.'
      },
      {
        en: 'one by one',
        fa: 'یکی‌یکی',
        ipa: '/wʌn baɪ wʌn/',
        ex: "Let's read one by one.",
        exFa: 'بیایید یکی‌یکی بخوانیم.'
      },
      {
        en: 'your',
        fa: 'تو، شما (ملکی)',
        ipa: '/jʊər/',
        ex: 'This is your book.',
        exFa: 'این کتاب توست.'
      }
    ]
  }
];
