// Three complete looks. Each sets the sky, light, land, buildings and menus.
export const THEMES = {
  scrapyard: {
    name: 'Sunbaked Scrapyard', blurb: 'Late sun, faded paint and hand-painted signs. Everything looks bolted together.',
    sky: ['#4fa3ab', '#f6cf9c'], fog: [260, 1500], sun: ['#ffd9a0', 3.1, [-.75, .5, .45]], hemi: ['#a9d6d6', '#c79a68', 2.7],
    land: { city: '#b9a88a', plains: '#a3a04f', forest: '#5f7d45', desert: '#dda45c', mountain: '#94775d', peak: '#efe3cf', beach: '#e8c88e' },
    road: '#57534f', line: '#f3dfae', dirt: '#8f6440', sand: '#c58741', water: '#2f8f95', leaf: ['#4d7a43', '#6d8f3f', '#8a9440'], trunk: '#6b4a32', cactus: '#4f8558', rock: '#a07a5c',
    walls: ['#d98f5c', '#e9d3a4', '#5e9a97', '#c45a3e', '#e2b04e', '#a9b59a'], windows: ['#5a6f74', 0], wall2: '#8d7a63', pane: '#2f4347', signs: ['#ee5434', '#2f8f95', '#f3bd4d'], env: .35, bloom: .18, exposure: .8, ui: { panel: '#143c42', ink: '#fbf0d9', dim: '#a9c3bd', accent: '#ee5434', onAccent: '#fff6e6', second: '#f3bd4d', line: '#2b5a60' },
  },
  midnight: {
    name: 'Midnight Run', blurb: 'Illegal races after dark. Lit windows, wet tarmac, headlights and long shadows.',
    sky: ['#0b1230', '#4a3868'], fog: [120, 1000], sun: ['#9db4ff', 1.9, [.5, .7, -.4]], hemi: ['#5566a8', '#4a4270', 2.6],
    land: { city: '#34385e', plains: '#2f4a50', forest: '#1f3d3f', desert: '#6b5570', mountain: '#454766', peak: '#a7b2dd', beach: '#6a6480' },
    road: '#23263a', line: '#dfe6ff', dirt: '#4d3f52', sand: '#7d6478', water: '#16264f', leaf: ['#1f4a48', '#28565a', '#2d4a62'], trunk: '#3a3148', cactus: '#2c6460', rock: '#575578',
    walls: ['#4a52a0', '#6c4894', '#35689a', '#8a4a7c', '#4d63a4', '#45479a'], windows: ['#ffc070', 1.5], wall2: '#2b2f5c', pane: '#141833', signs: ['#ff4f7b', '#35c4b0', '#7a6bff'], night: 1, wet: 1, env: .55, bloom: .45, exposure: .95, ui: { panel: '#171b3a', ink: '#eef0ff', dim: '#a2a9d4', accent: '#ff4f7b', onAccent: '#ffffff', second: '#5fe0c5', line: '#30376a' },
  },
  toybox: {
    name: 'Toybox', blurb: 'A bright plastic playset. Candy colours, clean shapes and big blue skies.',
    sky: ['#2b9df4', '#d4f1ff'], fog: [400, 2200], sun: ['#ffffff', 2.9, [-.4, .85, .35]], hemi: ['#d9f1ff', '#c4e0b0', 2.3],
    land: { city: '#e3e6ee', plains: '#7fd05a', forest: '#46b05a', desert: '#ffd45e', mountain: '#a99be0', peak: '#ffffff', beach: '#ffe9a6' },
    road: '#5d6480', line: '#ffffff', dirt: '#c98450', sand: '#f7a83c', water: '#25b7e8', leaf: ['#2fae5c', '#5cc93f', '#ff8fb0'], trunk: '#a8693d', cactus: '#29b47a', rock: '#b9b3cf',
    walls: ['#ff5d5d', '#ffc93c', '#3aa9f5', '#ffffff', '#ff8f3f', '#55cf8a'], windows: ['#bfe8ff', .1], wall2: '#7f8fc0', pane: '#6fb4e8', signs: ['#ff3b4e', '#1f7fe0', '#ffc93c'], env: .4, bloom: .15, exposure: .72, ui: { panel: '#ffffff', ink: '#1d2b53', dim: '#5d6b92', accent: '#ff3b4e', onAccent: '#ffffff', second: '#1f7fe0', line: '#d5def0' },
  },
};
