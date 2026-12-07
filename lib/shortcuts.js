// Every keyboard shortcut on the site, in one place: the ? sheet
// (components/ui/Shortcuts.jsx) and the console's `keys` command both read it.
// 'Mod' is Ctrl, or ⌘ on a Mac.
export const SHORTCUTS = [
  ['Anywhere', [
    [['Mod', 'K'], 'open or close the console, which is also the search'],
    [['?'], 'this list'],
    [['Esc'], 'close whatever is open'],
  ]],
  ['On the desk', [
    [['←', '→'], 'the previous or next monitor'],
    [['Esc'], 'step back out of the desk'],
  ]],
  ['In the console', [
    [['Tab'], 'complete a command'],
    [['↑', '↓'], 'walk through what you typed'],
    [['Ctrl', 'L'], 'wipe the screen'],
  ]],
  ['Photographs', [
    [['←', '→'], 'the previous or next photograph'],
  ]],
];

export const keyLabel = (k, mac) => (k === 'Mod' ? (mac ? '⌘' : 'Ctrl') : k);
