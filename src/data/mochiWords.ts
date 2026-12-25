// What the app says in Mochi's voice, in your language (English, French or Arabic). Kind, short, no guilt.
export type Lang = 'en' | 'fr' | 'ar';

const LOCALE: Record<Lang, string> = { en: 'en-GB', fr: 'fr-FR', ar: 'ar' };

/** "Fri 8 Jan" */
export function dayName(date: string, lang: Lang = 'en', long = false) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(LOCALE[lang], long ? { weekday: 'long', day: 'numeric', month: 'long' } : { weekday: 'short', day: 'numeric', month: 'short' });
}

type Words = {
  done: string;
  ask: (n: number) => string;
  review: (n: number) => string;
  next: (title: string, time: string | null) => string;
  today: string;
  someday: string;
  todayFull: string;
  removed: string;
  undone: string;
  undonePart: string;
  nothingToUndo: string;
  changedSince: string;
  private: string;
  medical: string;
  issue: Record<Issue, string>;
};
/** Things the app's own rules said no to. */
export type Issue =
  | 'which'
  | 'day'
  | 'past'
  | 'exam'
  | 'full'
  | 'noRoom'
  | 'wake'
  | 'nothing'
  | 'nothingToPlan'
  | 'stuck'
  | 'planFine'
  | 'timerOn'
  | 'timerOff'
  | 'time';

const WORDS: Record<Lang, Words> = {
  en: {
    done: 'Done 💚',
    ask: (n) => `I'd like to check with you first: this touches ${n} ${n === 1 ? 'thing' : 'things'}. Nothing has changed yet.`,
    review: (n) => `I found ${n} ${n === 1 ? 'thing' : 'things'} 🐾 Check the list first, nothing is saved yet.`,
    next: (title, time) => (time ? `Next: ${title} at ${time}.` : `Next: 2 minutes of ${title}.`),
    today: 'Today',
    someday: 'Someday',
    todayFull: 'Someday (Today already has 5)',
    removed: 'I kept the medication part on your device.',
    undone: 'All back the way it was 💚',
    undonePart: 'Put back 💚 I left what you changed since then.',
    nothingToUndo: 'There is nothing to undo right now 🐾',
    changedSince: 'Some of these changed since I asked. Tell me again and I will use the new version 🐾',
    private: 'Medication stays private on your device, so I did not send that part. For a reminder, tap the bell on Today 🔔',
    medical: 'I can not help with medication doses or timing 💚 Your doctor or pharmacist is the best person to ask.',
    issue: {
      which: "I'm not sure which one you mean. Can you tell me its name?",
      day: 'Which day do you mean? A date like 12 January is perfect.',
      past: 'That day has already passed. Which day would you like?',
      exam: 'Exams stay where they are 🎓 If the date is wrong, you can fix it in the Calendar.',
      full: 'That day already has 3 study blocks, and that is plenty.',
      noRoom: 'There is no free spot left that day. Another day?',
      wake: 'What time did you wake up?',
      nothing: 'I found nothing there to change 🐾',
      nothingToPlan: 'Your day is already fine as it is 💚',
      stuck: 'Some blocks found no free spot, so I left them. Which one matters least?',
      planFine: 'Your plan already works as it is 💚',
      timerOn: 'Your focus timer is already running 🌱',
      timerOff: 'The focus timer is not running right now.',
      time: 'I did not get the time. Something like 14:30?',
    },
  },
  fr: {
    done: 'C’est fait 💚',
    ask: (n) => `Je préfère te demander avant : ça touche ${n} ${n === 1 ? 'chose' : 'choses'}. Rien n’a changé pour l’instant.`,
    review: (n) => `J’ai trouvé ${n} ${n === 1 ? 'chose' : 'choses'} 🐾 Vérifie la liste, rien n’est encore enregistré.`,
    next: (title, time) => (time ? `Ensuite : ${title} à ${time}.` : `Ensuite : 2 minutes de ${title}.`),
    today: 'Aujourd’hui',
    someday: 'Un jour',
    todayFull: 'Un jour (Aujourd’hui en a déjà 5)',
    removed: 'La partie sur les médicaments reste sur ton appareil.',
    undone: 'Tout est comme avant 💚',
    undonePart: 'C’est remis 💚 J’ai laissé ce que tu as changé depuis.',
    nothingToUndo: 'Il n’y a rien à annuler pour l’instant 🐾',
    changedSince: 'Certaines choses ont changé depuis. Redis-le-moi et je prendrai la nouvelle version 🐾',
    private: 'Les médicaments restent privés sur ton appareil, je n’ai donc pas envoyé cette partie. Pour un rappel, touche la cloche sur Today 🔔',
    medical: 'Je ne peux pas aider pour les doses ou les heures de médicaments 💚 Ton médecin ou ton pharmacien est la bonne personne.',
    issue: {
      which: 'Je ne sais pas lequel tu veux dire. Tu me donnes son nom ?',
      day: 'C’est pour quel jour ? Une date comme 12 janvier, c’est parfait.',
      past: 'Ce jour est déjà passé. Tu veux quel jour ?',
      exam: 'Les examens ne bougent pas 🎓 Si la date est fausse, tu peux la corriger dans le Calendrier.',
      full: 'Ce jour a déjà 3 blocs d’étude, et c’est bien assez.',
      noRoom: 'Il n’y a plus de place ce jour-là. Un autre jour ?',
      wake: 'Tu t’es réveillé·e à quelle heure ?',
      nothing: 'Je n’ai rien trouvé à changer là 🐾',
      nothingToPlan: 'Ta journée est déjà bien comme ça 💚',
      stuck: 'Certains blocs n’ont pas trouvé de place, je les ai laissés. Lequel compte le moins ?',
      planFine: 'Ton plan marche déjà comme ça 💚',
      timerOn: 'Ton minuteur tourne déjà 🌱',
      timerOff: 'Le minuteur ne tourne pas en ce moment.',
      time: 'Je n’ai pas compris l’heure. Par exemple 14:30 ?',
    },
  },
  ar: {
    done: 'تم 💚',
    ask: (n) => `أريد أن أسألك أولًا: هذا يغيّر ${n} من الأشياء. لم يتغير شيء بعد.`,
    review: (n) => `وجدت ${n} من الأشياء 🐾 راجع القائمة أولًا، لم يُحفظ شيء بعد.`,
    next: (title, time) => (time ? `التالي: ${title} الساعة ${time}.` : `التالي: دقيقتان من ${title}.`),
    today: 'اليوم',
    someday: 'يومًا ما',
    todayFull: 'يومًا ما (اليوم فيه 5 مهام)',
    removed: 'الجزء الخاص بالدواء بقي على جهازك.',
    undone: 'عاد كل شيء كما كان 💚',
    undonePart: 'أعدته 💚 وتركت ما غيّرته أنت بعد ذلك.',
    nothingToUndo: 'لا يوجد شيء للتراجع عنه الآن 🐾',
    changedSince: 'تغيّرت بعض الأشياء منذ سؤالي. أخبرني مرة أخرى وسأستخدم النسخة الجديدة 🐾',
    private: 'معلومات الدواء تبقى خاصة على جهازك، لذلك لم أرسل هذا الجزء. للتذكير، اضغط على الجرس في Today 🔔',
    medical: 'لا أستطيع المساعدة في جرعات الدواء أو أوقاته 💚 الطبيب أو الصيدلي هو الأفضل لهذا السؤال.',
    issue: {
      which: 'لست متأكدًا أيها تقصد. ما اسمها؟',
      day: 'أي يوم تقصد؟ تاريخ مثل 12 يناير ممتاز.',
      past: 'هذا اليوم مضى. أي يوم تريد؟',
      exam: 'الامتحانات تبقى في مكانها 🎓 إذا كان التاريخ خطأ يمكنك تصحيحه في التقويم.',
      full: 'هذا اليوم فيه 3 جلسات دراسة، وهذا يكفي.',
      noRoom: 'لا يوجد وقت فارغ في ذلك اليوم. يوم آخر؟',
      wake: 'متى استيقظت؟',
      nothing: 'لم أجد شيئًا لتغييره هنا 🐾',
      nothingToPlan: 'يومك جيد كما هو 💚',
      stuck: 'بعض الجلسات لم تجد مكانًا فتركتها. أيها الأقل أهمية؟',
      planFine: 'خطتك جيدة كما هي 💚',
      timerOn: 'مؤقت التركيز يعمل الآن 🌱',
      timerOff: 'مؤقت التركيز لا يعمل الآن.',
      time: 'لم أفهم الوقت. مثل 14:30؟',
    },
  },
};
export const words = (lang: Lang) => WORDS[lang];

/** Never more than 3 sentences, whatever the AI wrote. */
export function threeSentences(text: string) {
  const pieces = text
    .replace(/\*\*/g, '')
    .replace(/([.!?؟…])\s+/g, '$1\n')
    // An emoji can end a sentence too: "You did it 💚 Open your book."
    .replace(/(\p{Extended_Pictographic}\uFE0F?) +(?=[\p{Lu}\u0600-\u06FF])/gu, '$1\n')
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  // "1. Open the book": the number belongs to the words after it, and a lone emoji to the words before.
  const out: string[] = [];
  for (const p of pieces) {
    if (out.length && (/^\d+\.$/.test(out[out.length - 1]) || !/[\p{L}\p{N}]/u.test(p))) out[out.length - 1] += ` ${p}`;
    else out.push(p);
  }
  return out.slice(0, 3).join(' ');
}
