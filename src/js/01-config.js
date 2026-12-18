const Config = {
  playerCount: 8,
  matchCount: 7,
  last: 2,
  nameMax: 20,
  historyMax: 30,
  photoSize: 320,
  offsets: [0, 4, 6],
  rounds: [
    { short: 'Quarts', long: 'Quarts de finale', one: 'Quart de finale', size: 4 },
    { short: 'Demies', long: 'Demi-finales', one: 'Demi-finale', size: 2 },
    { short: 'Finale', long: 'Finale', one: 'Finale', size: 1 }
  ],
  firebase: {
    apiKey: 'AIzaSyDc3gkblWGpwv9gAP7tIkLtX0alNd1vvlE',
    databaseURL: 'https://falseniniclash-default-rtdb.europe-west1.firebasedatabase.app'
  },
  domain: '@falsenini.app',
  admins: ['nina', 'hadi'],
  jury: ['nina', 'hadi', 'hugo', 'lukyan'],
  tieBreaker: 'nina',
  contexts: ['FalseniniGrill', 'Basic Fit', 'Babinski', 'Ticket Gagnant'],
  semiTheme: 'Portrait robot',
  apart: ['momo', 'ariel'],
  camFor: ['nina'],
  controller: 'hadi',
  introMs: 2600,
  welcomeMs: 2600,
  semiPauseMs: 2600,
  phases: ['portraits', 'pause', 'live'],
  portraitSize: [960, 600],
  voterLabels: { hadi: 'Twitch' }
};

const ui = {
  view: null,
  review: false,
  autoDraw: false,
  clash: null,
  welcome: false
};
