import { icon } from './art.js';

export function Icon({ name, className, title }: { name: string; className?: string; title?: string }) {
  return <span data-icon={name} className={className} title={title} dangerouslySetInnerHTML={{ __html: icon(name) }} />;
}
