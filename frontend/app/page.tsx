'use client';
import Link from 'next/link';
import ThemeToggle from './components/ThemeToggle';
import { useAuth } from './context/AuthContext';

export default function Home() {
  const { user } = useAuth();
  return <main className="site-shell">
    <nav className="site-nav wrap"><Link href="/" className="brand"><span className="brand-mark">✳</span> chatkori<span className="brand-dot">.</span></Link><div className="nav-actions"><ThemeToggle />{user ? <Link className="button button-dark button-small" href="/chat">Open ChatKori <span>↗</span></Link> : <><Link className="nav-login" href="/login">Log in</Link><Link className="button button-dark button-small" href="/register">Get started <span>↗</span></Link></>}</div></nav>
    <section className="hero wrap"><div className="hero-copy"><div className="eyebrow"><span className="eyebrow-dot"/> A LITTLE CLOSER, EVERY DAY</div><h1>Good conversations<br/><em>start here.</em></h1><p>A little space for your favorite people, the everyday moments, and everything in between.</p><div className="hero-actions"><Link href={user ? '/chat' : '/register'} className="button button-dark">{user ? 'Open your chats' : 'Get started'} <span>↗</span></Link><Link href={user ? '/chat' : '/login'} className="button button-outline">{user ? 'Go to messages' : 'I already have an account'} <span>→</span></Link></div><div className="hero-note"><span>✳</span> MADE FOR THE CONVERSATIONS THAT MATTER</div></div>
    <div className="hero-art" aria-label="Illustration of a friendly conversation"><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><span className="art-spark spark-one">✳</span><span className="art-spark spark-two">✦</span><div className="floating-note note-one">✦ &nbsp; stay close</div><div className="chat-card"><div className="card-top"><div className="avatar peach">M</div><div><strong>Maya</strong><small><i/> Here with you</small></div><span className="card-dots">···</span></div><div className="card-day">A LITTLE MOMENT</div><div className="bubble bubble-in">Hey! Just checking in ☀️</div><div className="bubble bubble-out">You always know when to say hi 💚</div><div className="bubble bubble-in">That’s what friends are for.</div><div className="card-input">Write a little something... <span>↗</span></div></div><div className="floating-note note-two"><span>♡</span> &nbsp; the good stuff</div></div></section>
    <section className="values wrap"><div><span className="value-icon">✺</span><h3>Come as you are.</h3><p>No perfect words needed. Just show up and say hello.</p></div><div><span className="value-icon">↗</span><h3>Keep the little things.</h3><p>Because the small moments make the best memories.</p></div><div><span className="value-icon">♡</span><h3>Feel a little closer.</h3><p>A thoughtful space for the people who feel like home.</p></div></section>
    <footer className="site-footer wrap"><span>© ChatKori · Made for connection</span><span>GOOD TO HAVE YOU HERE ✳</span></footer>
  </main>;
}
