# Review procedure for a chapter

How each new chapter of Learn Poker is checked before it counts as done. It
is written from what the pre-flop chapters taught us: most of the problems
found late could have been found early by a reviewer looking for exactly that
kind of problem.

The aim of every review is the same: a clean, deliberately designed lesson
that teaches the book's guidance exactly, in as few words as it can be
understood in.

## The order of work

1. **Plan** the chapter before building it (below).
2. **Build** it.
3. **Automated gate.** Nothing goes to reviewers until it passes.
4. **Five reviews**, in parallel, each independent.
5. **Triage** the findings into one short plan. The owner approves it.
6. **Revise.**
7. **Verify**: rerun the gate and the checks behind every finding acted on.
8. **Publish**, and tell the owner what changed, what was left alone and why.

## 1. The plan

One page, agreed with the owner before any lesson is written:

- **Rule inventory.** Every rule the chapter teaches, with the book page it
  comes from.
- **Relation to what is already known.** For each rule: new, the *same* as an
  earlier rule, an earlier rule *plus* one change, or a new table used
  *instead*. "Same" and "plus" are claimed only where checked.
- **Core or refinement.** Which rules a learner needs before they can play,
  and which sharpen it.
- **Its place on the map**, in one line.
- **Open questions about the book**: pages missing, unclear or in conflict.
  These go to the owner; they are never filled in by guessing.

## 3. The automated gate

- All unit tests pass, including a test that every drill and Play hands give
  the same answer as the chapter's rules for a large sample of hands.
- The browser walk completes every lesson, drill and page with no errors, at
  390x800 and 360x640.
- The walk reports "every control reachable" at 320x568, 360x640 and 450x1000.
- No lesson step or feedback overflows its zone at 390x800.

## 4. The five reviews

Each reviewer is a fresh agent that gets no opinions from the builder: only
what the app is, who it is for, the owner's own words, its one lens, and where
to write its findings. Reviewers do not edit the app. Every finding carries
evidence (a quoted text, a screenshot, a computed result) and a concrete fix.

| Review | The question it answers | How it works |
|---|---|---|
| **1. The book** | Does the app say what the book says, all of it, and nothing more? | Reads the book pages for the chapter beside the transcribed data, lessons, cheat sheet and drills. Lists every difference, every rule the app adds or drops, and every place the app chose one reading of an unclear passage. |
| **2. The rules** | Does the app agree with itself, and are the claimed links to earlier chapters true? | Computes, it does not read: every range and size compared hand by hand with earlier chapters; lesson statements, drill answers, cheat sheet and Play hands compared for the same spot. Reports each "same as" or "plus" claim as exact, approximate or false. |
| **3. The learner** | What does a beginner believe after each step, and is it right? | Goes through the chapter from a fresh start as someone who knows only the earlier chapters. After each lesson writes the mental model so far and the number of things to remember. Flags anything drilled before taught, one idea under two names, a later step that quietly changes an earlier belief, questions that give their answer away, and feedback that does not address the mistake made. Judges the words: plain, short, each term defined once. |
| **4. The screen** | Can every screen be read and used at a glance on a phone? | Drives every screen at two phone sizes, light and dark. Checks the table or diagram tells the situation in two seconds, nothing is clipped or overlapping, answers are in a fixed order and within thumb reach, feedback fits without scrolling, taps and seconds per question, and what reload and back do. |
| **5. The fit** | Does the chapter belong to the rest of the app? | Checks the chapter's path, its line on the map, what today's practice and Play hands deal from it and when, that its answers feed the review schedule and Progress under the same items, that names match everywhere, and that nothing earlier now contradicts it. |

Reviews 1 and 2 protect correctness. Reviews 3 and 4 protect the experience.
Review 5 protects the whole. A chapter is not done on four out of five.

### What changes by kind of chapter

- **Transition chapter** (from pre-flop to the flop): review 5 matters most.
  It must check that every pre-flop decision leads somewhere and that the map
  still holds with a second street on it.
- **Poker maths**: review 2 reworks every sum by hand and by script, with
  awkward numbers as well as round ones, and checks every rounding the app
  uses against the book's. Review 3 checks that each sum is taught as a
  decision ("call or fold?"), not as arithmetic for its own sake.
- **Post-flop chapters**: there are fewer tables and more judgement, so
  review 1 carries more weight: it must separate what the book states as a
  rule from what it offers as an example, and the app may only drill the
  first as right or wrong. Review 4 covers the new picture (the board cards)
  with the same two-second test. Review 3 watches for false certainty: a
  beginner must be able to tell a rule from a tendency.

## 5. Triage

The reviews are raw material, not a to-do list. Each finding goes one of
three ways:

- **Fix**: an error, a contradiction, something unreachable or unreadable, or
  a departure from the book. Always fixed.
- **Adopt**: a design change that leaves the learner with one less thing to
  hold in their head.
- **Leave**: anything that adds a concept, a screen, a badge or words without
  making the chapter clearer. Recorded with the reason.

Anything that touches the book's guidance, or reverses a choice the owner
made, is a decision for the owner and is put to them plainly with a
recommendation.

## 7. Verify

- Rerun the automated gate.
- For each finding acted on, rerun the check that found it.
- Look at the changed screens at both phone sizes.
- If a revision was large (a new frame, a new kind of screen), run review 3
  and review 4 again on the changed parts only.

## Standing rules

- The book's transcription is the source of truth. Where it cannot settle a
  question, the app says less; it does not guess.
- A relation to an earlier rule is stated only where review 2 found it exact.
- No auto-advance past feedback. Whole-chart painting stays available.
- Every reviewer is told the owner's aim in the owner's words, and nothing
  about what the builder thinks is wrong.
