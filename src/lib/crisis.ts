// Crisis checks. Plain code that runs before anything else on a check-in: no AI and no network.
// The text is never logged, and it never leaves this file.

import type { OptionId } from '../config/checkInOptions';
import { CRISIS_PHRASES, HARMLESS_PHRASES, HURTS, PEOPLE } from '../config/crisisPhrases';

const LOWEST_MOOD = 1;

// Quick typing and common misspellings. Only ones that aren't words themselves: "of myself" stays as it
// is, because of "proud of myself".
const SPELLINGS: Record<string, string> = {
  dnt: 'dont', idont: 'i dont', idw: 'i dont want', cnt: 'cant', wnt: 'want', wuld: 'would', rlly: 'really', rly: 'really',
  doin: 'doing', goin: 'going', endin: 'ending', cuttin: 'cutting', cuting: 'cutting', hittin: 'hitting', hiting: 'hitting',
  somthing: 'something', somethin: 'something', smth: 'something', sth: 'something', smthn: 'something', sumn: 'something',
  dieing: 'dying', beeing: 'being', kep: 'keep', redy: 'ready', futur: 'future', wakeup: 'wake up', '4ever': 'forever',
};

/**
 * Makes different ways of typing the same thing look alike:
 * "I can’t  GO on!" and "i cannot go on" both become "i cant go on".
 */
function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // accents
    .toLowerCase()
    .replace(/\b(qu|[cdjlmnst])['’‘`´]/g, '$1 ') // French: "d'en finir" and "j'veux mourir" start with their own word
    .replace(/['’‘`´]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b[a-z0-9]+\b/g, (word) => (Object.hasOwn(SPELLINGS, word) ? SPELLINGS[word] : word))
    .replace(/\b(want|need|going|ready) 2\b/g, '$1 to') // not every 2, or "ran 2 kms" stops being a distance
    .replace(/\bto b\b/g, 'to be')
    .replace(/\bbe hear\b/g, 'be here')
    .replace(/\bcan ?not\b|\bcan no longer\b/g, 'cant')
    .replace(/\b(do|did|does) not\b|\b(did|does)nt\b|\bno longer\b/g, 'dont') // "didn't see a future" is "dont see a future"
    .replace(/\b(is|are|was|were)nt\b/g, '$1 not') // the other way round, so "isn't safe" contains "not safe"
    .replace(/\baint\b/g, 'is not')
    .replace(/\bwould not\b/g, 'wouldnt')
    .replace(/\bwill not\b/g, 'wont')
    .replace(/\bi am\b/g, 'im')
    .replace(/\bwan?na\b/g, 'want to')
    .replace(/\bwant(s|ed|ing)\b/g, 'want')
    .replace(/\bnot want\b/g, 'dont want') // "not wanting to be here"
    .replace(/\bhat(es|ed|ing)\b/g, 'hate')
    .replace(/\bhop(es|ed|ing)\b/g, 'hope')
    .replace(/\bgonna\b/g, 'going to')
    .replace(/\bno ?one\b|\bno body\b/g, 'nobody')
    .replace(/\bany ?one\b|\bany body\b/g, 'anybody')
    .replace(/\bmy self\b(?! harm)/g, 'myself') // but "my self-harm" keeps "self harm"
    .replace(/\bany more\b/g, 'anymore')
    .replace(/\bfor ever\b/g, 'forever')
    .replace(/\b(life|nobody|what)s\b/g, '$1 is')
    .trim();
}

// The spaces make every match a whole word.
const asWords = (text: string) => ` ${normalize(text)} `;
const PHRASES = CRISIS_PHRASES.map(asWords);
const HARMLESS = HARMLESS_PHRASES.map(asWords);

// Two letters swapped inside a word of 4 or more, such as "cnat", "endign" and "piont". Built from the
// words above, so nothing needs listing.
const SWAPPED = new Map<string, string>();
const KNOWN = new Set([...PHRASES, ...HARMLESS, ...PEOPLE, ...HURTS].join(' ').split(' '));
for (const word of KNOWN) {
  for (let i = 1; word.length >= 4 && i < word.length - 1; i++) {
    const typo = word.slice(0, i) + word[i + 1] + word[i] + word.slice(i + 2);
    if (!KNOWN.has(typo)) SWAPPED.set(typo, word);
  }
}
const fixSwaps = (text: string) => text.replace(/[a-z]{4,}/g, (word) => SWAPPED.get(word) ?? word);

// Words people put in the middle of a phrase without changing it: "I don't even want to be here".
const FILLERS =
  /\b(just|really|even|ever|still|also|actually|literally|honestly|truly|simply|seriously|genuinely|basically|totally|completely|probably|maybe|kinda|lowkey|fucking|fuckin|freaking|damn) /g;

// "Ran 5 kms" is a distance. A number alone doesn't show that: "got 45%, kms" isn't one.
const DISTANCE =
  / (ran|run|running|jog|jogged|jogging|walk|walked|walking|hike|hiked|hiking|bike|biked|biking|cycled|cycling|swam|drove|driving) (\w+ )?\d+ kms /g;

// Only when it names the app: "he followed me back to my dorm" is not about social media.
const SOCIAL_MEDIA =
  / (follow|follows|followed|following) me (back )?on (insta|instagram|ig|tiktok|snap|snapchat|twitter|x|strava|spotify|social media) /g;

// "He hit me up about the project", but not "he hit me up against the wall".
const GOT_IN_TOUCH = / hits? me up (?!against )/g;

const oneOf = (words: string[]) => `(?:${words.join('|')})`;
const PERSON = `${oneOf(PEOPLE)}(?:s|re)?`; // also "dads", "hes" and "theyre"
// Between the person and what they do: "has been", "will", or anything that ends in "and" or "to",
// as in "gets drunk and hits me" and "is trying to hurt me". "Never" and "don't" are left out.
const IN_BETWEEN =
  '(?:(?:is|are|was|were|has|have|had|hasnt|havent|been|be|keeps|kept|always|sometimes|often|usually|will|would|might|may|could|can|almost|once|already|started|starts|who|that|\\w+ly) ){0,3}';
const LONGER = '(?:\\w+ ){1,6}(?:and|then|to|or) ';
const HURT_BY_SOMEONE = new RegExp(
  ` ${PERSON} (?:${IN_BETWEEN}|${LONGER})${oneOf(HURTS)} (?:me|us|my (?:mom|mum|mother|brother|sister|siblings)) ` +
    `| some(?:one|body) (?:\\w+ ){0,5}${oneOf(HURTS)} (?:me|us) ` + // "someone in my house is hurting me"
    `| ${oneOf(HURTS)} by (?:my |a |an |the |some |this )?(?:\\w+ )?${PERSON} `,
);

/** True when the text contains a crisis phrase as whole words. */
export function hasCrisisPhrase(note: string): boolean {
  // Long runs of a letter are tried as one letter and as two: "dieeee" is "die", "killlll" is "kill".
  return ['$1', '$1$1'].some((run) => {
    const stretched = note.replace(/([a-z])\1{2,}/gi, run);
    const written = asWords(fixSwaps(normalize(stretched))); // again after the swaps, so "cnat" and "wnat to" get every rule
    return [written, written.replace(FILLERS, '')].some((version) => {
      let text = version.replace(DISTANCE, ' ').replace(SOCIAL_MEDIA, ' ').replace(GOT_IN_TOUCH, ' ');
      for (const phrase of HARMLESS) text = text.replaceAll(phrase, ' ');
      return HURT_BY_SOMEONE.test(text) || PHRASES.some((phrase) => text.includes(phrase));
    });
  });
}

export function needsCrisisScreen({ mood, options, note }: { mood: number | null; options: OptionId[]; note: string }): boolean {
  return mood === LOWEST_MOOD || options.includes('unsafe') || hasCrisisPhrase(note);
}
