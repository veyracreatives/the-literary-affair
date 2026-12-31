export type Journal = 'tla' | 'wt';

export interface Category {
  name: string;
  slug: string;
  journal: Journal;
  blurb: string;
}

export const CATEGORIES = [
  { name: 'Poetry', slug: 'poetry', journal: 'tla', blurb: 'Short verse on memory, love, loss and the quiet in between.' },
  { name: 'Musings', slug: 'musings', journal: 'tla', blurb: 'Essays and reflections on creativity, culture and everyday life.' },
  { name: 'Books', slug: 'books', journal: 'tla', blurb: 'Reading lists, reviews and why stories still matter.' },
  { name: 'Fiction', slug: 'fiction', journal: 'tla', blurb: 'Flash fiction and small stories.' },
  { name: 'Pop Culture', slug: 'pop-culture', journal: 'tla', blurb: 'Films, shows and the stories they tell about us.' },
  { name: 'Blogging', slug: 'blogging', journal: 'tla', blurb: 'Notes on writing online and the communities around it.' },
  { name: 'Awareness & Advocacy', slug: 'awareness-advocacy', journal: 'wt', blurb: 'Myths, facts and honest conversations about disability.' },
  { name: 'Life on Wheels', slug: 'life-on-wheels', journal: 'wt', blurb: 'Everyday life as a wheelchair user, with Ajay.' },
  { name: 'Travel & Accessibility', slug: 'travel-accessibility', journal: 'wt', blurb: 'Where we go, and how accessible it really is.' },
] as const satisfies readonly Category[];

export type CategoryName = (typeof CATEGORIES)[number]['name'];

export const CATEGORY_NAMES = CATEGORIES.map((c) => c.name) as [CategoryName, ...CategoryName[]];

export function categoryByName(name: string): Category {
  const found = CATEGORIES.find((c) => c.name === name);
  if (!found) throw new Error(`Unknown category: ${name}`);
  return found;
}
