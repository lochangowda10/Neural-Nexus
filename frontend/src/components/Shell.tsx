import Link from "next/link";
import { Fingerprint, BookOpen, Layers3 } from "lucide-react";
export function Header({ guide = false }: { guide?: boolean }) {
  return (
    <header>
      <div className="top wrap">
        <Link className="brand" href="/" aria-label="SatyaSeal home">
          <span className="brand-icon">
            <Fingerprint size={28} strokeWidth={1.8} />
          </span>
          SatyaSeal
        </Link>
        <nav aria-label="Main navigation">
          <Link aria-current={!guide ? "page" : undefined} href="/">
            Workspace
          </Link>
          <Link aria-current={guide ? "page" : undefined} href="/guide">
            System guide
          </Link>
        </nav>
        <a className="method-link" href="/guide#method">
          <BookOpen size={16} /> Verification method
        </a>
      </div>
    </header>
  );
}
export function Footer() {
  return (
    <footer>
      <div className="wrap foot">
        <span>
          <Fingerprint size={16} /> SatyaSeal
        </span>
        <span>
          <Layers3 size={14} /> Stateless verification
        </span>
      </div>
    </footer>
  );
}
