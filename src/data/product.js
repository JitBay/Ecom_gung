// Hero product configuration, bundles, size chart, fabric info, and 4 offer modules for Vela Labs
import { products } from './catalog.js';

export const product = {
  title: 'Vela Sculpt™ — T-shirt gainant ergonomique',
  subtitle: 'Compression discrète & soutien postural pour homme',
};

export const colors = [
  { id: 'noir', label: 'Noir', hex: '#1a1a1a' },
  { id: 'blanc', label: 'Blanc', hex: '#f8f8fa' },
  { id: 'gris', label: 'Gris chiné', hex: '#63666f' },
  { id: 'black-or', label: 'Black Or', hex: '#221e17' },
];

export const sizes = ['S', 'M', 'L', 'XL', '2XL'];
export const extendedSizes = ['3XL', '4XL', '5XL', '6XL', '7XL'];
export const allSizes = [...sizes, ...extendedSizes];

export function isExtendedSize(size) {
  return extendedSizes.includes(String(size || '').trim().toUpperCase());
}

export const discoveryCategories = [
  {
    handle: 'vela-sculpt-sans-manches',
    titleFr: 'Sans manches · Débardeur',
    titleEn: 'Sleeveless · Tank Top',
    badgeFr: 'Ultra discret',
    badgeEn: 'Ultra Discreet',
    defaultColor: 'noir',
    colors: [
      { id: 'noir', label: 'Noir', hex: '#1a1a1a' },
      { id: 'blanc', label: 'Blanc', hex: '#f4f4f6' },
      { id: 'gris', label: 'Gris', hex: '#72757d' },
      { id: 'black-or', label: 'Black Or', hex: '#241f17' },
    ],
    colorImages: {
      Noir: '/images/image page produit/sans-manche/1.webp',
      Blanc: '/images/image page produit/sans-manche/7.webp',
      Gris: '/images/image page produit/sans-manche/19.webp',
      'Black Or': '/images/image page produit/sans-manche/13.webp',
    },
  },
  {
    handle: 'vela-sculpt-demi-manches',
    titleFr: 'Demi-manches · Manches courtes',
    titleEn: 'Short Sleeves',
    badgeFr: 'Plus populaire',
    badgeEn: 'Most Popular',
    defaultColor: 'noir',
    colors: [
      { id: 'noir', label: 'Noir', hex: '#1a1a1a' },
      { id: 'blanc', label: 'Blanc', hex: '#f4f4f6' },
      { id: 'gris', label: 'Gris', hex: '#72757d' },
    ],
    colorImages: {
      Noir: '/images/image page produit/demi-manche/1.webp',
      Blanc: '/images/image page produit/demi-manche/7.webp',
      Gris: '/images/image page produit/demi-manche/13.webp',
    },
  },
  {
    handle: 'vela-sculpt-manches-longues',
    titleFr: 'Manches longues',
    titleEn: 'Long Sleeves',
    badgeFr: 'Maintien renforcé',
    badgeEn: 'Reinforced Support',
    defaultColor: 'noir',
    colors: [
      { id: 'noir', label: 'Noir', hex: '#1a1a1a' },
      { id: 'gris-chine', label: 'Gris chiné', hex: '#5a5d66' },
      { id: 'blanc', label: 'Blanc', hex: '#f4f4f6' },
    ],
    colorImages: {
      Noir: '/images/image page produit/longues-manches/1.webp',
      'Gris chiné': '/images/image page produit/longues-manches/7.webp',
      Blanc: '/images/image page produit/longues-manches/13.webp',
    },
  },
];

// 4 value propositions / offer modules for marketing and A/B testing
export const offerModules = [
  {
    id: 1,
    title: 'Silhouette plus nette',
    subtitle: 'Sans changer ta garde-robe',
    tagline: 'Lissage discret et immédiat',
    hook:
      'Obtiens une silhouette visuellement plus lisse sous tes T-shirts et chemises grâce à un T-shirt de compression discret, conçu pour accompagner tes tenues quotidiennes sans ajouter de couches compliquées ni bouleverser tes habitudes.',
    guaranteeBadge:
      'Essaie-le pendant 90 jours. Si tu n’es pas satisfait du confort ou du rendu, demande un remboursement conformément aux conditions de la garantie.',
    icon: 'sparkle',
  },
  {
    id: 2,
    title: 'Le confort avant tout',
    subtitle: 'Maintien doux et respirant',
    tagline: 'Conçu pour le bureau & les sorties',
    hook:
      'Profite d’un maintien ajusté qui s’intègre facilement à ta journée, au bureau comme en sortie, avec un T-shirt de compression pensé pour rester discret sous tes vêtements et t’éviter de choisir entre maintien et confort.',
    guaranteeBadge:
      'Bénéficie de 90 jours pour évaluer le confort et l’ajustement du produit. Si l’expérience ne te convient pas, tu peux demander un remboursement selon les conditions annoncées.',
    icon: 'heart',
  },
  {
    id: 3,
    title: 'Plus de confiance',
    subtitle: 'Porte tes vêtements avec assurance',
    tagline: 'Idéal sous chemises ajustées',
    hook:
      'Porte tes chemises et tes T-shirts avec davantage d’assurance grâce à une couche gainante discrète qui aide à lisser visuellement la silhouette, sans devoir renouveler ta garde-robe ni adopter une routine compliquée.',
    guaranteeBadge:
      'Tu disposes de 90 jours pour décider si le produit répond à tes attentes. Si ce n’est pas le cas, tu peux demander un remboursement selon les modalités de retour clairement communiquées lors de l’achat.',
    icon: 'shield',
  },
  {
    id: 4,
    title: 'Solution simple',
    subtitle: 'Pour ton quotidien',
    tagline: 'Enfile-le et oublie-le',
    hook:
      'Simplifie ta routine vestimentaire avec un seul T-shirt de compression conçu pour associer maintien, discrétion et facilité d’utilisation, afin de profiter d’une silhouette visuellement plus lisse sous tes vêtements, sans effort supplémentaire au quotidien.',
    guaranteeBadge:
      'Profite d’une garantie satisfait ou remboursé de 90 jours, avec des conditions transparentes concernant les retours, les frais éventuels et les modalités de remboursement.',
    icon: 'bolt',
  },
];

export const offerModulesEn = [
  {
    id: 1,
    title: 'Cleaner Silhouette',
    subtitle: 'Without changing your wardrobe',
    tagline: 'Discreet, instant smoothing',
    hook:
      'Get a visually smoother physique under your shirts and tees with discreet compression wear designed to fit seamlessly into your daily wardrobe without uncomfortable extra layers.',
    guaranteeBadge:
      'Try it for 90 days. If you are not satisfied with the fit or comfort, simply request a full refund according to our guarantee terms.',
    icon: 'sparkle',
  },
  {
    id: 2,
    title: 'Comfort Above All',
    subtitle: 'Soft, breathable support',
    tagline: 'Engineered for office & daily life',
    hook:
      'Enjoy tailored support that moves with your day—at the desk or on the move. Breathable compression designed to stay invisible so you never have to choose between support and comfort.',
    guaranteeBadge:
      'Benefit from 90 days to evaluate the comfort and fit. If the experience does not suit you, request a refund with ease.',
    icon: 'heart',
  },
  {
    id: 3,
    title: 'More Confidence',
    subtitle: 'Wear your clothes with pride',
    tagline: 'Ideal under fitted shirts',
    hook:
      'Wear fitted dress shirts and tees with effortless confidence thanks to a discreet shaping layer that slims your midsection without needing an overhaul of your closet.',
    guaranteeBadge:
      'You have 90 days to decide whether the product meets your expectations. Full refund guaranteed if you are not convinced.',
    icon: 'shield',
  },
  {
    id: 4,
    title: 'Simple Daily Solution',
    subtitle: 'For your routine',
    tagline: 'Put it on and forget it',
    hook:
      'Simplify your dressing routine with a single ergonomic base layer engineered for support, invisibility, and effortless wear every single day.',
    guaranteeBadge:
      'Backed by our 90-day money-back guarantee with straightforward return conditions and prompt refunds.',
    icon: 'bolt',
  },
];

export const benefits = [
  {
    icon: 'sparkle',
    title: 'Silhouette lissée instantanément',
    text: 'Gainage abdominal doux qui aplatit le ventre et estompe les poignées d’amour sous chemise ou T-shirt.',
    tag: 'Effet immédiat',
  },
  {
    icon: 'pulse',
    title: 'Soutien postural ergonomique',
    text: 'Structure dorsale ciblée qui invite à redresser naturellement le torse et à soulager les tensions.',
    tag: 'Confort 24h',
  },
  {
    icon: 'shield',
    title: '100% invisible sous les vêtements',
    text: 'Encolure basse et coutures ultra-plates plates imperceptibles même sous une chemise blanche ajustée.',
    tag: 'Seconde peau',
  },
  {
    icon: 'waves',
    title: 'Maille 3D micro-respirante',
    text: 'Évacuation active de l’humidité et fibres anti-odeur pour rester parfaitement au frais toute la journée.',
    tag: 'Thermorégulant',
  },
];

export const benefitsEn = [
  {
    icon: 'sparkle',
    title: 'Instantly Smoothed Silhouette',
    text: 'Gentle core compression that flattens the midsection and eliminates love handles under shirts or tees.',
    tag: 'Instant Effect',
  },
  {
    icon: 'pulse',
    title: 'Ergonomic Posture Support',
    text: 'Targeted dorsal band structure that naturally aligns your torso and relieves muscle tension.',
    tag: 'All-Day Comfort',
  },
  {
    icon: 'shield',
    title: '100% Invisible Under Clothes',
    text: 'Low-cut collar and ultra-flat bonded seams imperceptible even under a crisp white fitted shirt.',
    tag: 'Second Skin',
  },
  {
    icon: 'waves',
    title: 'Micro-Breathable 3D Mesh',
    text: 'Active moisture-wicking and anti-odor fibers keep you completely fresh and dry all day.',
    tag: 'Thermo-Regulating',
  },
];

export const stats = [
  { value: '90', unit: 'Jours', label: 'Garantie satisfait ou remboursé' },
  { value: '100', unit: '%', label: 'Discret sous vos vêtements' },
  { value: '24/48h', unit: '', label: 'Expédié avec suivi direct' },
];

export const statsEn = [
  { value: '90', unit: 'Days', label: 'Money-back guarantee' },
  { value: '100', unit: '%', label: 'Discreet under your clothes' },
  { value: '24/48h', unit: '', label: 'Dispatched with live tracking' },
];

export const bundles = [
  {
    id: 3,
    qty: 3,
    isTwoPlusOne: true,
    perUnit: '16.66',
    title: '3 for $49.98 — Buy 2, Get 1 FREE',
    subtitle: 'You save $24.99 · $16.66 each · Applied at checkout',
    price: 49.98,
    compareAt: 74.97,
    savings: 24.99,
    badge: 'Most popular',
    freeShipping: true,
    highlight: true,
  },
  {
    id: 1,
    qty: 1,
    title: '1 for $24.99',
    subtitle: 'Single tank · Free tracked US shipping',
    price: 24.99,
    badge: '',
    freeShipping: true,
  },
];

export const badges = [
  { icon: 'shield', label: 'Garantie 90 jours' },
  { icon: 'lock', label: 'Paiement sécurisé SSL' },
  { icon: 'truck', label: 'Expédition suivie 24/48h' },
];

export const badgesEn = [
  { icon: 'shield', label: '90-Day Guarantee' },
  { icon: 'lock', label: 'SSL Secure Checkout' },
  { icon: 'truck', label: '24/48h Tracked Shipping' },
];

// Men's size chart: weight (kg / lbs) & height (cm / ft-in), including extended sizes up to 7XL (Coming Soon)
export const sizeChart = [
  {
    size: 'S',
    kg: [58, 68],
    cm: [160, 172],
    chest: '88–96 cm',
    waist: '74–82 cm',
    lbs: '128–150 lbs',
    heightIn: '5\'3"–5\'8"',
    chestIn: '34.5"–38"',
    waistIn: '29"–32"',
    comingSoon: false,
  },
  {
    size: 'M',
    kg: [68, 78],
    cm: [168, 178],
    chest: '96–104 cm',
    waist: '82–90 cm',
    lbs: '150–172 lbs',
    heightIn: '5\'6"–5\'10"',
    chestIn: '38"–41"',
    waistIn: '32"–35.5"',
    comingSoon: false,
  },
  {
    size: 'L',
    kg: [78, 88],
    cm: [174, 184],
    chest: '104–112 cm',
    waist: '90–98 cm',
    lbs: '172–194 lbs',
    heightIn: '5\'8"–6\'0"',
    chestIn: '41"–44"',
    waistIn: '35.5"–38.5"',
    comingSoon: false,
  },
  {
    size: 'XL',
    kg: [88, 98],
    cm: [178, 188],
    chest: '112–120 cm',
    waist: '98–106 cm',
    lbs: '194–216 lbs',
    heightIn: '5\'10"–6\'2"',
    chestIn: '44"–47"',
    waistIn: '38.5"–41.5"',
    comingSoon: false,
  },
  {
    size: '2XL',
    kg: [98, 115],
    cm: [180, 195],
    chest: '120–128 cm',
    waist: '106–116 cm',
    lbs: '216–253 lbs',
    heightIn: '5\'11"–6\'5"',
    chestIn: '47"–50.5"',
    waistIn: '41.5"–45.5"',
    comingSoon: false,
  },
  {
    size: '3XL',
    kg: [115, 130],
    cm: [182, 198],
    chest: '128–136 cm',
    waist: '116–126 cm',
    lbs: '253–286 lbs',
    heightIn: '6\'0"–6\'6"',
    chestIn: '50.5"–53.5"',
    waistIn: '45.5"–49.5"',
    comingSoon: true,
  },
  {
    size: '4XL',
    kg: [130, 145],
    cm: [182, 200],
    chest: '136–144 cm',
    waist: '126–136 cm',
    lbs: '286–320 lbs',
    heightIn: '6\'0"–6\'7"',
    chestIn: '53.5"–56.5"',
    waistIn: '49.5"–53.5"',
    comingSoon: true,
  },
  {
    size: '5XL',
    kg: [145, 160],
    cm: [184, 202],
    chest: '144–152 cm',
    waist: '136–146 cm',
    lbs: '320–353 lbs',
    heightIn: '6\'0"–6\'8"',
    chestIn: '56.5"–60"',
    waistIn: '53.5"–57.5"',
    comingSoon: true,
  },
  {
    size: '6XL',
    kg: [160, 175],
    cm: [185, 204],
    chest: '152–160 cm',
    waist: '146–156 cm',
    lbs: '353–386 lbs',
    heightIn: '6\'1"–6\'8"',
    chestIn: '60"–63"',
    waistIn: '57.5"–61.5"',
    comingSoon: true,
  },
  {
    size: '7XL',
    kg: [175, 195],
    cm: [185, 206],
    chest: '160–168 cm',
    waist: '156–168 cm',
    lbs: '386–430 lbs',
    heightIn: '6\'1"–6\'9"',
    chestIn: '63"–66"',
    waistIn: '61.5"–66"',
    comingSoon: true,
  },
];

export const fabric = [
  ['Composition', '88% Polyamide technique micro-respirant, 12% Élasthanne ergonomique haute densité'],
  ['Technologie', 'Maille tridimensionnelle à compression graduée et maintien abdominal ciblé'],
  ['Invisibilité', 'Encolure dégagée et coutures ergonomiques plates imperceptibles sous chemise'],
  ['Thermo-régulation', 'Tissu respirant avec canaux d’évacuation de la sueur et propriétés anti-odeur'],
  ['Entretien', 'Lavage délicat en machine à 30°C. Séchage rapide à l’air libre — sans sèche-linge'],
];

export const fabricEn = [
  ['Composition', '88% High-grade technical polyamide, 12% ergonomic high-density elastane'],
  ['Technology', 'Graduated 3D knit compression with targeted abdominal support'],
  ['Invisibility', 'Deep neckline and flat ergonomic seams imperceptible under dress shirts'],
  ['Thermal Control', 'Breathable knit with sweat channels and anti-odor properties'],
  ['Care', 'Machine wash delicate at 30°C. Quick air dry — do not tumble dry'],
];

export const shipping = {
  lines: [
    'Préparation & expédition : 24 à 48 heures ouvrées',
    'Livraison aux États-Unis (USA) : 6 à 12 jours ouvrés (100% gratuite & suivie)',
    'Numéro de suivi complet en direct fourni par email dès expédition',
    'Livraison 100% gratuite et suivie sur toutes les commandes',
  ],
  returns:
    'Garantie satisfait ou remboursé de 90 jours. Vous bénéficiez de 90 jours à compter de la réception pour essayer votre T-shirt Vela Sculpt™. Si vous n’êtes pas entièrement convaincu du confort ou du maintien, notre service client organise votre retour et remboursement en toute simplicité.',
};

export const shippingEn = {
  lines: [
    'Order processing & dispatch: 24 to 48 business hours',
    'Delivery to the United States (US): 6 to 12 working days (100% Free & Tracked)',
    'Full live tracking number provided via email upon dispatch',
    '100% Free tracked shipping on all orders',
  ],
  returns:
    '90-Day Money-Back Guarantee. Take 90 days from delivery to test your Vela Sculpt™ shirt. If you are not 100% satisfied with the comfort or support, our team handles your return and full refund.',
};

export const quickFaq = [
  {
    q: 'Le T-shirt se voit-il sous une chemise blanche ou un polo ?',
    a: 'Non, c’est notre priorité numéro 1. L’encolure basse ne dépasse pas sous un premier bouton ouvert, et les coutures plates disparaissent totalement sous le tissu de vos chemises ou T-shirts.',
  },
  {
    q: 'Quelle taille dois-je choisir ?',
    a: 'Nous vous conseillons de prendre votre taille habituelle de T-shirt. Si vous êtes entre deux tailles et souhaitez une compression plus ferme, prenez la taille inférieure ; pour un confort plus décontracté, optez pour la taille supérieure.',
  },
  {
    q: 'Puis-je le porter toute la journée au travail ?',
    a: 'Absolument. La maille 3D élastique est pensée pour bouger avec vous. Elle maintient les muscles abdominaux et dorsaux sans couper la respiration ni restreindre vos mouvements.',
  },
  {
    q: 'Comment fonctionne la Garantie 90 Jours ?',
    a: 'Vous avez 90 jours complets après réception pour essayer votre produit. Si vous n’êtes pas satisfait, écrivez-nous à support@zvar-shop.com pour déclencher votre retour et remboursement.',
  },
];

export const quickFaqEn = [
  {
    q: 'Does the shirt show under a white dress shirt or polo?',
    a: 'No, that was our #1 design priority. The low neckline stays hidden even with an open collar button, and ultra-flat seams disappear completely under your shirt fabric.',
  },
  {
    q: 'What size should I choose?',
    a: 'We recommend your usual shirt size. If between sizes and seeking firmer compression, size down; for relaxed everyday comfort, size up.',
  },
  {
    q: 'Can I wear it all day at the office?',
    a: 'Absolutely. The elastic 3D knit is engineered to move with you all day without restricting your breathing or movement.',
  },
  {
    q: 'How does the 90-Day Guarantee work?',
    a: 'You have a full 90 days after delivery to test it. If you are not completely satisfied, email us at support@zvar-shop.com to arrange your return and full refund.',
  },
];
