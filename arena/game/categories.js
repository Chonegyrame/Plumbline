// Plumbline — category taxonomy.
//
// SCOPE NOTE (matters): topic categories belong to COMMON-KNOWLEDGE mode.
// The rationality ladder should probably NOT be split by topic — its natural
// axis is the KIND OF CHAIN (arithmetic vs structural/trend, per CLAUDE.md),
// not the subject matter. A "music" question almost always fails the
// derivation rule, so topic-splitting the reasoning ladder would mostly
// produce categories that can't legally be filled.
//
// Kept deliberately BROAD and few. Every extra category multiplies the
// question bank you must author and verify — see tools/category-coverage.mjs.

export const CATEGORIES = [
  {
    id: 'earth',
    name: 'Earth & Geography',
    blurb: 'countries, cities, oceans, terrain, climate',
    tags: ['geography', 'world', 'europe', 'asia', 'africa', 'americas', 'oceans-rivers',
      'landmarks', 'climate', 'earth-system', 'mountains', 'cities', 'countries'],
  },
  {
    id: 'life',
    name: 'Life & Nature',
    blurb: 'animals, plants, ecosystems, the human body',
    tags: ['biology', 'nature', 'body', 'animals', 'plants', 'ecology', 'medicine', 'food'],
  },
  {
    id: 'science',
    name: 'Science & Technology',
    blurb: 'physics, chemistry, engineering, computing',
    tags: ['technology', 'tech', 'internet', 'physics', 'chemistry', 'engineering',
      'computing', 'energy', 'materials', 'machines'],
  },
  {
    id: 'space',
    name: 'Space & Astronomy',
    blurb: 'planets, stars, distances, spaceflight',
    tags: ['space', 'astronomy', 'planets', 'spaceflight'],
  },
  {
    id: 'history',
    name: 'History & Civilisation',
    blurb: 'events, empires, invention, the long view',
    tags: ['history', 'ancient', 'war', 'invention', 'archaeology'],
  },
  {
    id: 'society',
    name: 'Society & Economy',
    blurb: 'population, money, industry, transport, cities',
    tags: ['population', 'economy', 'industry', 'transport', 'money', 'trade',
      'politics', 'work', 'demographics'],
  },
  {
    id: 'culture',
    name: 'Culture & Arts',
    blurb: 'music, film, literature, art, language',
    tags: ['music', 'film', 'literature', 'art', 'language', 'media'],
  },
  {
    id: 'sport',
    name: 'Sport & Games',
    blurb: 'athletics, records, rules, board and video games',
    tags: ['sport', 'games', 'olympics', 'football'],
  },
];

export const CATEGORY_IDS = CATEGORIES.map((c) => c.id);
export const byId = (id) => CATEGORIES.find((c) => c.id === id) || null;

// Tag -> category, built once.
const TAG_TO_CAT = new Map();
for (const c of CATEGORIES) for (const t of c.tags) TAG_TO_CAT.set(t, c.id);

// Best-effort classification of an existing question. The bank predates this
// taxonomy, so most questions carry topical tags but no category. Returns null
// when nothing matches — those need a human pass, they are NOT silently
// bucketed (a miscategorised question in a picked category is a broken promise
// to the player).
export function classify(q) {
  if (q.category) return q.category;
  const tags = q.tags || [];
  const hits = {};
  for (const t of tags) {
    const cat = TAG_TO_CAT.get(t);
    if (cat) hits[cat] = (hits[cat] || 0) + 1;
  }
  const ranked = Object.entries(hits).sort((a, b) => b[1] - a[1]);
  if (!ranked.length) return null;
  // A tie between two categories is genuinely ambiguous — flag rather than guess.
  if (ranked.length > 1 && ranked[0][1] === ranked[1][1]) return null;
  return ranked[0][0];
}

export function categorise(questions) {
  const out = {};
  for (const id of CATEGORY_IDS) out[id] = [];
  const unclassified = [];
  for (const q of questions) {
    const c = classify(q);
    if (c && out[c]) out[c].push(q);
    else unclassified.push(q);
  }
  return { byCategory: out, unclassified };
}
