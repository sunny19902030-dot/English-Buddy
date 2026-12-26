import type {
  HindiAssistLevel,
  TeachingDecision,
  VocabItem,
} from '../types/buddy';

export interface EvaluateInput {
  childUtterance: string;
  targetWord?: string;
  targetSentence?: string;
  vocabMatch?: VocabItem;
  hindiAssist: HindiAssistLevel;
  consecutiveStruggles: number;
  consecutiveSuccesses: number;
  confidence?: number;
  isSilent?: boolean;
}

const HINDI_PHRASE_BRIDGE: Array<{
  patterns: string[];
  english: string;
  hindiAck: string;
}> = [
  {patterns: ['mujhe paani chahiye', 'paani chahiye', 'pani chahiye', 'paani do', 'pani do', 'मुझे पानी चाहिए', 'पानी चाहिए'], english: 'I want water.', hindiAck: 'You want water!'},
  {patterns: ['mujhe doodh chahiye', 'doodh chahiye', 'dudh chahiye', 'दूध चाहिए'], english: 'Please give me milk.', hindiAck: 'You want milk!'},
  {patterns: ['mujhe khelna hai', 'khelna hai', 'chalo khelte', 'खेलना है'], english: 'I want to play.', hindiAck: 'You want to play!'},
  {patterns: ['main khush hoon', 'khush hoon', 'khush hu', 'खुश हूँ'], english: 'I am happy.', hindiAck: 'You feel happy!'},
  {patterns: ['mujhe bhookh lagi', 'bhookh lagi', 'bhuk lagi', 'भूख लगी'], english: 'I am hungry.', hindiAck: 'You are hungry!'},
  {patterns: ['mujhe neend aa rahi', 'neend aa rahi', 'so jaana', 'नींद आ रही'], english: 'I am sleepy.', hindiAck: 'You are sleepy!'},
  {patterns: ['main mummy se pyaar', 'mummy acchi hai', 'maa pyaar'], english: 'I love my mummy.', hindiAck: 'You love your mummy!'},
  {patterns: ['mujhe seb pasand', 'seb chahiye', 'seb pasand', 'सेब'], english: 'I like apples.', hindiAck: 'You like apples!'},
  {patterns: ['yeh mera khilona', 'mera khilona', 'khilona'], english: 'This is my toy.', hindiAck: 'That is your toy!'},
  {patterns: ['shukriya', 'dhanyavaad', 'धन्यवाद', 'शुक्रिया'], english: 'Thank you.', hindiAck: 'So polite!'},
  {patterns: ['namaste', 'नमस्ते'], english: 'Hello!', hindiAck: 'Namaste friend!'},
];

export function normalizeSpeech(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array(b.length + 1).fill(0);
  const curr = new Array(b.length + 1).fill(0);
  for (let j = 0; j <= b.length; j += 1) prev[j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j += 1) prev[j] = curr[j];
  }
  return prev[b.length];
}

export function isChildPronunciationMatch(
  spokenRaw: string,
  targetRaw: string,
  phoneticVariants: string[] = []
): boolean {
  const spoken = normalizeSpeech(spokenRaw);
  const target = normalizeSpeech(targetRaw);
  if (!spoken || !target) return false;

  if (spoken === target || spoken.includes(target)) return true;

  for (const variant of phoneticVariants) {
    const v = normalizeSpeech(variant);
    if (v && (spoken === v || spoken.includes(v))) return true;
  }

  const spokenWords = spoken.split(' ');
  const targetWords = target.split(' ');
  if (targetWords.length === 1) {
    const allowedEdits = target.length <= 4 ? 1 : 2;
    return spokenWords.some((w) => editDistance(w, target) <= allowedEdits);
  }

  // For multi-word targets, check if at least 65% of content words match gently
  let matched = 0;
  for (const tw of targetWords) {
    const maxDist = tw.length <= 3 ? 0 : 1;
    if (spokenWords.some((sw) => sw === tw || editDistance(sw, tw) <= maxDist)) {
      matched += 1;
    }
  }
  return matched / targetWords.length >= 0.65;
}

export function detectHindiBridge(
  spokenRaw: string,
  vocabMatch?: VocabItem
): {english: string; hindiAck: string} | null {
  const spoken = normalizeSpeech(spokenRaw);
  if (!spoken) return null;

  for (const entry of HINDI_PHRASE_BRIDGE) {
    if (entry.patterns.some((p) => spoken.includes(normalizeSpeech(p)))) {
      return {english: entry.english, hindiAck: entry.hindiAck};
    }
  }

  if (vocabMatch) {
    const hitAlias = vocabMatch.hindiAliases.some((alias) => {
      const a = normalizeSpeech(alias);
      return a && (spoken === a || spoken.includes(a));
    });
    if (hitAlias) {
      return {
        english: vocabMatch.expansionSentence,
        hindiAck: `Yes! In English we say ${vocabMatch.word}!`,
      };
    }
  }

  return null;
}

export function evaluateChildResponse(input: EvaluateInput): TeachingDecision {
  const {
    childUtterance,
    targetWord,
    targetSentence,
    vocabMatch,
    hindiAssist,
    consecutiveStruggles,
    consecutiveSuccesses,
    confidence = 1,
    isSilent = false,
  } = input;

  const clean = normalizeSpeech(childUtterance);

  // 1. Silence after 5–8 seconds -> gentle repeat + visual hint
  if (isSilent || !clean) {
    const hintTarget = targetSentence ?? targetWord ?? 'apple';
    return {
      outcome: 'SILENT_HINT',
      buddyText: `It is okay! Take your time. Let us try together: ${hintTarget}`,
      hindiHint:
        hindiAssist === 'off'
          ? ''
          : `कोई बात नहीं! धीरे से बोलो: "${hintTarget}"`,
      expression: 'encouraging',
      praise: false,
      awardStar: false,
      shouldExpand: false,
      suggestLowerLevel: consecutiveStruggles + 1 >= 3,
      suggestHigherLevel: false,
      stage: 'Listen',
    };
  }

  // 2. Uncertain speech recognition -> never mark wrong!
  if (confidence > 0 && confidence < 0.35) {
    return {
      outcome: 'UNCERTAIN_RETRY',
      buddyText: 'Hmm, I did not hear you clearly. Can you say that one more time?',
      hindiHint:
        hindiAssist === 'off' ? '' : 'मुझे साफ़ सुनाई नहीं दिया। एक बार फिर बोलिए!',
      expression: 'listening',
      praise: false,
      awardStar: false,
      shouldExpand: false,
      suggestLowerLevel: false,
      suggestHigherLevel: false,
      stage: 'Repeat',
    };
  }

  // 3. Repeated struggles -> gently step down difficulty
  if (consecutiveStruggles >= 3 && targetWord) {
    const directMatch = isChildPronunciationMatch(
      clean,
      targetWord,
      vocabMatch?.phoneticVariants ?? []
    );
    if (!directMatch) {
      return {
        outcome: 'STRUGGLE_EASIER',
        buddyText: `Let us make it super easy! Tap or say just "${targetWord}". You can do it!`,
        hindiHint:
          hindiAssist === 'off'
            ? ''
            : `आओ आसान शब्द बोलते हैं: "${targetWord}"।`,
        expression: 'encouraging',
        praise: false,
        awardStar: false,
        shouldExpand: false,
        suggestLowerLevel: true,
        suggestHigherLevel: false,
        stage: 'Listen',
      };
    }
  }

  // 4. Hindi input -> acknowledge meaning warmly + model English sentence
  const hindiBridge = detectHindiBridge(childUtterance, vocabMatch);
  if (hindiBridge) {
    return {
      outcome: 'HINDI_BRIDGE',
      buddyText: `${hindiBridge.hindiAck} Let's say, ${hindiBridge.english}`,
      hindiHint:
        hindiAssist === 'off' ? '' : `अंग्रेज़ी में कहते हैं: "${hindiBridge.english}"`,
      expression: 'encouraging',
      praise: true,
      awardStar: true,
      shouldExpand: true,
      expandedSentence: hindiBridge.english,
      suggestLowerLevel: false,
      suggestHigherLevel: false,
      stage: 'Repeat',
    };
  }

  // 5. Full sentence match
  if (targetSentence && isChildPronunciationMatch(clean, targetSentence)) {
    return {
      outcome: 'CORRECT',
      buddyText: `Wonderful! "${targetSentence}" You spoke like a superstar!`,
      hindiHint: hindiAssist === 'full' ? 'बहुत बढ़िया! आपने पूरा वाक्य बोला!' : '',
      expression: 'happy',
      praise: true,
      awardStar: true,
      shouldExpand: false,
      suggestLowerLevel: false,
      suggestHigherLevel: consecutiveSuccesses + 1 >= 4,
      stage: 'Converse',
    };
  }

  // 6. Single-word match -> celebrate + expand into a natural sentence
  const words = clean.split(' ');
  if (
    targetWord &&
    isChildPronunciationMatch(clean, targetWord, vocabMatch?.phoneticVariants ?? [])
  ) {
    const expanded =
      targetSentence ??
      vocabMatch?.expansionSentence ??
      `Yes! It is ${targetWord}.`;

    if (words.length <= 2) {
      return {
        outcome: 'ONE_WORD_EXPANSION',
        buddyText: `Yes! ${targetWord}! Now let's say: ${expanded}`,
        hindiHint:
          hindiAssist === 'full'
            ? `शाबाश! पूरा वाक्य बोलो: "${expanded}"`
            : hindiAssist === 'reduced'
              ? `Try: "${expanded}"`
              : '',
        expression: 'happy',
        praise: true,
        awardStar: true,
        shouldExpand: true,
        expandedSentence: expanded,
        suggestLowerLevel: false,
        suggestHigherLevel: consecutiveSuccesses + 1 >= 4,
        stage: 'Respond',
      };
    }

    return {
      outcome: 'CORRECT',
      buddyText: `Amazing! ${expanded}`,
      hindiHint: hindiAssist === 'full' ? 'वाह! बहुत अच्छा!' : '',
      expression: 'happy',
      praise: true,
      awardStar: true,
      shouldExpand: false,
      suggestLowerLevel: false,
      suggestHigherLevel: consecutiveSuccesses + 1 >= 4,
      stage: 'Converse',
    };
  }

  // 7. Gentle open-ended conversational attempt
  if (words.length >= 1 && !targetWord && !targetSentence) {
    const polished =
      words.length === 1
        ? `Oh, ${clean}! Tell me more about ${clean}.`
        : `Thank you for telling me! That was great English!`;
    return {
      outcome: words.length === 1 ? 'ONE_WORD_EXPANSION' : 'CORRECT',
      buddyText: polished,
      hindiHint: hindiAssist === 'full' ? 'शाबाश! ऐसे ही बात करते रहो!' : '',
      expression: 'happy',
      praise: true,
      awardStar: true,
      shouldExpand: words.length === 1,
      suggestLowerLevel: false,
      suggestHigherLevel: false,
      stage: 'Converse',
    };
  }

  // 8. Polite retry (never negative!)
  const retryWord = targetSentence ?? targetWord ?? 'apple';
  return {
    outcome: 'UNCERTAIN_RETRY',
    buddyText: `Nice try! Let's say it slowly together: ${retryWord}.`,
    hindiHint:
      hindiAssist === 'off' ? '' : `अच्छी कोशिश! मेरे साथ बोलो: "${retryWord}"`,
    expression: 'encouraging',
    praise: false,
    awardStar: false,
    shouldExpand: false,
    suggestLowerLevel: consecutiveStruggles + 1 >= 3,
    suggestHigherLevel: false,
    stage: 'Repeat',
  };
}
