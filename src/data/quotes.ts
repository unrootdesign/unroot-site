// Отзывы для внутренних страниц: те же 4, что на главной (home.quotes), в нужном порядке.
// quotes('adrian') ставит отзыв Adrian первым, остальные идут как на главной.
import { home } from './home';

export type Quote = { text: string; name: string; role: string; avatar?: string; url?: string; video?: string };
const all = home.quotes as Quote[];

export function quotes(...first: string[]): Quote[] {
  const head = first.map((a) => all.find((q) => q.avatar === a)).filter(Boolean) as Quote[];
  return [...head, ...all.filter((q) => !head.includes(q))];
}
export function quote(avatar: string): Quote[] {
  return all.filter((q) => q.avatar === avatar);
}
