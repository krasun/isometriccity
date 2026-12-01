/**
 * The posts under src/pages/blog/ (frontmatter: PostMeta). Its own module: importing it pulls in every post and
 * its layout (with the text pages' CSS), so the map pages never import it.
 */
export interface PostMeta {
  title: string;
  description: string;
  date: string;
  author: string;
  /** cover image under /blog/, 1200+ px wide */
  image: string;
  imageAlt: string;
  /** set for a post about one city */
  city?: string;
}
export interface Post extends PostMeta { url: string }

/** every post under src/pages/blog/, newest first */
export function posts(): Post[] {
  const files = import.meta.glob<{ frontmatter: PostMeta; url: string }>("./pages/blog/*.md", { eager: true });
  return Object.values(files).map((f) => ({ ...f.frontmatter, url: f.url! }))
    .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
}
