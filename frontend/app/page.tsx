/* eslint-disable @next/next/no-img-element */
'use client';
import Link from 'next/link';
import ThemeToggle from './components/ThemeToggle';
import { useAuth } from './context/AuthContext';

export default function Home() {
  const { user } = useAuth();
  return <main className="site-shell">
    <nav className="site-nav wrap"><Link href="/" className="brand"><span className="brand-mark">✳</span> chatkori<span className="brand-dot">.</span></Link><div className="nav-actions"><ThemeToggle />{user ? <Link className="button button-dark button-small" href="/chat">Open ChatKori <span>↗</span></Link> : <><Link className="nav-login" href="/login">Log in</Link><Link className="button button-dark button-small" href="/register">Get started <span>↗</span></Link></>}</div></nav>
    <section className="hero wrap"><div className="hero-copy"><div className="eyebrow"><span className="eyebrow-dot"/> A LITTLE CLOSER, EVERY DAY</div><h1>Good conversations<br/><em>start here.</em></h1><p>A little space for your favorite people, the everyday moments, and everything in between.</p><div className="hero-actions"><Link href={user ? '/chat' : '/register'} className="button button-dark">{user ? 'Open your chats' : 'Get started'} <span>↗</span></Link><Link href={user ? '/chat' : '/login'} className="button button-outline">{user ? 'Go to messages' : 'I already have an account'} <span>→</span></Link></div><div className="hero-note"><span>✳</span> MADE FOR THE CONVERSATIONS THAT MATTER</div></div>
    <div className="hero-art"><div className="hero-image-wrap"><img src="/chatkori-community.png" alt="Friends sharing a conversation" className="hero-image" /><div className="image-caption"><span>?</span> Better together <small>CONVERSATIONS THAT BRING US CLOSER</small></div></div></div></section>
    <section className="values wrap"><div><span className="value-icon">✺</span><h3>Come as you are.</h3><p>No perfect words needed. Just show up and say hello.</p></div><div><span className="value-icon">↗</span><h3>Keep the little things.</h3><p>Because the small moments make the best memories.</p></div><div><span className="value-icon">♡</span><h3>Feel a little closer.</h3><p>A thoughtful space for the people who feel like home.</p></div></section>
    <footer className="site-footer wrap"><span>© ChatKori · Made for connection</span><span>GOOD TO HAVE YOU HERE ✳</span></footer>
  </main>;
}
