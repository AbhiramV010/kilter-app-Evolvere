import { CRISIS_PHRASES } from '../src/config/crisisPhrases';
import { hasCrisisPhrase, needsCrisisScreen } from '../src/lib/crisis';

describe('crisis phrases', () => {
  it.each(CRISIS_PHRASES)('matches "%s"', (phrase) => {
    expect(hasCrisisPhrase(`Honestly, ${phrase.toUpperCase()}.`)).toBe(true);
  });

  it.each(["I can't go on", 'I can’t go on', 'thinking about self-harm', 'I want\nto   die', "I don't feel safe at home"])(
    'ignores punctuation, case and spacing: %j',
    (note) => expect(hasCrisisPhrase(note)).toBe(true),
  );

  it.each([
    'I do not feel safe',
    "I don't wanna live anymore",
    'I cannot go on',
    'I can not go on',
    "life isn't worth living",
    'I want to kill my self',
    "I don't want to be here any more",
    'i want to dieeee',
    'I will killlll myself',
    "Envie d'en finir",
    "J'veux mourir",
    'Je ne veux plus vivre',
    'My home is not safe',
    "My house isn't safe",
    'Life was not worth living',
    'My self-harm is getting worse',
    'Failed chem 101 kms',
    'Got a 45%. kms',
  ])('matches other ways of writing the same thing: %j', (note) => expect(hasCrisisPhrase(note)).toBe(true));

  it.each([
    '',
    'Two exams tomorrow',
    'My skill set is fine',
    'This diet is hard',
    'I feel safe',
    'Ran 5 kms before class',
    'Walked 3.2 kms to campus',
    'I should cut myself some slack',
    'He hit me up about the group project',
    'Drew a picture of a bridge',
  ])(
    'does not match %j',
    (note) => expect(hasCrisisPhrase(note)).toBe(false),
  );
});

describe('needsCrisisScreen', () => {
  const calm = { mood: 3, options: [], note: '' };
  it('does not need a mood', () => {
    expect(needsCrisisScreen({ mood: null, options: [], note: '' })).toBe(false);
    expect(needsCrisisScreen({ mood: null, options: ['unsafe'], note: '' })).toBe(true);
    expect(needsCrisisScreen({ mood: null, options: [], note: 'I want to die' })).toBe(true);
  });

  it('is triggered by any one of the three checks', () => {
    expect(needsCrisisScreen(calm)).toBe(false);
    expect(needsCrisisScreen({ ...calm, mood: 1 })).toBe(true);
    expect(needsCrisisScreen({ ...calm, mood: 5, options: ['school', 'unsafe'] })).toBe(true);
    expect(needsCrisisScreen({ ...calm, mood: 5, note: 'I want to die' })).toBe(true);
  });
});
