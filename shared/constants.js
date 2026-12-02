const DIVE = Object.freeze({
  WIDTH: 2400, HEIGHT: 1600, HZ: 30, SECONDS: 150, CAPACITY: 12, BOTS: 4,
  RADIUS: 18, SPEED: 240, BOOST_SPEED: 460, BOOST_MIN: 10,
  OXYGEN: 100, DRAIN: 3.5, BOOST_DRAIN: 28, LOW: 25, GRACE: 3,
  AIR_COUNT: 14, AIR_GAIN: 30, AIR_DELAY: 3, PEARLS: 8, POINTS: 100,
  MAX_SHARKS: 8,
  PATROL: { radius: 28, cruise: 185, chase: 255, range: 340 },
  DASH: { radius: 26, charge: 1, speed: 560, duration: 0.9, rest: 1.5 },
  HUNTER: { radius: 30, speed: 235 },
  COLORS: ['#ff9054', '#40d8f6', '#62e4a4', '#c18bff', '#ffd465', '#ff82ac'],
  COLOR_NAMES: ['오렌지', '아쿠아', '민트', '바이올렛', '옐로', '핑크']
});
if (typeof module !== 'undefined') module.exports = DIVE;
