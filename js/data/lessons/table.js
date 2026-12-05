// Walkthroughs for the chapter "The table". See js/walkthrough.js for what a step may carry.
// A step holds one heading, about 30 words and at most one callout.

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
        text: 'This is a table of six, seen from your chair. You always sit at the bottom of the picture, with your two cards face up. The other five players run clockwise from you.',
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
        callout: { kind: 'term', title: 'bb', text: 'Everything is counted in big blinds, written bb. A raise to 3bb is three times the big blind.' },
      },
      {
        focus: ['UTG'],
        head: 'Who acts first',
        text: 'The cards are dealt, and the two blinds have bet already. The players act one at a time, clockwise.',
        ask: {
          q: 'Who is the first to decide what to do with their cards?',
          options: [
            { id: 'sb', label: 'The small blind', why: 'The small blind has bet already. Its turn comes later, once the others have decided.' },
            { id: 'utg', label: 'The seat after the big blind' },
            { id: 'btn', label: 'The button', why: 'The button acts late. Only the two blinds come after it.' },
          ],
          correct: 'utg',
          why: 'The seat after the big blind goes first, and it is called **under the gun**, or UTG.',
        },
      },
      {
        head: 'Then round the table',
        text: 'The action runs clockwise from UTG: middle position (MP), the cutoff (CO), the button (BTN), then the blinds.',
        ask: {
          q: 'Before the flop, who acts last?',
          options: [
            { id: 'btn', label: 'The button', why: 'The two blinds sit after the button, so they act after it.' },
            { id: 'bb', label: 'The big blind' },
          ],
          correct: 'bb',
          why: 'The big blind is the last seat clockwise from UTG, so before the flop it acts last.',
        },
      },
      {
        focus: ['CO', 'BTN'],
        head: 'Late seats know more',
        text: 'By the time the action reaches the cutoff and the button, most of the table has already folded or raised. These seats decide with more information.',
        callout: { kind: 'why', text: 'That is why you play more hands from late seats and fewer from early ones. Chapter 2 gives the hands for each seat.' },
      },
      {
        spot: { players: 6, hero: { seat: 'BTN', hand: 'KQs' }, action: [raise('MP')] },
        head: 'After the flop the order changes',
        text: 'Three shared cards are dealt: the flop. From then on the small blind acts first and the button acts last, on every round of betting.',
      },
      {
        head: 'In position',
        text: 'MP has raised and you are on the button. On every later round you see what MP does before you decide. That is being **in position**.',
      },
      {
        spot: { players: 6, hero: { seat: 'BB', hand: 'KQs' }, action: [raise('MP')] },
        head: 'The same raise, a different seat',
        text: 'Now you are in the big blind, and MP has raised again.',
        ask: {
          q: 'After the flop, who acts first?',
          options: [
            { id: 'you', label: 'You do' },
            { id: 'them', label: 'MP does', why: 'After the flop the order starts with the blinds, not with the raiser.' },
          ],
          correct: 'you',
          why: 'After the flop the blinds act before everyone else. Acting before your opponent is being **out of position**.',
        },
      },
      {
        spot: { players: 6, hero: { seat: 'CO', hand: 'KQs' }, action: [raise('UTG')] },
        head: 'In or out?',
        ask: {
          q: 'UTG raises and you are in the cutoff. After the flop, are you in position or out of position?',
          options: [
            { id: 'in', label: 'In position' },
            { id: 'out', label: 'Out of position', why: 'After the flop the order runs from the small blind round to the button. UTG comes before the cutoff.' },
          ],
          correct: 'in',
          why: 'UTG acts before the cutoff on every round, so you see what they do first: you are in position.',
        },
      },
      {
        spot: { players: 5, hero: { seat: 'CO', hand: 'KQs' }, dealt: true },
        head: 'Smaller tables',
        text: [
          'With five players there is no UTG seat. The first to act is MP.',
          'The seats near the button keep their names, so count from the button, not from the first seat.',
        ],
      },
      {
        spot: { players: 4, hero: { seat: 'BTN', hand: 'KQs' }, dealt: true },
        head: 'Four players',
        text: 'With four players, MP is gone as well.',
        ask: {
          q: 'Who acts first before the flop?',
          options: [
            { id: 'CO', label: 'The cutoff' },
            { id: 'BTN', label: 'The button', why: 'One seat still sits before the button: the cutoff.' },
            { id: 'SB', label: 'The small blind', why: 'The small blind acts first after the flop. Before it, the blinds act last.' },
          ],
          correct: 'CO',
          why: 'The earliest seats go first, so four players leaves the cutoff, the button and the two blinds.',
        },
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
