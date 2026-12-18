// ============================================================
//  OVÉN — catalogue data
//  Every product is a "line" that is made for all four brands.
//  Prices are in Indian Rupees and inclusive of 18% GST.
//  NOTE: serve.pl parses PRODUCTS / MONOGRAM_PRICE / COUPONS with
//  regexes — keep `id` first in each product and keep the literal format.
// ============================================================

export const BRANDS = {
  apple: {
    id: 'apple', name: 'Apple', label: 'iPhone',
    blurb: 'Precision-cut for the iPhone camera plateau and MagSafe-ready.',
    models: ['iPhone 18 Pro Max', 'iPhone 18 Pro', 'iPhone 17 Pro Max', 'iPhone 17 Pro', 'iPhone 17', 'iPhone Air', 'iPhone 16 Pro Max', 'iPhone 16 Pro', 'iPhone 16', 'iPhone 15'],
  },
  samsung: {
    id: 'samsung', name: 'Samsung', label: 'Galaxy',
    blurb: 'Individual lens cut-outs that follow the Galaxy silhouette exactly.',
    models: ['Galaxy S26 Ultra', 'Galaxy S26+', 'Galaxy S26', 'Galaxy S25 Ultra', 'Galaxy S25', 'Galaxy S25 FE', 'Galaxy A56'],
  },
  oneplus: {
    id: 'oneplus', name: 'OnePlus', label: 'OnePlus',
    blurb: 'Contoured around the circular camera island.',
    models: ['OnePlus 15', 'OnePlus 13', 'OnePlus 13R', 'OnePlus 13s', 'OnePlus Nord 5', 'OnePlus Nord CE5'],
  },
  google: {
    id: 'google', name: 'Google', label: 'Pixel',
    blurb: 'A clean channel for the Pixel camera bar, edge to edge.',
    models: ['Pixel 10 Pro XL', 'Pixel 10 Pro', 'Pixel 10', 'Pixel 9a', 'Pixel 9 Pro'],
  },
};

// material keys are understood by the 3D engine (phone3d.js)
export const MATERIALS = {
  pebble: { name: 'Full-grain pebble leather', short: 'Pebble Leather' },
  saddle: { name: 'Vegetable-tanned saddle leather', short: 'Saddle Leather' },
  suede: { name: 'Italian micro-suede', short: 'Micro-Suede' },
  linen: { name: 'Woven linen canvas', short: 'Linen Canvas' },
  tweed: { name: 'Herringbone wool tweed', short: 'Herringbone Tweed' },
  armor: { name: 'Dual-layer TPU & polycarbonate armour', short: 'Rugged Armour' },
  geo: { name: 'Matte TPU with geometric emboss', short: 'Matte Geometric' },
  matte: { name: 'Soft-touch polycarbonate', short: 'Soft-Touch Matte' },
  tortoise: { name: 'Hand-poured tortoiseshell resin', short: 'Tortoiseshell' },
  clear: { name: 'Crystal polycarbonate', short: 'Crystal Clear' },
  glass: { name: '9H tempered glass', short: 'Tempered Glass' },
};

// case construction types (shop filter "Case type")
export const KINDS = {
  leather: 'Leather',
  wallet: 'Wallet & Folio',
  fabric: 'Fabric & Suede',
  rugged: 'Rugged Armour',
  clear: 'Clear & Hybrid',
  slim: 'Slim & Matte',
};

export const PRODUCTS = [
  {
    id: 'heritage', name: 'The Heritage', type: 'case', material: 'pebble', style: 'shell', kind: 'leather',
    tagline: 'Full-grain pebble leather, hand-stitched in Kanpur.',
    price: 1499, mrp: 2499, rating: 4.8, reviews: 1284, badge: 'Bestseller',
    colors: [
      { id: 'oxblood', name: 'Oxblood', hex: '#5e1a22', thread: '#c9a96e' },
      { id: 'racing', name: 'Racing Green', hex: '#1f3b2d', thread: '#d8c7a0' },
      { id: 'cognac', name: 'Cognac', hex: '#8a4b23', thread: '#efe3c8' },
      { id: 'navy', name: 'Admiral Navy', hex: '#1c2640', thread: '#c9a96e' },
      { id: 'noir', name: 'Noir', hex: '#1a1918', thread: '#8d8476' },
    ],
    details: [
      'Full-grain cowhide leather from a Leather Working Group certified tannery',
      'Hand-stitched perimeter with waxed linen thread',
      'Soft microfibre lining to protect your phone’s finish',
      '1.2 mm raised lip guards the screen and camera from flat drops',
      'Built-in magnets — compatible with MagSafe & Qi2 chargers (iPhone)',
    ],
    care: 'Leather darkens and develops a patina with use. Wipe with a dry cloth; condition twice a year with a neutral leather balm. Keep away from prolonged moisture.',
  },
  {
    id: 'saddler', name: 'The Saddler', type: 'case', material: 'saddle', style: 'shell', kind: 'leather',
    tagline: 'Smooth vegetable-tanned leather that ages like a fine satchel.',
    price: 1799, mrp: 2999, rating: 4.9, reviews: 642, badge: 'Ages beautifully',
    colors: [
      { id: 'tan', name: 'English Tan', hex: '#a4683a', thread: '#f0e4c8' },
      { id: 'chestnut', name: 'Chestnut', hex: '#6b3a1f', thread: '#e7d6b0' },
      { id: 'espresso', name: 'Espresso', hex: '#3a2318', thread: '#c9a96e' },
      { id: 'bordeaux', name: 'Bordeaux', hex: '#4a1420', thread: '#d8c7a0' },
    ],
    details: [
      'Vegetable-tanned leather, tanned slowly over 40 days using tree bark',
      'Edges burnished by hand with beeswax',
      'Hardened inner shell rated for 2-metre drops',
      'Metal-finish button covers in antique brass tone',
      'Patina develops within weeks of daily carry',
    ],
    care: 'Vegetable-tanned leather is meant to change. Scratches can be buffed with your thumb. Avoid oils and alcohol-based cleaners.',
  },
  {
    id: 'folio', name: 'The Library Folio', type: 'case', material: 'saddle', style: 'folio', kind: 'wallet',
    tagline: 'A book-style leather folio with a suede-lined cover and brass snap.',
    price: 2199, mrp: 3499, rating: 4.8, reviews: 418, badge: 'New',
    colors: [
      { id: 'chestnut', name: 'Chestnut', hex: '#6b3a1f', thread: '#e7d6b0', lining: '#c9b08a' },
      { id: 'racing', name: 'Racing Green', hex: '#1f3b2d', thread: '#d8c7a0', lining: '#b8a47e' },
      { id: 'noir', name: 'Noir', hex: '#1a1918', thread: '#8d8476', lining: '#5e1a22' },
    ],
    details: [
      'Front cover closes over the screen and folds flat behind for calls',
      'Two card slots and a note pocket inside the cover, lined in suede',
      'Brass-tone magnetic snap keeps the cover shut in a pocket',
      'Cover wakes and sleeps the screen automatically',
      'Hand-stitched spine with a reinforced hinge',
    ],
    care: 'Condition the leather twice a year. Avoid overfilling the card slots so the cover closes flat.',
  },
  {
    id: 'ledger', name: 'The Ledger', type: 'case', material: 'pebble', style: 'wallet', kind: 'wallet',
    tagline: 'Pebble leather with a stitched back pocket for two cards and a metro pass.',
    price: 1899, mrp: 2999, rating: 4.7, reviews: 736,
    colors: [
      { id: 'cognac', name: 'Cognac', hex: '#8a4b23', thread: '#efe3c8' },
      { id: 'navy', name: 'Admiral Navy', hex: '#1c2640', thread: '#c9a96e' },
      { id: 'noir', name: 'Noir', hex: '#1a1918', thread: '#8d8476' },
    ],
    details: [
      'Back pocket holds two cards or a metro card — with a thumb cut-out to slide them out',
      'RFID-safe: tap-to-pay still works through the pocket',
      'Full-grain pebble leather over a shock-absorbing shell',
      'Raised lip around screen and camera',
    ],
    care: 'Wipe with a dry cloth. Remove cards before wireless charging.',
  },
  {
    id: 'cavendish', name: 'The Cavendish', type: 'case', material: 'suede', style: 'shell', kind: 'fabric',
    tagline: 'Velvet-soft micro-suede with a grip that never lets go.',
    price: 1299, mrp: 1999, rating: 4.7, reviews: 905, badge: 'New season',
    colors: [
      { id: 'bottle', name: 'Bottle Green', hex: '#24402f', thread: '#24402f' },
      { id: 'camel', name: 'Camel', hex: '#a98458', thread: '#a98458' },
      { id: 'charcoal', name: 'Charcoal', hex: '#2f2f31', thread: '#2f2f31' },
      { id: 'claret', name: 'Claret', hex: '#5b1d2a', thread: '#5b1d2a' },
      { id: 'dove', name: 'Dove Grey', hex: '#8e8a84', thread: '#8e8a84' },
    ],
    details: [
      'Premium micro-suede wrapped over a shock-absorbing TPU frame',
      'Stain-resistant finish — liquids bead off the surface',
      'Anti-slip texture, perfect for one-handed use',
      'Precise button covers with tactile click',
    ],
    care: 'Brush gently with a soft brush to restore the nap. Blot spills immediately with a dry cloth.',
  },
  {
    id: 'regatta', name: 'The Regatta', type: 'case', material: 'linen', style: 'shell', kind: 'fabric',
    tagline: 'Woven linen canvas for summers on the coast.',
    price: 999, mrp: 1599, rating: 4.6, reviews: 488,
    colors: [
      { id: 'ivory', name: 'Ivory Linen', hex: '#e8dfcc', thread: '#b8a98a', stripe: null },
      { id: 'stripe', name: 'Navy Regatta Stripe', hex: '#efe8d8', thread: '#1c2640', stripe: '#1c2640' },
      { id: 'sage', name: 'Sage', hex: '#8d9a7d', thread: '#e8dfcc', stripe: null },
      { id: 'club', name: 'Club Stripe', hex: '#efe8d8', thread: '#5e1a22', stripe: '#5e1a22' },
    ],
    details: [
      'Woven linen-cotton blend, laminated for water resistance',
      'Cognac leather trim around the camera surround',
      'Slim 1.1 mm profile — fits easily in a blazer pocket',
      'Raised bezel for screen protection',
    ],
    care: 'Spot clean with a damp cloth and mild soap. Do not soak.',
  },
  {
    id: 'ascot', name: 'The Ascot', type: 'case', material: 'tweed', style: 'shell', kind: 'fabric',
    tagline: 'Herringbone wool tweed, borrowed from a country jacket.',
    price: 1199, mrp: 1899, rating: 4.7, reviews: 311, badge: 'Limited',
    colors: [
      { id: 'charcoal', name: 'Charcoal Herringbone', hex: '#4a4744', thread: '#2b2a28', alt: '#77726b' },
      { id: 'heather', name: 'Brown Heather', hex: '#6a5340', thread: '#3e2f22', alt: '#9a8167' },
      { id: 'moss', name: 'Moss', hex: '#4d5a3c', thread: '#2c3423', alt: '#7d8a63' },
    ],
    details: [
      'Woven wool-blend tweed bonded to a rigid polycarbonate shell',
      'Leather-wrapped camera surround',
      'Every case has a unique herringbone placement',
      'Drop-tested to 1.8 metres',
    ],
    care: 'Remove lint with a clothes brush. Avoid heat and direct sunlight for long periods.',
  },
  {
    id: 'bastion', name: 'The Bastion', type: 'case', material: 'armor', style: 'armor', kind: 'rugged', magsafe: true,
    tagline: 'Dual-layer armour with air-pocket corners and a fold-out kickstand.',
    price: 1999, mrp: 3499, rating: 4.8, reviews: 1937, badge: 'Toughest',
    colors: [
      { id: 'black', name: 'Matte Black', hex: '#1d1d1f', thread: '#2c2c2e', alt: '#34363a' },
      { id: 'gunmetal', name: 'Gunmetal', hex: '#4a4d52', thread: '#2f3134', alt: '#5d6066' },
      { id: 'olive', name: 'Field Olive', hex: '#454c38', thread: '#2b3022', alt: '#596147' },
      { id: 'navy', name: 'Naval Blue', hex: '#1f2a3d', thread: '#141b28', alt: '#2c3a52' },
    ],
    details: [
      'Shock-absorbing TPU inner layer with air-pocket corners',
      'Rigid polycarbonate back plate with carbon-fibre-pattern accents',
      'Fold-out metal kickstand for landscape viewing',
      'Built-in magnet ring for MagSafe & Qi2 chargers and mounts',
      'Military-standard drop tested to 3 metres',
    ],
    care: 'Rinse with water and dry. The kickstand hinge needs no maintenance.',
  },
  {
    id: 'clarion', name: 'The Clarion', type: 'case', material: 'clear', style: 'hybrid', kind: 'clear', magsafe: true,
    tagline: 'A crystal-clear back framed by a soft-touch bumper — with a MagSafe ring.',
    price: 1599, mrp: 2799, rating: 4.7, reviews: 2541, badge: 'Bestseller',
    colors: [
      { id: 'black', name: 'Clear / Matte Black', hex: '#1c1c1e', thread: '#c9c5bd' },
      { id: 'navy', name: 'Clear / Navy', hex: '#1c2640', thread: '#c9c5bd' },
      { id: 'green', name: 'Clear / Bottle Green', hex: '#24402f', thread: '#c9a96e' },
      { id: 'frost', name: 'Frost Clear', hex: '#e9e6df', thread: '#ffffff' },
    ],
    details: [
      'Anti-yellowing clear polycarbonate back shows off your phone',
      'Flexible coloured TPU bumper absorbs impact at the edges',
      'Printed magnet ring snaps onto MagSafe & Qi2 accessories',
      'Raised camera ring and screen lip',
    ],
    care: 'Clean with water and a drop of mild soap. Dry with a microfibre cloth.',
  },
  {
    id: 'meridian', name: 'The Meridian', type: 'case', material: 'geo', style: 'shell', kind: 'slim', magsafe: true,
    tagline: 'Matte TPU with an embossed geometric pattern that grips like a good watch strap.',
    price: 999, mrp: 1999, rating: 4.6, reviews: 1322,
    colors: [
      { id: 'black', name: 'Matte Black', hex: '#1f1f21', thread: '#2c2c2e' },
      { id: 'navy', name: 'Midnight', hex: '#1d2538', thread: '#28324a' },
      { id: 'sage', name: 'Sage', hex: '#7d8a70', thread: '#6d7a60' },
      { id: 'burgundy', name: 'Burgundy', hex: '#4e1820', thread: '#5e2028' },
    ],
    details: [
      'Single-piece flexible TPU — easy on, easy off',
      'Embossed geometric back for grip without bulk',
      'Magnet ring for MagSafe & Qi2 wireless charging',
      'Fingerprint-resistant matte finish',
    ],
    care: 'Wash with mild soap and water.',
  },
  {
    id: 'slimline', name: 'The Slimline', type: 'case', material: 'matte', style: 'slim', kind: 'slim',
    tagline: 'A 0.8 mm soft-touch shell for those who would rather not carry a case at all.',
    price: 799, mrp: 1499, rating: 4.5, reviews: 864,
    colors: [
      { id: 'ivory', name: 'Ivory', hex: '#e9e2d2', thread: '#d8cfbc' },
      { id: 'stone', name: 'Stone', hex: '#a59d8f', thread: '#948c7e' },
      { id: 'forest', name: 'Forest', hex: '#22382b', thread: '#1b2e23' },
      { id: 'black', name: 'Black', hex: '#19191a', thread: '#111' },
    ],
    details: [
      'Barely 0.8 mm thin — adds almost nothing to your phone',
      'Soft-touch coating that feels like velvet',
      'Exposed buttons and a precise camera cut-out',
      'Protects against scratches and scuffs',
    ],
    care: 'Wipe with a damp cloth.',
  },
  {
    id: 'tortoise', name: 'The Tortoise', type: 'case', material: 'tortoise', style: 'shell', kind: 'slim',
    tagline: 'Hand-poured resin with the warmth of vintage spectacles.',
    price: 899, mrp: 1499, rating: 4.6, reviews: 772,
    colors: [
      { id: 'amber', name: 'Amber Tortoise', hex: '#6b3a12', thread: '#2a1406', alt: '#c58a3a' },
      { id: 'blonde', name: 'Blonde Tortoise', hex: '#b88a4a', thread: '#5c3a16', alt: '#e8c78a' },
      { id: 'dark', name: 'Havana', hex: '#2c170b', thread: '#120804', alt: '#7a4a1e' },
    ],
    details: [
      'Each pattern is poured by hand — no two cases are identical',
      'High-gloss UV-cured finish that resists yellowing',
      'Gold-tone metal button covers',
      'Shock-absorbing corners',
    ],
    care: 'Wipe with a microfibre cloth. Avoid abrasive surfaces to keep the gloss.',
  },
  {
    id: 'crystal', name: 'The Crystal', type: 'case', material: 'clear', style: 'shell', kind: 'clear',
    tagline: 'Optical-grade clarity, air-pocket corners and gilded buttons.',
    price: 699, mrp: 1199, rating: 4.5, reviews: 1563,
    colors: [
      { id: 'clear', name: 'Crystal', hex: '#ffffff', thread: '#c9a96e' },
      { id: 'smoke', name: 'Smoke', hex: '#3a3a3a', thread: '#c9a96e' },
      { id: 'champagne', name: 'Champagne', hex: '#e9d4a8', thread: '#c9a96e' },
    ],
    details: [
      'Anti-yellowing polycarbonate with a 2-year clarity guarantee',
      'Gold-tone anodised button covers',
      'Air-pocket corners for drop protection',
      'Shows off your phone’s original colour',
    ],
    care: 'Clean with water and a drop of mild soap. Dry with a microfibre cloth.',
  },
  {
    id: 'sentinel', name: 'The Sentinel', type: 'guard', material: 'glass',
    tagline: 'Edge-to-edge 9H tempered glass, installed in ten seconds with the fitting tray.',
    price: 499, mrp: 999, rating: 4.7, reviews: 2210, badge: 'Bestseller',
    colors: [{ id: 'clear', name: 'Ultra Clear', hex: '#ffffff', tint: 0 }],
    packs: [{ id: 1, label: 'Single', add: 0 }, { id: 2, label: 'Pack of 2', add: 300 }],
    details: [
      '9H hardness tempered glass, 0.33 mm thin',
      'Oleophobic coating resists fingerprints and smudges',
      'Auto-alignment fitting tray for a bubble-free fit in 10 seconds',
      'Full touch and fingerprint-sensor sensitivity',
      'Free replacement within 30 days if it cracks',
    ],
    care: 'Wipe with the included microfibre cloth. Replace if cracked to avoid shards.',
  },
  {
    id: 'veil', name: 'The Privacy Veil', type: 'guard', material: 'glass',
    tagline: 'Privacy-filter glass — your screen, for your eyes only.',
    price: 699, mrp: 1299, rating: 4.5, reviews: 934,
    colors: [{ id: 'privacy', name: 'Privacy Tint', hex: '#222222', tint: 1 }],
    packs: [{ id: 1, label: 'Single', add: 0 }, { id: 2, label: 'Pack of 2', add: 400 }],
    details: [
      '28° viewing angle — screen goes dark to anyone beside you',
      '9H hardness with reinforced edges',
      'Ideal for metros, flights and open offices',
      'Auto-alignment fitting tray included',
    ],
    care: 'Wipe with the included microfibre cloth.',
  },
  {
    id: 'matte', name: 'The Matte Glass', type: 'guard', material: 'glass',
    tagline: 'Anti-glare etched glass with a paper-like feel.',
    price: 599, mrp: 1099, rating: 4.4, reviews: 518,
    colors: [{ id: 'matte', name: 'Anti-Glare Matte', hex: '#f0f0f0', tint: 2 }],
    packs: [{ id: 1, label: 'Single', add: 0 }, { id: 2, label: 'Pack of 2', add: 350 }],
    details: [
      'Anti-glare etched surface — readable in harsh sunlight',
      'Silky matte feel, ideal for gaming',
      '9H hardness, 0.4 mm',
      'Auto-alignment fitting tray included',
    ],
    care: 'Wipe with the included microfibre cloth.',
  },
];

export const MONOGRAM_PRICE = 199;

export const COUPONS = {
  WELCOME10: { type: 'pct', value: 10, label: '10% off your first order' },
  HERITAGE: { type: 'flat', value: 250, min: 1499, label: '₹250 off on orders above ₹1,499' },
  MONOGRAM: { type: 'monogram', label: 'Complimentary monogramming' },
};

export const SAMPLE_REVIEWS = [
  { name: 'Aditi S.', city: 'Pune', rating: 5, title: 'Feels far more expensive than it is', text: 'The leather has that lovely smell and the stitching is neat. Six weeks in and it has started to darken beautifully.' },
  { name: 'Rohan M.', city: 'Bengaluru', rating: 5, title: 'Monogram is the best part', text: 'Got my initials in gold foil. Delivered in 3 days with a proper box and a dust bag. Great gift.' },
  { name: 'Farah K.', city: 'Hyderabad', rating: 4, title: 'Snug fit, great buttons', text: 'Buttons are clicky and the camera lip is generous. Only wish there were more colours for the Pixel.' },
  { name: 'Vikram R.', city: 'Gurugram', rating: 5, title: 'Survived a fall on marble', text: 'Dropped it from waist height onto marble flooring, not a scratch on the phone. Worth every rupee.' },
];

export function getProduct(id) {
  return PRODUCTS.find((p) => p.id === id);
}
