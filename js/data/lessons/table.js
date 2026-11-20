// Walkthroughs for the chapter "The table". See js/walkthrough.js for what a step may carry.

const raise = (seat, to = 3) => [seat, 'raise', to];

export default [
  {
    id: 'table-seats',
    chapter: 'table',
    title: 'Seats and position',
    blurb: 'Where you sit decides when you act.',
    practice: { route: 'seats', label: 'Practise: find your seat' },
    steps: [
      {
        spot: { players: 6, hero: { seat: 'CO' }, dealt: true },
        focus: ['BTN'],
        head: 'Start with the button',
        text: [
          'The disc marked **D** is the dealer button. Every seat takes its name from where it sits relative to the button.',
          'After each hand the button moves one seat to the left. Your seat changes every hand.',
        ],
      },
      {
        focus: ['SB', 'BB'],
        head: 'The two blinds',
        text: 'The two seats after the button must bet before they see their cards. The **small blind** puts in half a bet. The **big blind** puts in a whole one.',
        callout: { kind: 'term', title: 'bb', text: 'Everything is counted in big blinds. A stack of 100bb is 100 times the big blind.' },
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
        text: 'By the time the action reaches the cutoff and the button, most of the table has already folded or raised. They decide with more information.',
        callout: { kind: 'why', text: 'That is why you play more hands from late seats and fewer from early ones.' },
      },
      {
        spot: { players: 6, hero: { seat: 'BTN' }, action: [raise('MP')] },
        head: 'Position',
        text: [
          'After the flop the order changes. The small blind acts first and the button acts last, on every round.',
          'Here MP has raised and you are on the button. You will see what MP does before you decide. That is being **in position**.',
        ],
        whatIf: [
          {
            label: 'You are in the big blind',
            spot: { players: 6, hero: { seat: 'BB' }, action: [raise('MP')] },
            text: 'Now you act before MP on every later round, without knowing what they will do. You are **out of position**.',
          },
        ],
      },
      {
        spot: { players: 5, hero: { seat: 'CO' }, dealt: true },
        head: 'Smaller tables',
        text: [
          'With five players there is no UTG seat. The first to act is MP.',
          'The seats near the button keep their names, so count from the button, not from the first seat.',
        ],
        whatIf: [
          {
            label: 'Four players',
            spot: { players: 4, hero: { seat: 'CO' }, dealt: true },
            text: 'With four there is no MP either. The cutoff acts first, then the button and the two blinds.',
          },
        ],
      },
      {
        spot: { players: 5, hero: { seat: 'CO' }, dealt: true },
        hideSeats: true,
        head: 'Your turn',
        ask: {
          q: 'Find the button. Which seat are you in?',
          options: [{ id: 'MP', label: 'MP' }, { id: 'CO', label: 'CO' }, { id: 'BTN', label: 'BTN' }, { id: 'SB', label: 'SB' }],
          correct: 'CO',
          why: 'You sit one seat before the button. That is the cutoff.',
        },
      },
    ],
  },
];
