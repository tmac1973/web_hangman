// Phase 01: the page has no behaviour yet. The only thing done here is to mark
// the loading phase on <body>, which every later renderer replaces as rounds
// appear. See plan/web-hangman/phase-03-game-engine-state-machine.md.
document.body.dataset.phase = 'loading';
