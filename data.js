/* واژه‌های زبان‌یار — هر درس یک دستهٔ موضوعی است */
const DECKS = [
  {
    id: 'everyday',
    title: 'زندگی روزمره',
    subtitle: 'اصطلاح‌های کوتاه در گپ‌وگفتار دوستانه',
    icon: '☕',
    words: [
      {
        en: 'break the ice',
        fa: 'یخِ جمع را شکستن',
        ipa: '/breɪk ði aɪs/',
        ex: 'He told a joke to break the ice.',
        exFa: 'او یک لطیفه گفت تا یخ جمع را بشکند.'
      },
      {
        en: 'catch up',
        fa: 'احوال‌پرسی کردن، رسیدن به کسی',
        ipa: '/kætʃ ʌp/',
        ex: "Let's catch up over coffee next week.",
        exFa: 'بیا هفتهٔ بعد با یک قهوه گپ بزنیم.'
      },
      {
        en: 'hang out',
        fa: 'وقت گذراندن با دوستان',
        ipa: '/hæŋ aʊt/',
        ex: 'We hung out at the park all afternoon.',
        exFa: 'تمام بعدازظهر را با هم در پارک بودیم.'
      },
      {
        en: 'run late',
        fa: 'دیر شدن',
        ipa: '/rʌn leɪt/',
        ex: "Sorry, I'm running late.",
        exFa: 'ببخشید، دارم دیر می‌کنم.'
      },
      {
        en: 'get along',
        fa: 'کنار آمدن، خوب بودن با کسی',
        ipa: '/ɡet əˈlɒŋ/',
        ex: 'I get along well with my neighbours.',
        exFa: 'من با همسایه‌هایم خوب هستم.'
      },
      {
        en: 'keep in touch',
        fa: 'در تماس بودن',
        ipa: '/kiːp ɪn tʌtʃ/',
        ex: 'We keep in touch on weekends.',
        exFa: 'آخر هفته‌ها با هم در تماس هستیم.'
      },
      {
        en: 'make sense',
        fa: 'منطقی بودن، جا افتادن',
        ipa: '/meɪk sens/',
        ex: 'Now that you explain it, it makes sense.',
        exFa: 'حالا که توضیح دادی، منطقی است.'
      },
      {
        en: 'take turns',
        fa: 'به نوبت انجام دادن',
        ipa: '/teɪk tɜːnz/',
        ex: 'Take turns reading the sentences.',
        exFa: 'به نوبت جمله‌ها را بخوانید.'
      },
      {
        en: 'figure out',
        fa: 'فهمیدن، سر در آوردن',
        ipa: '/ˈfɪɡə aʊt/',
        ex: "I can't figure out this puzzle.",
        exFa: 'نمی‌توانم این معما را حل کنم.'
      },
      {
        en: 'show up',
        fa: 'سر و کله پیدا کردن، آمدن',
        ipa: '/ʃəʊ ʌp/',
        ex: 'He showed up late again.',
        exFa: 'او دوباره دیر سر و کله‌اش پیدا شد.'
      }
    ]
  },
  {
    id: 'travel',
    title: 'سفر',
    subtitle: 'فرودگاه، هتل و گشتن در شهر',
    icon: '✈️',
    words: [
      {
        en: 'one-way ticket',
        fa: 'بلیط یک‌طرفه',
        ipa: '/wʌn weɪ ˈtɪkɪt/',
        ex: 'I booked a one-way ticket to Rome.',
        exFa: 'یک بلیط یک‌طرفه به رم خریدم.'
      },
      {
        en: 'round trip',
        fa: 'رفت و برگشت',
        ipa: '/raʊnd trɪp/',
        ex: 'A round trip is cheaper than two singles.',
        exFa: 'بلیط رفت و برگشت از دو بلیط یک‌طرفه ارزان‌تر است.'
      },
      {
        en: 'boarding pass',
        fa: 'کارت پرواز',
        ipa: '/ˈbɔːdɪŋ pɑːs/',
        ex: 'Please show your boarding pass at the gate.',
        exFa: 'لطفاً کارت پروازتان را در گیت نشان دهید.'
      },
      {
        en: 'check in',
        fa: 'پذیرش شدن، ثبت‌نام ورود',
        ipa: '/tʃek ɪn/',
        ex: 'We check in at the hotel at noon.',
        exFa: 'ساعت ظهر در هتل پذیرش می‌شویم.'
      },
      {
        en: 'layover',
        fa: 'توقف بین‌راهی',
        ipa: '/ˈleɪəʊvə/',
        ex: 'I have a two-hour layover in Istanbul.',
        exFa: 'من در استانبول دو ساعت توقف دارم.'
      },
      {
        en: 'luggage',
        fa: 'بار و چمدان',
        ipa: '/ˈlʌɡɪdʒ/',
        ex: 'My luggage is still missing.',
        exFa: 'چمدانم هنوز پیدا نشده است.'
      },
      {
        en: 'book a room',
        fa: 'اتاق رزرو کردن',
        ipa: '/bʊk ə ruːm/',
        ex: 'I booked a room with a sea view.',
        exFa: 'اتاقی با منظرهٔ دریا رزرو کردم.'
      },
      {
        en: 'passport',
        fa: 'گذرنامه',
        ipa: '/ˈpɑːspɔːt/',
        ex: 'Keep your passport in a safe place.',
        exFa: 'گذرنامه‌ات را جای امنی نگه دار.'
      },
      {
        en: 'sightseeing',
        fa: 'گشت و گذار، دیدن دیدنی‌ها',
        ipa: '/ˈsaɪtsiːɪŋ/',
        ex: 'We went sightseeing all day.',
        exFa: 'تمام روز به گشت و گذار رفتیم.'
      },
      {
        en: 'off the beaten track',
        fa: 'دور از مسیرهای همیشگی',
        ipa: '/ɒf ðə ˈbiːtn træk/',
        ex: 'This village is off the beaten track.',
        exFa: 'این روستا دور از مسیر گردشگری است.'
      }
    ]
  },
  {
    id: 'food',
    title: 'غذا و رستوران',
    subtitle: 'سفارش دادن و حرف زدن با گارسون',
    icon: '🍽️',
    words: [
      {
        en: 'order',
        fa: 'سفارش دادن',
        ipa: '/ˈɔːdə/',
        ex: "We'd like to order now.",
        exFa: 'می‌خواهیم حالا سفارش بدهیم.'
      },
      {
        en: 'the bill',
        fa: 'صورت‌حساب',
        ipa: '/ðə bɪl/',
        ex: 'Could we have the bill, please?',
        exFa: 'می‌شود لطفاً صورت‌حساب را بیاورید؟'
      },
      {
        en: 'appetizer',
        fa: 'پیش‌غذا',
        ipa: '/ˈæpɪtaɪzə/',
        ex: 'The soup is served as an appetizer.',
        exFa: 'سوپ به‌عنوان پیش‌غذا سرو می‌شود.'
      },
      {
        en: 'main course',
        fa: 'غذای اصلی',
        ipa: '/meɪn kɔːs/',
        ex: 'What is the main course tonight?',
        exFa: 'غذای اصلی امشب چیست؟'
      },
      {
        en: 'well done',
        fa: 'کاملاً پخته (برای استیک)',
        ipa: '/wel dʌn/',
        ex: 'I would like my steak well done.',
        exFa: 'استیکم را کاملاً پخته می‌خواهم.'
      },
      {
        en: 'side dish',
        fa: 'غذای کنار',
        ipa: '/saɪd dɪʃ/',
        ex: 'Would you like a side dish with that?',
        exFa: 'با آن غذای کنار هم می‌خواهید؟'
      },
      {
        en: 'eat out',
        fa: 'بیرون غذا خوردن',
        ipa: '/iːt aʊt/',
        ex: 'We eat out on Fridays.',
        exFa: 'جمعه‌ها بیرون غذا می‌خوریم.'
      },
      {
        en: 'allergic to',
        fa: 'حساسیت داشتن به',
        ipa: '/əˈlɜːdʒɪk tə/',
        ex: 'I am allergic to nuts.',
        exFa: 'من به آجیل حساسیت دارم.'
      },
      {
        en: 'refill',
        fa: 'پر کردن دوبارهٔ لیوان',
        ipa: '/ˌriːˈfɪl/',
        ex: 'Can I get a refill, please?',
        exFa: 'می‌شود لطفاً لیوانم را دوباره پر کنید؟'
      },
      {
        en: 'tip',
        fa: 'انعام',
        ipa: '/tɪp/',
        ex: 'We left a tip on the table.',
        exFa: 'ما انعام را روی میز گذاشتیم.'
      }
    ]
  },
  {
    id: 'work',
    title: 'کار و مکالمهٔ رسمی',
    subtitle: 'جلسه، ایمیل و پیگیری کارها',
    icon: '💼',
    words: [
      {
        en: 'deadline',
        fa: 'مهلت، آخرین فرصت',
        ipa: '/ˈdedlaɪn/',
        ex: 'The deadline is next Monday.',
        exFa: 'مهلت تا دوشنبهٔ آینده است.'
      },
      {
        en: 'meeting',
        fa: 'جلسه',
        ipa: '/ˈmiːtɪŋ/',
        ex: 'The meeting starts at ten.',
        exFa: 'جلسه ساعت ده شروع می‌شود.'
      },
      {
        en: 'follow up',
        fa: 'پیگیری کردن',
        ipa: '/ˈfɒləʊ ʌp/',
        ex: "I'll follow up with the client tomorrow.",
        exFa: 'فردا با مشتری پیگیری می‌کنم.'
      },
      {
        en: 'come up with',
        fa: 'به ذهن رسیدن، ارائه دادن',
        ipa: '/kʌm ʌp wɪð/',
        ex: 'She came up with a smart idea.',
        exFa: 'او یک ایدهٔ هوشمندانه ارائه داد.'
      },
      {
        en: 'take on',
        fa: 'پذیرفتن مسئولیت کاری',
        ipa: '/teɪk ɒn/',
        ex: 'He took on a new project.',
        exFa: 'او یک پروژهٔ تازه را پذیرفت.'
      },
      {
        en: 'work out',
        fa: 'حل شدن، درست از آب درآمدن',
        ipa: '/wɜːk aʊt/',
        ex: "In the end, everything worked out.",
        exFa: 'در akhir همهچیز حل شد.'
      },
      {
        en: 'get back to someone',
        fa: 'بعداً پاسخ کسی را دادن',
        ipa: '/ɡet bæk tə ˈsʌmwʌn/',
        ex: "I'll get back to you by email.",
        exFa: 'با ایمیل به شما پاسخ می‌دهم.'
      },
      {
        en: 'brief',
        fa: 'توضیح مختصر دادن، خلاصه گفتن',
        ipa: '/briːf/',
        ex: 'Can you brief me on the plan?',
        exFa: 'می‌شود طرح را برایم خلاصه کنی؟'
      },
      {
        en: 'in charge of',
        fa: 'مسئولِ چیزی بودن',
        ipa: '/ɪn tʃɑːdʒ ɒv/',
        ex: 'She is in charge of the team.',
        exFa: 'او مسئول تیم است.'
      },
      {
        en: 'push back',
        fa: 'عقب انداختن زمان کاری',
        ipa: '/pʊʃ bæk/',
        ex: 'Can we push back the call to three?',
        exFa: 'می‌شود تماس را به ساعت سه عقب بیندازیم؟'
      }
    ]
  }
];
