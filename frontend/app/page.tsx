/* eslint-disable @next/next/no-img-element */
'use client';
import Link from 'next/link';
import ThemeToggle from './components/ThemeToggle';
import { useAuth } from './context/AuthContext';

export default function Home() {
  const { user } = useAuth();
  return <main className="site-shell home-new">
    <nav className="site-nav wrap"><Link href="/" className="brand"><span className="brand-mark">✳</span> chatkori<span className="brand-dot">.</span></Link><div className="nav-actions"><ThemeToggle />{user ? <Link className="button button-dark button-small" href="/chat">Open your chats <span>↗</span></Link> : <><Link className="nav-login" href="/login">Log in</Link><Link className="button button-dark button-small" href="/register">Join ChatKori <span>↗</span></Link></>}</div></nav>
    <section className="home-intro wrap"><div className="home-intro-copy"><div className="home-label"><span>✳</span> YOUR PEOPLE, JUST A MESSAGE AWAY</div><h1>Make room<br/>for <em>connection.</em></h1><p>Big news, little updates, and all the conversations in between. Bring your favorite people a little closer.</p><div className="hero-actions"><Link href={user ? '/chat' : '/register'} className="button button-dark">{user ? 'Go to your chats' : 'Start a conversation'} <span>↗</span></Link><Link href={user ? '/chat' : '/login'} className="home-text-link">{user ? 'Open messages' : 'Already a member? Log in'} <span>→</span></Link></div><div className="home-intro-foot"><span>✳</span><div><strong>Made for real connection</strong><small>A little hello can go a long way.</small></div></div></div><div className="home-visual"><img src="/chatkori-community.png" alt="Friends sharing a conversation"/><div className="home-visual-tag"><span>✦</span><div><strong>Better together.</strong><small>GOOD CONVERSATIONS LIVE HERE</small></div></div><div className="home-visual-stamp">SAY HELLO<br/>✳<br/>STAY CLOSE</div></div></section>
    <section className="home-features wrap"><div className="features-intro"><span>THE CHATKORI WAY / 01—03</span><h2>More than a message.</h2><p>Make space for the people and moments that matter.</p></div><div className="feature-grid"><article><span>01 / CONNECT</span><div className="feature-symbol">↗</div><h3>Find your people</h3><p>Search for a username, connect, and start a conversation.</p></article><article><span>02 / SHARE</span><div className="feature-symbol">✳</div><h3>Make it yours</h3><p>Share reactions, express yourself, and pick your favorite chat color.</p></article><article><span>03 / TOGETHER</span><div className="feature-symbol">♡</div><h3>Gather everyone</h3><p>Bring your circle together in a group conversation.</p></article></div></section>
    <footer className="site-footer wrap"><span>© ChatKori · Made for connection</span><span>GOOD TO HAVE YOU HERE ✳</span></footer>
  </main>;
}
