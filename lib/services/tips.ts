export const TIPS = [
  {
    title: "In the bathroom",
    items: [
      "Use a bucket instead of a shower – saves up to 60 litres a bath.",
      "Turn off the tap while brushing teeth or shaving.",
      "Fix leaking taps and flush valves; a dripping tap can waste 30 litres a day.",
    ],
  },
  {
    title: "In the kitchen",
    items: [
      "Wash vegetables in a bowl and reuse the water for plants.",
      "Run washing machines only with full loads.",
      "Keep a jug of drinking water in the fridge instead of running the tap.",
    ],
  },
  {
    title: "Around the house",
    items: [
      "Clean vehicles with a bucket and cloth, not a running hose.",
      "Water plants early morning or evening to reduce evaporation.",
      "Close your storage tank inlet when full – overflow is wasted supply.",
    ],
  },
  {
    title: "Report wastage",
    items: [
      "Spotted a leaking pipe or open public tap? Report it with a photo.",
      "Don't use booster pumps directly on the supply line – it starves neighbours.",
      "Harvest rooftop rainwater during the monsoon to recharge groundwater.",
    ],
  },
];

const DAILY = [
  "Every drop saved today is water for tomorrow's supply cycle.",
  "A leaking tap wastes more than 1,000 litres a month – get it fixed.",
  "Store only what you need; stale stored water is often thrown away.",
  "Reuse RO reject water for mopping and flushing.",
  "Report leaks early – small leaks become big shortages.",
  "Close the overhead tank valve once it is full.",
  "Rainwater harvesting helps refill Butibori's groundwater.",
];

export const dailyTip = () => DAILY[Math.floor(Date.now() / 86400000) % DAILY.length];
