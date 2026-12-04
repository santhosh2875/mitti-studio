/* Mitti: every word, price, glaze and class on the site lives here.
   Change something here and the page follows. */
window.MITTI = {
  brand: "Mitti",
  sub: "Clay studio",
  city: "Jaipur",
  email: "hello@mitti.example",
  phone: "+91 00000 00000",
  address: "14 Kumhar Gali, near Bapu Bazaar, Jaipur",
  currency: "₹",
  shrink: 12,                      // percent a pot shrinks between wet and fired

  nav: [["story", "Story"], ["wheel", "Wheel"], ["glaze", "Glaze"], ["kiln", "Kiln"], ["shelf", "Shelf"], ["classes", "Classes"], ["shop", "Shop"], ["visit", "Visit"]],
  cta: "Book a class",
  soundOn: "Sound on", soundOff: "Sound off",

  intro: { label: "Centring the clay", skip: "Skip" },

  hero: {
    eyebrow: "Clay studio · Jaipur · Est. on a Tuesday",
    title: ["Make", "something", "with your hands."],
    text: "Twelve wheels, two kilns and a courtyard full of drying pots. Come for an evening or stay for a season. Or throw one right here, on this page.",
    cta: "Throw your own pot",
    cta2: "See the classes",
    forms: ["cup", "bowl", "vase", "matka", "plate"],
    readouts: ["Height", "Width", "Holds"],
    hint: "Tap a form",
    strip: ["Wheel throwing", "Hand building", "Trimming", "Glazing", "Kiln firing", "Open studio", "Clay dates", "Kids on Sundays"],
  },

  story: {
    eyebrow: "From mud to mug",
    title: "Eight steps. About two weeks.",
    stages: [
      { name: "Wedge", title: "Knead out the air", text: "A kilo of river clay is cut, slammed and kneaded until it is one even body. Trapped air is what cracks a pot in the kiln.", fact: ["Time", "10 minutes"] },
      { name: "Centre", title: "Find the middle", text: "The lump is thrown on the wheel and pressed until it spins without a wobble. Everything after depends on this.", fact: ["Wheel speed", "240 rpm"] },
      { name: "Open", title: "Press in a floor", text: "A thumb goes down the middle and stops a finger-width above the wheel. That gap becomes the bottom of the pot.", fact: ["Floor", "8 mm thick"] },
      { name: "Pull", title: "Raise the wall", text: "With one hand inside and one outside, the clay is squeezed and lifted. Three slow pulls take a puck to a cylinder.", fact: ["Pulls", "3, bottom to top"] },
      { name: "Shape", title: "Give it a belly", text: "Fingers push from the inside to swell the form and collar it in at the neck. This is where a cylinder becomes yours.", fact: ["Wheel speed", "90 rpm"] },
      { name: "Trim", title: "Carve the foot", text: "A day later, leather hard, the pot goes back on the wheel upside down. A loop tool cuts a clean foot ring.", fact: ["Wait", "1 day, leather hard"] },
      { name: "Dry", title: "Let it go pale", text: "The pot dries slowly under cloth until every drop of water has left. It turns pale, light and very fragile.", fact: ["Wait", "5 to 7 days"] },
      { name: "Glaze and fire", title: "Through the fire", text: "A first firing hardens it. Then it is dipped in glaze and fired again until the glaze melts into glass.", fact: ["Peak heat", "1240 °C for 9 hours"] },
    ],
  },

  wheel: {
    eyebrow: "The wheel",
    title: "Your turn. Throw a pot.",
    text: "Drag on the clay to push it in or pull it out. Keep it wet, keep it centred, and stop before it gets too thin.",
    tools: [["shape", "Shape", "Drag the wall in or out"], ["pull", "Pull", "Drag up or down to raise or lower the wall"], ["smooth", "Smooth", "Rub out bumps"]],
    undo: "Undo", reset: "New lump", water: "Add water",
    speed: "Wheel speed", waterLabel: "Water", clay: "Clay",
    clays: [400, 700, 1000, 1500],
    presetsLabel: "Start from",
    stats: ["Height", "Widest", "Holds", "Clay", "Wall", "Looks like"],
    steady: "Steady", shaky: "Wobbling", danger: "About to fold",
    dry: "The clay is dry and dragging. Add water.",
    collapsed: "It folded. Every potter loses a few. Here is a fresh lump.",
    hint: "Drag on the clay",
    next: "Glaze this pot",
  },

  forms: {
    cup: "Cup", bowl: "Bowl", vase: "Vase", matka: "Matka", plate: "Plate",
    kulhad: "Kulhad", tumbler: "Tumbler", planter: "Planter", moon: "Moon jar", bud: "Bud vase", ramen: "Deep bowl", cylinder: "Cylinder",
  },

  glaze: {
    eyebrow: "The glaze room",
    title: "Dip it. Pick your colours.",
    text: "Glaze is ground glass in water. It goes on as a dull powder and comes out of the kiln as colour.",
    body: "Glaze", rim: "Rim", none: "None", dip: "How deep to dip", pattern: "Finish",
    patterns: [["plain", "Plain"], ["speckle", "Speckle"], ["bands", "Bands"], ["drips", "Drips"]],
    next: "Take it to the kiln",
    drag: "Drag to turn the pot",
  },

  glazes: [
    { id: "celadon", name: "Celadon", color: "#a7c8ae", gloss: 1, note: "Pale jade. Pools darker in every ridge." },
    { id: "cobalt", name: "Cobalt", color: "#1f4f8f", gloss: 1, note: "Deep blue, the colour of Jaipur pottery." },
    { id: "tenmoku", name: "Tenmoku", color: "#2c1b12", gloss: 1, note: "Black-brown that breaks to rust on edges." },
    { id: "shino", name: "Shino white", color: "#efe5d3", gloss: 0.7, note: "Thick, milky and soft." },
    { id: "turmeric", name: "Turmeric", color: "#e0a321", gloss: 0.9, note: "Warm yellow. Loud on a breakfast table." },
    { id: "rose", name: "Rose ash", color: "#d9998c", gloss: 0.8, note: "Dusty pink from wood ash." },
    { id: "charcoal", name: "Matt charcoal", color: "#2e2c2e", gloss: 0.12, note: "Dry and velvety. No shine at all." },
    { id: "oxblood", name: "Oxblood", color: "#8f1f1b", gloss: 1, note: "Copper red. Hard to get, easy to love." },
    { id: "seafoam", name: "Seafoam", color: "#5fb2a4", gloss: 1, note: "Green-blue with a glassy surface." },
    { id: "honey", name: "Honey", color: "#c27a29", gloss: 1, note: "Amber and see-through over red clay." },
  ],

  kiln: {
    eyebrow: "The kiln",
    title: "Nine hours of fire.",
    text: "Press the button and the door closes. What comes out is smaller, harder and a different colour from what went in.",
    fire: "Fire it", firing: "Firing", again: "Fire another", done: "Out of the kiln",
    peak: 1240,
    phases: [[0, "Door closed"], [0.12, "Water smoking off"], [0.34, "Red heat"], [0.6, "Glaze melting"], [0.78, "Holding at peak"], [0.9, "Cooling slowly"]],
    before: "Wet", after: "Fired", shrinks: "It shrank by 12%, as all clay does.",
    shelf: "Put it on the shelf",
    need: "Throw and glaze a pot first, or fire the one on the wheel as it is.",
  },

  shelf: {
    eyebrow: "Your shelf",
    title: "Everything you have fired.",
    text: "Your pots are kept in this browser, on this device. Name them, save a picture, or clear them out.",
    empty: "Nothing of yours here yet. Fire a pot and it lands on this shelf.",
    yours: "Yours", studio: "Studio piece", save: "Save picture", remove: "Remove", name: "Name this pot",
    studioPots: [
      { name: "Monsoon vase", form: "vase", glaze: "celadon", rim: "tenmoku", pattern: "drips", dip: 0.92 },
      { name: "Chai for two", form: "cup", glaze: "honey", rim: "", pattern: "speckle", dip: 0.78 },
      { name: "Sunday bowl", form: "bowl", glaze: "cobalt", rim: "shino", pattern: "plain", dip: 1 },
      { name: "Amber matka", form: "matka", glaze: "turmeric", rim: "tenmoku", pattern: "bands", dip: 0.85 },
      { name: "Ash plate", form: "plate", glaze: "shino", rim: "", pattern: "speckle", dip: 1 },
      { name: "Night jar", form: "moon", glaze: "charcoal", rim: "oxblood", pattern: "drips", dip: 1 },
    ],
  },

  classes: {
    eyebrow: "Classes",
    title: "Pick a class, pick a slot.",
    text: "Small groups, one wheel each, clay and firing included. Aprons are on the hook by the door.",
    list: [
      { id: "first", name: "First Throw", length: "2 hours", price: 1800, unit: "per person", text: "One evening, one pot. You throw it, we trim, glaze and fire it for you.", tag: "Most booked" },
      { id: "eight", name: "Eight-Week Wheel", length: "8 evenings · 2.5 hours", price: 14500, unit: "per person", text: "From centring to a matching set of four. Open studio hours included.", tag: "For real" },
      { id: "glaze", name: "Glaze Lab", length: "3 hours", price: 2400, unit: "per person", text: "Mix, dip, pour and layer. Take home six test tiles and a glazed bowl.", tag: "No wheel" },
      { id: "date", name: "Clay Date", length: "2 hours · for two", price: 3200, unit: "per pair", text: "One wheel, four hands, a pot neither of you will admit is lopsided.", tag: "Fri and Sat" },
    ],
    slots: ["10:00", "14:00", "18:30"],
    closed: "Closed",
    full: "Full",
    left: "left",
    people: "How many",
    total: "Total",
    book: "Book this slot",
    pick: "Pick a slot first",
    booked: "Demo only. No booking was made and nothing was charged.",
  },

  shop: {
    eyebrow: "Studio shop",
    title: "Made on our wheels.",
    text: "Thrown by the people who teach here. Spin one with your cursor and try it in another glaze.",
    add: "Add", added: "is in your basket. Demo only, nothing is charged.",
    items: [
      { name: "Kulhad, set of four", form: "kulhad", price: 1200, size: "8.5 cm tall", glazes: ["honey", "shino", "celadon", "charcoal"] },
      { name: "Deep ramen bowl", form: "ramen", price: 1450, size: "18 cm wide", glazes: ["cobalt", "tenmoku", "shino", "seafoam"] },
      { name: "Bud vase", form: "bud", price: 1100, size: "13 cm tall", glazes: ["rose", "celadon", "oxblood", "turmeric"] },
      { name: "Matka water pot", form: "matka", price: 3800, size: "5 litres", glazes: ["honey", "charcoal", "seafoam", "shino"] },
      { name: "Dinner plate", form: "plate", price: 1250, size: "27 cm wide", glazes: ["shino", "celadon", "cobalt", "rose"] },
      { name: "Tall tumbler", form: "tumbler", price: 780, size: "12.5 cm tall", glazes: ["seafoam", "turmeric", "charcoal", "oxblood"] },
      { name: "Courtyard planter", form: "planter", price: 2100, size: "16 cm wide", glazes: ["tenmoku", "celadon", "honey", "rose"] },
      { name: "Moon jar", form: "moon", price: 6500, size: "17 cm tall", glazes: ["shino", "charcoal", "celadon", "cobalt"] },
    ],
  },

  studio: {
    eyebrow: "The studio",
    title: "An old haveli, twelve wheels.",
    text: "We work in a courtyard house in the old city. Mornings are quiet. Evenings are loud. The kiln is always warm.",
    slots: [
      { id: "hands", label: "Hands on the clay", ratio: "16 / 9" },
      { id: "studio", label: "The studio room", ratio: "4 / 3" },
      { id: "kiln", label: "The kiln, door open", ratio: "4 / 5" },
      { id: "shelves", label: "The drying shelves", ratio: "4 / 3" },
    ],
    teachers: [
      { id: "teacher1", name: "Ila Rathore", role: "Founder · wheel", note: "Twenty years at the wheel. Still loses a pot a week." },
      { id: "teacher2", name: "Kabir Solanki", role: "Glaze and kiln", note: "Keeps the firing log and the secret celadon recipe." },
      { id: "teacher3", name: "Meher Vyas", role: "Hand building · kids", note: "Believes every pinch pot deserves a name." },
    ],
    reviews: [
      "“My bowl is crooked and I love it.” — Tanvi",
      "“Went for one evening. Signed up for eight weeks.” — Arjun",
      "“The calmest two hours of my month.” — Sana",
      "“Our clay date ended in a clay fight. Ten out of ten.” — Rhea and Dev",
      "“Ila fixed my wobble in four seconds.” — Imran",
      "“I drink chai from a cup I made. Wild.” — Pooja",
      "“The glaze lab should be illegal, it is that fun.” — Nikhil",
      "“My kids still talk about the kiln.” — Farah",
    ],
  },

  calc: {
    eyebrow: "Clay maths",
    title: "How big should you throw it?",
    text: "Clay shrinks about 12% from wet to fired. Type the size you want to end up with.",
    h: "Fired height, cm", w: "Fired width, cm",
    out: ["Throw it this tall", "Throw it this wide", "It will lose"],
  },

  faq: {
    eyebrow: "Questions",
    title: "Things people ask at the door.",
    items: [
      ["Do I need any experience?", "None. First Throw is built for people who have never touched clay. You will leave with a pot, and it will hold water."],
      ["What should I wear?", "Clothes you do not mind getting muddy, and short nails help. We give you an apron. Clay washes out."],
      ["When do I get my pot?", "About two weeks after your class. It has to dry slowly and be fired twice. We message you when it is out of the kiln."],
      ["Are the glazes food safe?", "Yes. Everything we fire for tableware is lead-free and fired to stoneware heat, so it is safe for food and for the dishwasher."],
      ["Can children join?", "Sunday mornings are for ages six and up, with an adult. Other classes are for fourteen and over."],
      ["Is Mitti a real studio?", "No. Mitti is an invented brand, made for this concept website. The classes, prices and address are made up, and nothing on this page is booked, sold or sent anywhere."],
    ],
  },

  visit: {
    eyebrow: "Visit",
    title: "Come and get muddy.",
    text: "Drop in to look around, or leave a note and we will write back.",
    hours: [["Tue to Fri", "10:00 – 20:00"], ["Sat and Sun", "09:00 – 21:00"], ["Mon", "Closed for firing"]],
    name: "Your name", email: "Email", note: "What would you like to make?",
    send: "Send the note",
    bad: "Please add your name and a full email address.",
    good: "Thank you. (Demo: nothing was sent.)",
  },

  footer: {
    shout: "mitti",
    line: "Clay, water, fire, patience.",
    small: "Mitti is an invented brand for a concept website. Nothing here is sold, booked or stored outside your browser.",
  },
};
