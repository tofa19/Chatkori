'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import ThemeToggle from '../components/ThemeToggle';

type Person = { id: string; username: string; avatar: string | null };
type Message = { id: string; conversationId: string; senderId: string; content: string; createdAt: string };
type FriendRequest = { id: string; direction: 'sent' | 'received'; user: Person };
type Conversation = { id: string; user: Person; lastMessage: Message | null; createdAt: string };
const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export default function ChatPage() {
  const { user, logout } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [notice, setNotice] = useState('');
  const [requestBusy, setRequestBusy] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Person[]>([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [connected, setConnected] = useState(false);
  const [sending, setSending] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const active = conversations.find(c => c.id === activeId);
  const loadConversations = useCallback(async () => setConversations(await apiFetch<Conversation[]>('/chat/conversations')), []);
  const loadRequests = useCallback(async () => setRequests(await apiFetch<FriendRequest[]>('/chat/requests')), []);
  const loadMessages = useCallback(async (id: string) => {
    const data = await apiFetch<Message[]>(`/chat/conversations/${encodeURIComponent(id)}/messages`);
    setMessages(data);
  }, []);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);
  useEffect(() => {
    if (!user) return;
    let stopped = false;
    const controller = new AbortController();
    let retry: ReturnType<typeof setTimeout> | undefined;
    async function connect() {
      try {
        const token = localStorage.getItem('chatkori_token');
        const response = await fetch(`${baseUrl}/chat/events`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal });
        if (!response.ok || !response.body) throw new Error('Connection unavailable');
        if (stopped) return;
        setConnected(true);
        await Promise.all([loadConversations(), loadRequests()]);
        if (activeId) await loadMessages(activeId);
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        while (!stopped) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
          let boundary;
          while ((boundary = buffer.indexOf('\n\n')) !== -1) {
            const event = buffer.slice(0, boundary); buffer = buffer.slice(boundary + 2);
            const line = event.split('\n').find(item => item.startsWith('data:'));
            if (!line) continue;
            try {
              const payload = JSON.parse(line.slice(5)) as { conversationId?: string; changed?: boolean };
              if (payload.changed) {
                void loadRequests().catch(() => setError('Could not update requests.'));
                void loadConversations().catch(() => setError('Could not update conversations.'));
                if (payload.conversationId && payload.conversationId === activeId) void loadMessages(payload.conversationId).catch(() => setError('Could not update messages.'));
              }
            } catch { /* Ignore malformed events; reconnect resynchronizes data. */ }
          }
        }
      } catch { if (!stopped) setConnected(false); }
      if (!stopped) { setConnected(false); retry = setTimeout(connect, 2000); }
    }
    void connect();
    return () => { stopped = true; controller.abort(); if (retry) clearTimeout(retry); };
  }, [user, activeId, loadConversations, loadMessages, loadRequests]);
  useEffect(() => {
    if (query.trim().length < 2) return;
    let current = true;
    const timeout = setTimeout(() => {
      void apiFetch<Person[]>(`/chat/users?q=${encodeURIComponent(query.trim())}`).then(data => { if (current) setResults(data); }).catch(() => { if (current) setError('Could not search users.'); });
    }, 250);
    return () => { current = false; clearTimeout(timeout); };
  }, [query]);
  async function requestPerson(person: Person) {
    const existing = conversations.find(c => c.user.id === person.id);
    if (existing) { setActiveId(existing.id); setQuery(''); return; }
    if (requestBusy) return;
    setError(''); setNotice(''); setRequestBusy(person.id);
    try {
      await apiFetch('/chat/requests', { method: 'POST', body: { userId: person.id } });
      await loadRequests(); setQuery(''); setResults([]); setNotice(`Request sent to ${person.username}. You can chat once they accept.`);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not send request.'); }
    finally { setRequestBusy(null); }
  }
  async function answerRequest(request: FriendRequest, accept: boolean) {
    if (requestBusy) return;
    setError(''); setNotice(''); setRequestBusy(`${request.id}:${accept ? 'accept' : 'decline'}`);
    try {
      const result = await apiFetch<{ conversationId: string | null }>(`/chat/requests/${encodeURIComponent(request.id)}/${accept ? 'accept' : 'decline'}`, { method: 'POST' });
      await Promise.all([loadRequests(), loadConversations()]);
      if (result.conversationId) { setActiveId(result.conversationId); setMessages([]); }
      setNotice(accept ? `Request accepted! You can now chat with ${request.user.username}.` : `Request from ${request.user.username} declined.`);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not update request.'); }
    finally { setRequestBusy(null); }
  }
  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!activeId || !text.trim() || sending) return;
    setSending(true); setError('');
    try {
      await apiFetch<Message>(`/chat/conversations/${encodeURIComponent(activeId)}/messages`, { method: 'POST', body: { content: text } });
      setText(''); await Promise.all([loadMessages(activeId), loadConversations()]);
    } catch (err) { setError(err instanceof Error ? err.message : 'Message could not be sent.'); }
    finally { setSending(false); }
  }
  return <main className="app-shell"><aside className="app-sidebar"><Link href="/" className="brand"><span className="brand-mark">✳</span> chatkori<span className="brand-dot">.</span></Link><div className="sidebar-section"><div className="sidebar-label">YOUR SPACE</div><div className="sidebar-active">◉ <span>Messages</span><span className="sidebar-arrow">↗</span></div></div><div className="sidebar-bottom"><ThemeToggle/><button className="logout-button" onClick={logout}>↪ &nbsp; Log out</button><div className="profile"><div className="avatar peach">{user?.username?.charAt(0).toUpperCase()}</div><div><strong>{user?.username}</strong><small>{user?.email}</small></div></div></div></aside>
  <section className="chat-layout"><div className="chat-list"><div className="chat-list-heading"><div><span className="app-overline">YOUR LITTLE CORNER</span><h1>Messages<span>.</span></h1></div><span className={connected ? 'live-indicator' : 'live-indicator offline'} title={connected ? 'Live updates connected' : 'Reconnecting'}>●</span></div><label className="search-label"><span className="sr-only">Find a user by username</span><input value={query} onChange={e => { setQuery(e.target.value); setResults([]); }} placeholder="Find someone by username" /></label>
  {!active && <div className="request-feedback" aria-live="polite">{notice && <div className="chat-notice" role="status"><span>✓ &nbsp;{notice}</span><button onClick={() => setNotice('')} aria-label="Dismiss notice">×</button></div>}{error && <div className="chat-error" role="alert"><span>{error}</span><button onClick={() => setError('')} aria-label="Dismiss error">×</button></div>}</div>}
  {query.trim().length >= 2 ? <div className="chat-list-body"><div className="sidebar-label">PEOPLE</div>{results.length ? results.map(person => {
    const conversation = conversations.find(c => c.user.id === person.id);
    const pending = requests.find(r => r.user.id === person.id);
    return <div key={person.id} className="person-result"><span className="avatar peach">{person.username.charAt(0).toUpperCase()}</span><div className="person-details"><strong>{person.username}</strong><small>{conversation ? 'Already connected' : pending?.direction === 'sent' ? 'Waiting for their response' : pending?.direction === 'received' ? 'They sent you a request' : 'Connect to start chatting'}</small></div>{conversation ? <button className="person-action" onClick={() => void requestPerson(person)}>Open chat</button> : pending?.direction === 'received' ? <button className="person-action" onClick={() => setQuery('')}>Review request</button> : pending ? <span className="request-badge sent">Request sent ✓</span> : <button className="person-action" disabled={!!requestBusy} onClick={() => void requestPerson(person)}>{requestBusy === person.id ? 'Sending…' : 'Send request'}</button>}</div>;
  }) : <p className="list-hint">No matching people yet.</p>}</div> : <div className="chat-list-body">{requests.length > 0 && <div className="request-section"><div className="request-heading"><span>MEMBER REQUESTS</span><span className="request-count">{requests.length}</span></div>{requests.map(request => <div key={request.id} className="request-card"><span className="avatar peach">{request.user.username.charAt(0).toUpperCase()}</span><div className="request-info"><strong>{request.user.username}</strong><span className={`request-badge ${request.direction === 'received' ? 'received' : 'sent'}`}>{request.direction === 'received' ? '↓ Incoming request' : '✓ Request sent'}</span><small>{request.direction === 'received' ? 'Accept to start chatting.' : 'Waiting for them to accept.'}</small>{request.direction === 'received' && <div className="request-actions"><button disabled={!!requestBusy} onClick={() => void answerRequest(request, true)}>{requestBusy === `${request.id}:accept` ? 'Accepting…' : 'Accept request'}</button><button disabled={!!requestBusy} onClick={() => void answerRequest(request, false)}>{requestBusy === `${request.id}:decline` ? 'Declining…' : 'Decline'}</button></div>}</div></div>)}</div>}<div className="sidebar-label">YOUR CONVERSATIONS</div>{conversations.length ? conversations.map(c => <button key={c.id} onClick={() => { setMessages([]); setActiveId(c.id); }} className={`conversation-row ${activeId === c.id ? 'selected' : ''}`}><span className="avatar peach">{c.user.username.charAt(0).toUpperCase()}</span><span className="conversation-info"><strong>{c.user.username}</strong><small>{c.lastMessage ? (c.lastMessage.senderId === user?.id ? `You: ${c.lastMessage.content}` : c.lastMessage.content) : 'Say hello!'}</small></span></button>) : <p className="list-hint">No conversations yet. Search for a username and send a request.</p>}</div>}</div>
  <div className="chat-panel">{active && notice && <div className="chat-notice" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notice">×</button></div>}{active && error && <div className="chat-error" role="alert">{error}<button onClick={() => setError('')} aria-label="Dismiss error">×</button></div>}{active ? <><header className="conversation-header"><span className="avatar peach">{active.user.username.charAt(0).toUpperCase()}</span><div><strong>{active.user.username}</strong><small>{connected ? 'Connected' : 'Reconnecting…'}</small></div><button className="mobile-back" onClick={() => setActiveId(null)}>← Back</button></header><div className="message-list" aria-label="Messages">{messages.length === 0 && <div className="message-empty">This is the beginning of your conversation. Say hello ✳</div>}{messages.map(message => <div className={`message-item ${message.senderId === user?.id ? 'mine' : ''}`} key={message.id}><div className="message-bubble">{message.content}</div><time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time></div>)}<div ref={end}/></div><form className="message-form" onSubmit={send}><label className="sr-only" htmlFor="message">Your message</label><input id="message" maxLength={4000} value={text} onChange={e => setText(e.target.value)} placeholder="Write a little something…"/><button className="button button-dark" disabled={sending || !text.trim()}>{sending ? 'Sending…' : 'Send ↗'}</button></form></> : <div className="empty-chat"><div className="empty-illustration"><span className="empty-spark">✳</span><div className="empty-bubble one">Hello there <span>♡</span></div><div className="empty-bubble two">Good to see you! <span>↗</span></div></div><div className="eyebrow"><span className="eyebrow-dot"/> A LITTLE CLOSER</div><h2>Good to have you here, <em>{user?.username}.</em></h2><p>Find someone by their username and send a request, or open an existing conversation.</p></div>}</div></section></main>;
}
