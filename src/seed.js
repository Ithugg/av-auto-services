// Default content written to data/db.json on first run.
// Everything here can be changed later from the admin dashboard.

module.exports = {
  settings: {
    businessName: 'AV Auto Services',
    tagline: 'Cleaner. Shinier. Longer.',
    phone: '(470) 555-0123',
    email: 'book@avautoservices.com',
    instagram: 'AVAutoServices',
    serviceArea: 'Metro Atlanta, GA',
    hours: 'Monday to Saturday, 8am to 6pm',
    announcement: '',
    heroHeadline: 'Mobile detailing that comes to you',
    heroSub: 'Pick a time online. We show up with water, power and everything else, and you pay when it is done.',
    highlights: [
      'We bring our own water and power',
      'Home, office or apartment lot',
      'Daily drivers to exotics',
      'Pay after the job is done'
    ],
    paymentNote: 'Nothing is charged online. You pay when the work is finished: card, Apple Pay, Cash App or cash.',
    heroImage: '/img/van-side.webp',
    ctaImage: '/img/van-side.webp',
    beforeAfter: [
      { before: '/img/int-before.webp', after: '/img/int-after.webp', caption: 'Interior detail, Suzuki Grand Vitara' },
      { before: '/img/ext-before.webp', after: '/img/ext-after.webp', caption: 'Exterior wash, Hyundai Creta' }
    ]
  },

  vehicleSizes: [
    { id: 'sedan', label: 'Sedan / Coupe' },
    { id: 'suv', label: 'SUV / Truck' },
    { id: 'xl', label: '3-Row / Van' }
  ],

  services: [
    {
      id: 'signature-wash', kind: 'package', active: true, featured: false,
      name: 'Signature Wash',
      description: 'Hand wash, vacuum, wipe-down and glass, inside and out.',
      duration: '1.5 hrs',
      includes: ['Foam pre-soak and hand wash', 'Wheels, tires and wheel wells', 'Door jambs', 'Interior and exterior glass', 'Full interior vacuum', 'Dash, console and panels wiped down'],
      standard: { sedan: 124.99, suv: 139.99, xl: 154.99 },
      member: { sedan: 99.99, suv: 111.99, xl: 123.99 }
    },
    {
      id: 'interior-detail', kind: 'package', active: true, featured: false,
      name: 'Interior Detail',
      description: 'A deep clean for seats, carpets and every surface inside.',
      duration: '2.5 hrs',
      includes: ['Seats and carpets steamed and extracted', 'Leather cleaned and conditioned', 'Vents, console and cup holders detailed', 'Headliner spot clean', 'Odor treatment'],
      standard: { sedan: 179.99, suv: 209.99, xl: 239.99 },
      member: { sedan: 144.99, suv: 167.99, xl: 191.99 }
    },
    {
      id: 'exterior-enhancement', kind: 'package', active: true, featured: false,
      name: 'Exterior Enhancement',
      description: 'Signature Wash plus clay bar, polish and sealant.',
      duration: '3 hrs',
      includes: ['Everything in the Signature Wash', 'Iron decon and clay bar', 'One-step machine polish', '6-month paint sealant'],
      standard: { sedan: 189.99, suv: 214.99, xl: 239.99 },
      member: { sedan: 149.99, suv: 169.99, xl: 189.99 }
    },
    {
      id: 'full-detail', kind: 'package', active: true, featured: true,
      name: 'Full Detail',
      description: 'Interior Detail and Exterior Enhancement in one visit.',
      duration: '4 to 5 hrs',
      includes: ['Everything in Interior Detail', 'Everything in Exterior Enhancement', 'Engine bay wipe-down', 'Tire and trim dressing'],
      standard: { sedan: 324.99, suv: 364.99, xl: 399.99 },
      member: { sedan: 259.99, suv: 289.99, xl: 319.99 }
    },
    {
      id: 'paint-correction', kind: 'package', active: true, featured: false,
      name: 'Paint Correction',
      description: 'Machine polishing that removes swirls and light scratches.',
      duration: 'Full day',
      includes: ['Paint depth check before we start', 'Multi-stage machine polish', 'Removes swirls, haze and light scratches', 'Sealant to protect the finish'],
      standard: { sedan: 549.99, suv: 649.99, xl: 749.99 },
      member: { sedan: 469.99, suv: 554.99, xl: 639.99 }
    },
    {
      id: 'ceramic-coating', kind: 'package', active: true, featured: false,
      name: 'Ceramic Coating',
      description: 'Years of gloss and protection instead of months.',
      duration: '1 to 2 days',
      includes: ['Full decon and single-stage correction', '3-year ceramic coating on paint', 'Wheels and glass coated', 'Care guide for washing at home'],
      standard: { sedan: 899.99, suv: 1049.99, xl: 1199.99 },
      member: { sedan: 799.99, suv: 929.99, xl: 1059.99 }
    },
    {
      id: 'headlight-restoration', kind: 'addon', active: true, featured: false, includes: [],
      name: 'Headlight Restoration',
      description: 'Wet-sand, polish and UV seal on both lenses.',
      duration: '45 min',
      standard: { sedan: 99, suv: 99, xl: 99 },
      member: { sedan: 79, suv: 79, xl: 79 }
    },
    {
      id: 'engine-bay', kind: 'addon', active: true, featured: false, includes: [],
      name: 'Engine Bay',
      description: 'Safe degrease, rinse and dressing.',
      duration: '30 min',
      standard: { sedan: 59, suv: 59, xl: 59 },
      member: { sedan: 49, suv: 49, xl: 49 }
    },
    {
      id: 'pet-hair', kind: 'addon', active: true, featured: false, includes: [],
      name: 'Pet Hair Removal',
      description: 'For seats and carpets that hold on to fur.',
      duration: '30 min',
      standard: { sedan: 49, suv: 59, xl: 69 },
      member: { sedan: 39, suv: 47, xl: 55 }
    },
    {
      id: 'ceramic-spray', kind: 'addon', active: true, featured: false, includes: [],
      name: 'Ceramic Spray Upgrade',
      description: 'Adds months of gloss and water beading to any wash.',
      duration: '20 min',
      standard: { sedan: 79, suv: 79, xl: 79 },
      member: { sedan: 59, suv: 59, xl: 59 }
    },
    {
      id: 'exotic-care', kind: 'addon', active: true, featured: false, includes: [],
      name: 'Exotic Care',
      description: 'Extra time, extra towels and extra care for high-end and exotic vehicles.',
      duration: '+30 min',
      standard: { sedan: 65, suv: 65, xl: 65 },
      member: { sedan: 50, suv: 50, xl: 50 }
    }
  ],

  plans: [
    {
      id: 'essential', active: true, featured: false,
      name: 'Essential',
      price: { sedan: 49.99, suv: 59.99, xl: 69.99 },
      regularPrice: { sedan: 0, suv: 0, xl: 0 },
      includes: 'signature-wash',
      washesPerMonth: 1,
      blurb: 'A Signature Wash every month and member pricing on everything else.',
      perks: [
        'One Signature Wash every month',
        'Member pricing on every service',
        'Priority scheduling',
        'Add household cars at member rates'
      ]
    },
    {
      id: 'premium', active: true, featured: true,
      name: 'Premium',
      price: { sedan: 89.99, suv: 104.99, xl: 119.99 },
      regularPrice: { sedan: 0, suv: 0, xl: 0 },
      includes: 'signature-wash',
      washesPerMonth: 2,
      blurb: 'Every other week, so the car never gets a chance to look dirty.',
      perks: [
        'Two Signature Washes every month',
        'Ceramic spray topper every quarter',
        'Member pricing on every service',
        'First pick of weekend time slots'
      ]
    }
  ],

  faqs: [
    { q: 'Do I need a membership to book?', a: 'No. Anyone can book at the standard rate. Members simply pay less on every service and get priority scheduling.' },
    { q: 'Do I need to provide water or electricity?', a: 'No. The van carries its own water and power. We just need a spot where we can park next to the car.' },
    { q: 'Can you work at my apartment or office?', a: 'Yes, as long as the property allows it. If your complex has rules about washing, let us know in the booking notes and we will plan around them.' },
    { q: 'Where do you service?', a: 'Metro Atlanta. If you are outside the usual area, book anyway and we will confirm by text before your appointment.' },
    { q: 'How do additional cars work?', a: 'Members can add any household vehicle to the same visit at member pricing. Non-members pay the standard rate for each car.' },
    { q: 'When do I pay?', a: 'After the work is done and you have looked the car over. We take card, Apple Pay, Cash App and cash.' },
    { q: 'Can I cancel my membership?', a: 'Yes. Memberships are month to month. Cancel any time before your next billing date.' }
  ],

  reviews: [],

  schedule: {
    days: [1, 2, 3, 4, 5, 6],
    startTimes: ['08:00', '10:30', '13:00', '15:30'],
    capacity: 1,
    leadHours: 12,
    windowDays: 45,
    blockedDates: []
  },

  bookings: [],
  members: [],
  admin: null,
  secret: null
};
