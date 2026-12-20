import { SOCIAL_LINKS } from '@/lib/social';

/** The social profile links, each opening a new tab and saying so in its accessible name. */
export default function SocialLinks({ className }: { className?: string }) {
  return (
    <ul className={className}>
      {SOCIAL_LINKS.map((item) => (
        <li key={item.href}>
          <a href={item.href} target="_blank" rel="noopener noreferrer" aria-label={`${item.label} (opens in a new tab)`}>
            {item.label}
          </a>
        </li>
      ))}
    </ul>
  );
}
