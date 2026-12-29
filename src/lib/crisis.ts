// Crisis checks. Plain code that runs before anything else on a check-in: no AI and no network.

import type { OptionId } from '../config/checkInOptions';
import { CRISIS_PHRASES, HARMLESS_PHRASES } from '../config/crisisPhrases';

const LOWEST_MOOD = 1;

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
    .replace(/\bcan ?not\b/g, 'cant')
    .replace(/\b(do|did|does) not\b/g, '$1nt')
    .replace(/\b(is|are|was|were)nt\b/g, '$1 not') // the other way round, so "isn't safe" contains "not safe"
    .replace(/\bwanna\b/g, 'want to')
    .replace(/\bmy self\b(?! harm)/g, 'myself') // but "my self-harm" keeps "self harm"
    .replace(/\bany more\b/g, 'anymore')
    .trim();
}

// The spaces make every match a whole word.
const asWords = (text: string) => ` ${normalize(text)} `;
const PHRASES = CRISIS_PHRASES.map(asWords);
const HARMLESS = HARMLESS_PHRASES.map(asWords);

// "Ran 5 kms" is a distance. A number alone doesn't show that: "got 45%, kms" isn't one.
const DISTANCE =
  / (ran|run|running|jog|jogged|jogging|walk|walked|walking|hike|hiked|hiking|bike|biked|biking|cycled|cycling|swam|drove|driving) (\w+ )?\d+ kms /g;

/** True when the text contains a crisis phrase as whole words. */
export function hasCrisisPhrase(note: string): boolean {
  // Long runs of a letter are tried as one letter and as two: "dieeee" is "die", "killlll" is "kill".
  return ['$1', '$1$1'].some((run) => {
    let text = asWords(note.replace(/([a-z])\1{2,}/gi, run)).replace(DISTANCE, ' ');
    for (const phrase of HARMLESS) text = text.replaceAll(phrase, ' ');
    return PHRASES.some((phrase) => text.includes(phrase));
  });
}

export function needsCrisisScreen({ mood, options, note }: { mood: number | null; options: OptionId[]; note: string }): boolean {
  return mood === LOWEST_MOOD || options.includes('unsafe') || hasCrisisPhrase(note);
}
