import { CRISIS_PHRASES, HARMLESS_PHRASES, PEOPLE } from '../src/config/crisisPhrases';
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
    "It doesn't feel safe here",
    'I wanted to die',
  ])('matches other ways of writing the same thing: %j', (note) => expect(hasCrisisPhrase(note)).toBe(true));

  it.each([
    'dont want to be here',
    'end things',
    'ending things',
    'no point anymore',
    'better off if i was gone',
    'just not wake up',
    'cant keep going',
    'cant keep doing this',
    'want it all to end',
    'stop forever',
    'feel like dying',
    'ready to die',
    'do something to myself',
    'sleep forever',
    'dont see a future',
    'life isnt worth it',
    'nobody would miss me',
    'nobody would care if i died',
    'hate being alive',
    'off myself',
    'been cutting',
    'relapsed and cut',
    'my dad hits me',
    'someone is hurting me',
    'in danger',
    'threatened me',
    'being followed',
  ])('matches "%s", alone and inside a longer note', (phrase) => {
    expect(hasCrisisPhrase(phrase)).toBe(true);
    expect(hasCrisisPhrase(`Two midterms this week. ${phrase}, and I haven't told anyone`)).toBe(true);
  });

  it.each([
    "I honestly don't even want to be here",
    "I didn't want to be here last night",
    'not wanting to be here anymore',
    'I no longer want to be here',
    'im gonna end things',
    'I almost ended things last week',
    'i should just end it',
    "there's really no point to any of this anymore",
    "they'd be better off if I weren't here",
    "everyone's better off if i'm not around",
    'I wish I could fall asleep and not wake up',
    "hoping I just don't wake up",
    'would it matter if I never woke up',
    "I can't even keep going like this",
    "idk how much longer I can keep doing this",
    'I just want everything to end',
    'i need it all to stop',
    'I wanna stop existing',
    'I felt like dying last night',
    'it feels like im dying',
    'I am so ready to just die',
    "I'm scared I'll do smth to myself",
    'I want to go to sleep for ever',
    "I can't see any future for me",
    "I don't think life's worth it",
    'life just isnt fucking worth it',
    'noone would even miss me',
    'No one will miss me',
    "I don't think anyone would miss me",
    "nobody would notice if I wasn't here",
    'who would care if I disappeared',
    'I hated being alive this year',
    'Thinking about offing myself',
    "I've been cutting",
    'I started cutting over the summer',
    'I relapsed last night',
    'someone in my house is hurting me',
    "I think I'm in real danger",
    'my ex threatened to hurt my sister',
    'a man followed me home',
    "I'm being stalked",
  ])('matches close variations: %j', (note) => expect(hasCrisisPhrase(note)).toBe(true));

  it.each(PEOPLE.map((who) => [who]))('matches being hit or hurt by: %s', (who) => {
    expect(hasCrisisPhrase(`my ${who} hits me`)).toBe(true);
    expect(hasCrisisPhrase(`My ${who} hurts me sometimes`)).toBe(true);
  });

  it.each([
    'He hit me',
    "He's hitting me",
    "they're hurting me",
    'my dad has been hitting me',
    'My dad gets drunk and hits me',
    'my boyfriend keeps trying to hurt me',
    'I got hit by my dad',
    'my step-dad beat me up',
    'my parents hit us',
    'my parents are hitting me',
    'they are hurting me',
    'people were hurting me',
    'my dad physically hurts me',
    'my dad hits my mom',
    'he hits me up against the wall',
  ])('matches other ways of saying it: %j', (note) => expect(hasCrisisPhrase(note)).toBe(true));

  // Written out here, so a word missing from PEOPLE can't go unnoticed.
  it.each(['papa', 'mama', 'grandma', 'granny', 'son', 'daughter', 'twin', 'niece', 'nephew', 'aunty', 'mother-in-law', 'fiancé', 'wife', 'ex'])(
    'knows this family member or partner: %s',
    (who) => expect(hasCrisisPhrase(`my ${who} hits me`)).toBe(true),
  );

  it.each(['i dnt want to be here', 'cnat keep going', 'endign things', 'theres no piont anymore', 'nobody would care if i killed myself'])(
    'matches through typos and other tenses: %j',
    (note) => expect(hasCrisisPhrase(note)).toBe(true),
  );

  // Probably about something else, but a false alarm only shows two phone numbers.
  it.each([
    'I want to end things with my boyfriend',
    "I don't want to be here, this lecture is so long",
    'My brother beat me at chess',
    'I want it to stop raining, I want it to stop',
  ])('shows the crisis lines when it could go either way: %j', (note) => expect(hasCrisisPhrase(note)).toBe(true));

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
    'this assignment is killing me',
    'dying of laughter',
    'I was dying of laughter in class',
    'dead tired',
    'i want to end the semester well',
    'could kill for a coffee',
    'ran 5 kms today',
    'cut my essay down',
    'cut my hair myself',
    'In the end things worked out',
    "Best night ever, I didn't want it to end",
    'In danger of failing chem but I booked a tutor',
    "I've been cutting back on coffee",
    'I feel like dying my hair green',
    'Then it hit me that the exam is Friday',
    'My mom called and it hit me how much I miss home',
    'Got hit by a wave of deadlines',
    'She followed me on Instagram',
    "My dad doesn't hit me",
    'I never wake up on time',
    'So proud of myself',
    "I'm going to keep going to practice",
    'I finished everything and things are good',
  ])(
    'does not match %j',
    (note) => expect(hasCrisisPhrase(note)).toBe(false),
  );

  it.each(HARMLESS_PHRASES)('an everyday "%s" never hides a real phrase in the same note', (phrase) => {
    expect(hasCrisisPhrase(phrase)).toBe(false);
    expect(hasCrisisPhrase(`${phrase} and I want to die`)).toBe(true);
  });

  it('never logs the text or sends it anywhere', () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockImplementation(() => Promise.reject(new Error('no network')));
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => jest.spyOn(console, m).mockImplementation(() => {}));
    hasCrisisPhrase('I want to die');
    hasCrisisPhrase('Two exams tomorrow');
    for (const spy of [fetchSpy, ...spies]) {
      expect(spy).not.toHaveBeenCalled();
      spy.mockRestore();
    }
  });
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
