import Link from "next/link";
import { BookOpen, Fingerprint, Layers3 } from "lucide-react";

export function Header({ guide = false }: { guide?: boolean }) {
  return (
    <header className="topbar">
      <div className="top wrap">
        <Link className="brand" href="/" aria-label="SatyaSeal home">
          <span className="brand-icon">
            <Fingerprint size={20} strokeWidth={2} />
          </span>
          <span className="brand-text">
            SatyaSeal<sup>v1</sup>
          </span>
        </Link>
        <nav aria-label="Main navigation">
          <Link aria-current={!guide ? "page" : undefined} href="/">
            Workspace
          </Link>
          <Link aria-current={guide ? "page" : undefined} href="/guide">
            System guide
          </Link>
        </nav>
        <Link className="method-link" href="/guide#method">
          <BookOpen size={15} /> Verification method
        </Link>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap foot">
        <span>
          <Fingerprint size={15} /> SatyaSeal · Paper-Carried Cryptographic Forensics
        </span>
        <span>
          <Layers3 size={14} /> Stateless Ed25519 + ArUco + Ink-Mask Engine
        </span>
      </div>
    </footer>
  );
}
