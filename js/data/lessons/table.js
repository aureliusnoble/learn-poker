// Walkthroughs for the chapter "The table". See js/walkthrough.js for what a step may carry.

const raise = (seat, to = 3) => [seat, 'raise', to];

export default [
  {
    id: 'table-seats',
    chapter: 'table',
    title: 'Seats and position',
    blurb: 'Where you sit decides when you act.',
    practice: { route: 'seats', label: 'Find your seat' },
    steps: [
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'KQs' }, dealt: true },
        head: 'Your chair',
        text: [
          'This is a table of six, seen from your chair. You always sit at the bottom of the picture, with your two cards face up.',
          'The other five players run clockwise from you. That is also the order in which they act.',
        ],
        callout: { kind: 'tip', text: 'Clubs are drawn in green and diamonds in blue, so the four suits are easy to tell apart on a small screen.' },
      },
      {
        focus: ['BTN'],
        head: 'Start with the button',
        text: [
          'The disc marked **D** is the dealer button. Every seat takes its name from where it sits relative to the button.',
          'After each hand the button moves one seat clockwise, so your seat changes every hand.',
        ],
      },
      {
        focus: ['SB', 'BB'],
        head: 'The two blinds',
        text: 'The two seats after the button must bet before they see their cards. The **small blind** (SB) puts in half a bet. The **big blind** (BB) puts in a whole one.',
        callout: { kind: 'term', title: 'bb', text: 'Everything is counted in big blinds, written bb. A raise to 3bb is three times the big blind. A stack of 100bb is a hundred of them.' },
      },
      {
        focus: ['UTG'],
        head: 'Who acts first',
        text: [
          'Before the flop, the seat after the big blind goes first. It is called **under the gun**, or UTG.',
          'The action then runs clockwise: UTG, middle position (MP), cutoff (CO), button (BTN), and last the two blinds.',
        ],
      },
      {
        focus: ['CO', 'BTN'],
        head: 'Late seats know more',
        text: 'By the time the action reaches the cutoff and the button, most of the table has already folded or raised. These seats decide with more information.',
        callout: { kind: 'why', text: 'That is why you play more hands from late seats and fewer from early ones. Chapter 2 gives the hands for each seat.' },
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'KQs' }, action: [raise('MP')] },
        head: 'Position',
        text: [
          'After the flop the order changes. The small blind acts first and the button acts last, on every round of betting.',
          'Here MP has raised and you are on the button. On every later round you will see what MP does before you decide. That is being **in position**.',
        ],
        base: 'You are on the button',
        whatIf: [
          {
            label: 'You are in the big blind',
            head: 'Out of position',
            spot: { players: 6, hero: { seat: 'BB', hand: 'KQs' }, action: [raise('MP')] },
            text: 'From the big blind you act before MP on every later round, without knowing what they will do. That is being **out of position**.',
          },
        ],
      },
      {
        spot: { players: 6, hero: { seat: 'SB', hand: 'KQs' }, action: [raise('CO')] },
        head: 'Your turn',
        ask: {
          q: 'The cutoff raises and you are in the small blind. After the flop, who acts first?',
          options: [
            { id: 'you', label: 'You do' },
            { id: 'them', label: 'The cutoff does', why: 'After the flop the order starts with the small blind, not with the raiser.' },
          ],
          correct: 'you',
          why: 'After the flop the small blind always acts first. You are out of position against the cutoff, and against everyone else.',
        },
      },
      {
        spot: { players: 5, hero: { seat: 'CO', hand: 'KQs' }, dealt: true },
        head: 'Smaller tables',
        text: [
          'With five players there is no UTG seat. The first to act is MP.',
          'The seats near the button keep their names, so count from the button, not from the first seat.',
        ],
        base: 'Five players',
        whatIf: [
          {
            label: 'Four players',
            head: 'Four players',
            spot: { players: 4, hero: { seat: 'CO', hand: 'KQs' }, dealt: true },
            text: 'With four there is no MP either. The cutoff acts first, then the button and the two blinds.',
          },
        ],
      },
      {
        spot: { players: 5, hero: { seat: 'CO' }, dealt: true },
        hideSeats: true,
        head: 'Find your seat',
        ask: {
          q: 'Find the button. Which seat are you in?',
          options: [
            { id: 'MP', label: 'MP', why: 'MP is two seats before the button.' },
            { id: 'CO', label: 'CO' },
            { id: 'BTN', label: 'BTN', why: 'The button is the seat with the D. That is the player after you.' },
            { id: 'SB', label: 'SB', why: 'The small blind is the seat after the button.' },
          ],
          correct: 'CO',
          why: 'You sit one seat before the button. That is the cutoff.',
        },
      },
    ],
  },
];
