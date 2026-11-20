// Walkthroughs for the chapter "Calling a raise". See js/walkthrough.js for what a step may carry.

const raise = (seat, to = 3) => [seat, 'raise', to];

export default [
  {
    id: 'call-gap',
    chapter: 'coldcall',
    title: 'Calling a raise',
    blurb: 'A raise in front of you changes which hands are worth playing.',
    practice: { route: 'call-drill', label: 'Practise: call, 3-bet or fold' },
    steps: [
      {
        spot: { players: 6, hero: { seat: 'MP', hand: 'AQs' }, reads: { UTG: 'tag' }, action: [raise('UTG')] },
        head: 'UTG raises, you hold ace-queen suited',
        text: 'If you call, you are **cold-calling**: being the first player to call a raise.',
      },
      {
        head: 'A raise raises the bar',
        text: 'You would open ace-queen suited from any seat. But UTG has already shown strength. A player who raises from the first seat holds a strong hand.',
        callout: { kind: 'rule', title: 'The gap', text: 'You need a stronger hand to call a raise than to make one.' },
      },
      {
        head: 'Three zones',
        text: 'Against a raise, every hand falls into one of three zones.',
        rows: [['Your strongest hands', '3-bet'], ['Good, but not strong enough to 3-bet', 'Call'], ['Everything else', 'Fold']],
        callout: { kind: 'why', text: 'Ace-queen suited wins a little over half the time against a UTG range. Enough to call, not enough to 3-bet a range that tight.' },
        play: 'Call 3bb',
        expect: { by: 'call', play: 'call' },
      },
      {
        spot: { players: 6, hero: { seat: 'MP', hand: 'KTs' }, reads: { UTG: 'tag' }, action: [raise('UTG')] },
        head: 'A hand that looks playable',
        text: 'King-ten suited is a hand you open yourself. Against a UTG raise it is in trouble: when you pair your king, UTG often shows KJ, KQ or AK.',
        callout: { kind: 'term', title: 'Dominated', text: 'You share a card with a better hand, and their other card beats yours.' },
        play: 'Fold',
        expect: { by: 'call', play: 'fold' },
        whatIf: [
          {
            label: 'The cutoff raised',
            spot: { players: 6, hero: { seat: 'BTN', hand: 'KTs' }, action: [raise('CO')] },
            text: 'The cutoff opens more than twice as many hands as UTG. King-ten suited is ahead of far more of them, and you are on the button.',
            play: 'Call 3bb',
            expect: { by: 'call', play: 'call' },
          },
        ],
      },
      {
        head: 'Later raiser, wider call',
        text: 'The later the seat the raise comes from, the more hands you can call with.',
        rows: [['Against UTG', 'Call 7.7% of hands'], ['Against MP', '9.7%'], ['Against the cutoff', '11%']],
      },
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'ATs' }, reads: { BTN: 'aggro3b' }, action: [raise('MP')] },
        head: 'Look behind you',
        text: 'Ace-ten suited is a normal call against MP. But the button behind you re-raises a lot. Call, get re-raised, fold: you lose 3bb for nothing.',
        play: 'Fold',
        whatIf: [
          {
            label: 'Quiet players behind',
            spot: { players: 6, hero: { seat: 'CO', hand: 'ATs' }, action: [raise('MP')] },
            text: 'With nobody likely to re-raise, it is a call again.',
            play: 'Call 3bb',
            expect: { by: 'call', play: 'call' },
          },
          {
            label: 'You hold ace-queen suited',
            spot: { players: 6, hero: { seat: 'CO', hand: 'AQs' }, reads: { BTN: 'aggro3b' }, action: [raise('MP')] },
            text: 'A hand strong enough to stand a re-raise can still call. Ace-queen suited and jacks are the kind.',
            play: 'Call 3bb',
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: '97s' }, reads: { CO: 'lag', SB: 'rec', BB: 'rec' }, action: [raise('CO')] },
        head: 'When the table says call',
        text: 'Nine-seven suited is not a default call. Here three things point the other way: the raiser opens wide, two weak players in the blinds will probably come along, and you act last.',
        callout: { kind: 'term', title: 'Implied odds', text: 'What you stand to win on later rounds when your hand hits.' },
        play: 'Call 3bb',
        whatIf: [
          {
            label: 'You know nothing about them',
            spot: { players: 6, hero: { seat: 'BTN', hand: '97s' }, action: [raise('CO')] },
            text: 'With no reason to stray, stay with the default ranges.',
            play: 'Fold',
            expect: { by: 'call', play: 'fold' },
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'JTs' }, reads: { MP: 'passive' }, notes: { MP: 'Raises 6% of hands' }, action: [raise('MP', 4)] },
        head: 'Read the size of the raise',
        text: [
          'A passive player who rarely raises makes it 4bb. That is a very strong range. You are not ahead of it.',
          'But jack-ten suited makes straights, flushes and two pair, and a strong hand pays you when it does.',
        ],
        play: 'Call 4bb',
      },
      {
        head: 'Five things to weigh',
        text: 'Before you call a raise, run down the list.',
        rows: [
          ['Are you ahead?', 'Of the hands this raiser opens'],
          ['Can you win big?', 'Deep stacks, a hand that makes strong hands'],
          ['Do you have position?', 'On a raiser who opens wide'],
          ['How big is the raise?', 'A big raise from a passive player is strong'],
          ['Who is behind you?', 'A re-raiser: tighter. Weak callers: wider'],
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'KJo' }, action: [raise('UTG')] },
        head: 'Your turn',
        text: 'UTG raises. You know nothing about any of the players.',
        ask: {
          q: 'King-jack offsuit in the cutoff.',
          options: [{ id: 'fold', label: 'Fold' }, { id: 'call', label: 'Call 3bb' }, { id: '3bet', label: '3-bet' }],
          correct: 'fold',
          why: 'King-jack offsuit is not strong enough to call a UTG raise: AK, KQ and AJ all dominate it. With no reads, stay with the default ranges.',
        },
        expect: { by: 'call', play: 'fold' },
      },
    ],
  },
  {
    id: 'call-setmine',
    chapter: 'coldcall',
    title: 'Set mining',
    blurb: 'Calling with a small pair, hoping for a third.',
    practice: { route: 'call-sets', label: 'Practise: set mining' },
    steps: [
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: '44' }, reads: { UTG: 'tag' }, action: [raise('UTG')] },
        head: 'UTG raises, you hold pocket fours',
        text: 'Fours are behind a UTG range. You would call for one reason: to flop a third four.',
        callout: { kind: 'term', title: 'Set', text: 'Three of a kind made with a pair in your hand. Calling to hit one is **set mining**.' },
      },
      {
        head: 'How often it comes',
        text: 'You flop a set about one time in eight and a half. The other times you mostly give up the hand.',
        rows: [['Flop a set or better', '11.8% of the time'], ['Miss', '88.2%']],
      },
      {
        head: 'What the one hit must win',
        text: [
          'You pay 3bb every time and hit about one time in nine. To break even, the hit has to win back nine calls: 27bb.',
          'Breaking even is not the goal. So the rule asks for more.',
        ],
        callout: { kind: 'rule', title: '15 to 1', text: 'Call only if you can win 15 times the call when you hit. A 3bb call needs 45bb.' },
      },
      {
        head: 'First check: the stacks',
        text: 'You can win only what the smaller stack holds. You and UTG both have 100bb, so the 45bb is there to win.',
        callout: { kind: 'term', title: 'Effective stack', text: 'The smaller of your stack and theirs.' },
        play: 'Call 3bb',
        whatIf: [
          {
            label: 'The raiser has 22bb',
            spot: { players: 6, hero: { seat: 'BTN', hand: '44' }, reads: { UTG: 'tag' }, stacks: { UTG: 22 }, action: [raise('UTG')] },
            text: 'The most you can win is 22bb. You need 45bb. There is nothing to mine for.',
            play: 'Fold',
          },
        ],
      },
      {
        head: 'Then check the player',
        text: 'Deep stacks are not enough. The money only goes in if your opponent has a hand worth paying with, and is the type to pay.',
        rows: [['The stacks', 'Can you win 15 times the call?'], ['Their hand', 'A strong range pays off a set'], ['Their style', 'Will they put the money in?']],
        whatIf: [
          {
            label: 'A maniac raises',
            spot: { players: 6, hero: { seat: 'BB', hand: '22' }, reads: { CO: 'maniac' }, stacks: { CO: 168 }, action: [raise('CO', 4)] },
            text: 'His hands are often weak, which counts against the call. But he bluffs and overplays one pair, so a set gets paid.',
            play: 'Call 3bb',
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'CO', hand: '33', stack: 89 }, reads: { BTN: 'nit' }, stacks: { BTN: 89 }, action: [raise('CO'), raise('BTN', 10)] },
        head: 'Your turn',
        text: 'You open threes and a nit 3-bets to 10bb. Calling costs 7bb. There is 89bb to win.',
        ask: {
          q: '15 to 1 would need 105bb.',
          options: [{ id: 'fold', label: 'Fold' }, { id: 'call', label: 'Call 7bb' }],
          correct: 'call',
          why: 'It is short of 15 to 1, but 89bb is almost 13 times the call, well past break-even. And a nit who 3-bets holds aces, kings, queens or ace-king, and will not let go of them.',
        },
      },
    ],
  },
];
