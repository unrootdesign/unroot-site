// Отзывы для внутренних страниц: те же 4, что на главной (home.quotes), в нужном порядке.
// quotes('adrian') ставит отзыв Adrian первым, остальные идут как на главной.
// extra: отзывы не с главной, у каждого свой id (аватар общий). Если id из extra стоит первым,
// другой отзыв того же человека в список не попадает.
import { home } from './home';

export type Quote = { id?: string; text: string; name: string; role: string; avatar?: string; url?: string; video?: string };
const all = home.quotes as Quote[];

// Adrian, client feedback form 2026-12-08 (Amazon A+ Content), testimonial: Yes (brain/agency/proof.md)
const extra: Quote[] = [
  {
    id: 'adrian-form',
    text: 'Adam and the team are easy to work with, with high-quality output and great collaboration. Unroot makes time for us when we have tight deadlines, and communication is excellent throughout.',
    name: 'Adrian Canoso',
    role: 'CEO and Co-Founder at Ambient Dreamie',
    avatar: 'adrian',
  },
];
const key = (q: Quote) => q.id ?? q.avatar;
const pool = [...all, ...extra];

export function quotes(...first: string[]): Quote[] {
  const head = first.map((a) => pool.find((q) => key(q) === a)).filter(Boolean) as Quote[];
  const people = new Set(head.map((q) => q.name));
  return [...head, ...all.filter((q) => !head.includes(q) && !people.has(q.name))];
}
export function quote(id: string): Quote[] {
  return pool.filter((q) => key(q) === id);
}
