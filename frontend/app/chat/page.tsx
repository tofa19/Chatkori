'use client';
import ChatIcon from '../components/ChatIcon';
import EmojiPicker from 'emoji-picker-react';
import Link from 'next/link';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import ThemeToggle from '../components/ThemeToggle';

type Person = { id: string; username: string; avatar: string | null; role?: string };
type Profile = Person & { bio: string | null };
type Message = { id: string; conversationId: string; senderId: string; content: string; createdAt: string; sender: { id: string; username: string }; reactions: { userId: string; emoji: string }[]; replyTo: { id: string; content: string; sender: { username: string } } | null };
type FriendRequest = { id: string; direction: 'sent' | 'received'; user: Person };
type Conversation = { id: string; type: 'direct' | 'group'; name: string | null; user: Person; members: Person[]; role: string; online: boolean; pinned: boolean; theme: string; highlight: { id: string; content: string; sender: { username: string } } | null; unreadCount: number; lastMessage: Message | null; otherReadAt: string | null };
const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
const reactions = ['❤️', '😂', '👍', '😮', '🎉'];

export default function ChatPage() {
  const { user, logout } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [contacts, setContacts] = useState<Person[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'unread' | 'groups'>('all');
  const [firstUnreadId, setFirstUnreadId] = useState<string | undefined>();
  const unreadEntry = useRef<{ id: string; count: number; resolved: boolean } | null>(null);
  const unreadJumped = useRef(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pattern, setPattern] = useState('plain');
  const [previewPattern, setPreviewPattern] = useState('plain');
  const [largeText, setLargeText] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [results, setResults] = useState<Person[]>([]);
  const [messageSearch, setMessageSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [text, setText] = useState('');
  const [emojiTarget, setEmojiTarget] = useState<'composer' | Message | null>(null);
  const [reactionMenuId, setReactionMenuId] = useState<string | null>(null);
  const shouldFollowMessages = useRef(true);
  const messageInput = useRef<HTMLTextAreaElement>(null);
  const [reply, setReply] = useState<Message | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState('');
  const [typing, setTyping] = useState('');
  const [groupOpen, setGroupOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [mentionOpen, setMentionOpen] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileBio, setProfileBio] = useState('');
  const [profileAvatar, setProfileAvatar] = useState('');
  const [myAvatar, setMyAvatar] = useState<string | null>(null);
  const [groupName, setGroupName] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [notifications, setNotifications] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const readMessage = useRef('');
  const activeRef = useRef<string | null>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingSent = useRef(0);
  const active = conversations.find(c => c.id === activeId);
  const title = (c: Conversation) => c.type === 'group' ? c.name || 'Group chat' : c.user.username;
  const loadConversations = useCallback(async () => setConversations(await apiFetch<Conversation[]>('/chat/conversations')), []);
  const loadRequests = useCallback(async () => setRequests(await apiFetch<FriendRequest[]>('/chat/requests')), []);
  const loadContacts = useCallback(async () => setContacts(await apiFetch<Person[]>('/chat/contacts')), []);
  const loadMessages = useCallback(async (id: string) => {
    const data = await apiFetch<Message[]>(`/chat/conversations/${encodeURIComponent(id)}/messages`);
    if (activeRef.current !== id) return;
    if (unreadEntry.current?.id === id && !unreadEntry.current.resolved) {
      const incoming = data.filter(message => message.senderId !== user?.id);
      const count = unreadEntry.current.count;
      setFirstUnreadId(count ? incoming[Math.max(0, incoming.length - count)]?.id : undefined);
      unreadEntry.current.resolved = true;
    }
    setMessages(data);
    const last = data[data.length - 1];
    if (last && last.id !== readMessage.current) {
      try {
        await apiFetch(`/chat/conversations/${encodeURIComponent(id)}/read`, { method: 'POST' });
        readMessage.current = last.id;
      } catch {
        setError('Messages loaded, but read receipts are unavailable. Check the backend deployment.');
      }
    }
  }, [user?.id]);
  useEffect(() => { activeRef.current = activeId; readMessage.current = ''; }, [activeId]);
  useEffect(() => { if (searchOpen) document.getElementById('message-search')?.focus(); }, [searchOpen]);
  useEffect(() => {
    try {
      // Drafts are scoped to the signed-in account and conversation on this device.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setText(activeId && user ? localStorage.getItem(`chatkori_draft_${user.id}_${activeId}`) || '' : '');
    } catch { setText(''); }
  }, [activeId, user]);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPattern(localStorage.getItem('chatkori_pattern') || 'plain');
      setLargeText(localStorage.getItem('chatkori_large_text') === 'true');
      setReduceMotion(localStorage.getItem('chatkori_reduce_motion') === 'true');
    } catch { /* Browser storage is optional. */ }
  }, []);
  useEffect(() => { if (!messages.length) return; const marker = document.querySelector('[data-unread-divider]'); if (marker && !unreadJumped.current) { unreadJumped.current = true; marker.scrollIntoView({ block: 'center' }); } else if (shouldFollowMessages.current) { end.current?.scrollIntoView({ block: 'end' }); } }, [messages.length, firstUnreadId]);
  useEffect(() => {
    if (!user) return;
    async function refresh() {
      const results = await Promise.allSettled([loadConversations(), loadRequests(), loadContacts()]);
      if (results.some(result => result.status === 'rejected')) {
        setError('Some chat data is unavailable. Check that the backend is running the latest deployment.');
      }
    }
    void refresh();
  }, [user, loadConversations, loadRequests, loadContacts]);
  useEffect(() => {
    if (!activeId) return;
    async function refreshMessages(id: string) {
      try { await loadMessages(id); }
      catch { setError('Could not load messages. Check the backend connection.'); }
    }
    void refreshMessages(activeId);
  }, [activeId, loadMessages]);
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
        void loadConversations().catch(() => setError('Could not update conversations.'));
        void loadRequests().catch(() => setError('Could not update requests.'));
        void loadContacts().catch(() => setError('Could not load contacts. Check that the backend has the latest deployment.'));
        if (activeId) void loadMessages(activeId).catch(() => setError('Could not load messages.'));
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
              const payload = JSON.parse(line.slice(5)) as { conversationId?: string; changed?: boolean; typing?: { username: string } };
              if (payload.typing && payload.conversationId === activeId) {
                setTyping(`${payload.typing.username} is typing…`);
                if (typingTimer.current) clearTimeout(typingTimer.current);
                typingTimer.current = setTimeout(() => setTyping(''), 3000);
              }
              if (payload.changed) {
                void loadRequests().catch(() => setError('Could not update requests.'));
                void loadConversations().catch(() => setError('Could not update conversations.'));
                void loadContacts().catch(() => {});
                if (payload.conversationId && payload.conversationId === activeId) void loadMessages(payload.conversationId).catch(() => setError('Could not update messages.'));
              }
            } catch { /* Reconnection resynchronizes data. */ }
          }
        }
      } catch { if (!stopped) setConnected(false); }
      if (!stopped) { setConnected(false); retry = setTimeout(connect, 2000); }
    }
    void connect();
    return () => { stopped = true; controller.abort(); if (retry) clearTimeout(retry); if (typingTimer.current) clearTimeout(typingTimer.current); };
  }, [user, activeId, loadConversations, loadMessages, loadRequests, loadContacts]);
  useEffect(() => {
    if (query.trim().length < 2) return;
    let current = true;
    const timeout = setTimeout(() => { void apiFetch<Person[]>(`/chat/users?q=${encodeURIComponent(query.trim())}`).then(data => { if (current) setResults(data); }).catch(() => { if (current) setError('Could not search users.'); }); }, 250);
    return () => { current = false; clearTimeout(timeout); };
  }, [query]);
  async function requestPerson(person: Person) {
    const existing = conversations.find(c => c.type === 'direct' && c.user.id === person.id);
    if (existing) { if (existing.id !== activeId) { setMessages([]); setReactionMenuId(null); shouldFollowMessages.current = true; unreadEntry.current = { id: existing.id, count: existing.unreadCount, resolved: false }; unreadJumped.current = false; setFirstUnreadId(undefined); setActiveId(existing.id); } setQuery(''); return; }
    if (busy) return;
    setError(''); setNotice(''); setBusy(person.id);
    try { await apiFetch('/chat/requests', { method: 'POST', body: { userId: person.id } }); await loadRequests(); setQuery(''); setResults([]); setNotice(`Request sent to ${person.username}. You can chat once they accept.`); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not send request.'); }
    finally { setBusy(''); }
  }
  async function answerRequest(request: FriendRequest, accept: boolean) {
    if (busy) return; setError(''); setNotice(''); setBusy(`${request.id}:${accept ? 'accept' : 'decline'}`);
    try { const result = await apiFetch<{ conversationId: string | null }>(`/chat/requests/${encodeURIComponent(request.id)}/${accept ? 'accept' : 'decline'}`, { method: 'POST' }); await Promise.all([loadRequests(), loadConversations(), loadContacts()]); if (result.conversationId) { setActiveId(result.conversationId); setMessages([]); } setNotice(accept ? `Request accepted! You can now chat with ${request.user.username}.` : `Request from ${request.user.username} declined.`); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not update request.'); }
    finally { setBusy(''); }
  }
  async function createGroup(e: React.FormEvent) {
    e.preventDefault(); if (!groupName.trim() || !selected.length || busy) return; setBusy('group'); setError('');
    try { const group = await apiFetch<{ id: string }>('/chat/groups', { method: 'POST', body: { name: groupName, memberIds: selected } }); await loadConversations(); setActiveId(group.id); setMessages([]); setGroupOpen(false); setGroupName(''); setSelected([]); setNotice('Your group is ready. Say hello!'); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not create group.'); }
    finally { setBusy(''); }
  }
  async function addMember(person: Person) {
    if (!activeId || busy) return; setBusy(person.id); setError('');
    try { await apiFetch(`/chat/groups/${encodeURIComponent(activeId)}/members`, { method: 'POST', body: { userId: person.id } }); await loadConversations(); setNotice(`${person.username} joined the group.`); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not add member.'); }
    finally { setBusy(''); }
  }
  async function removeMember(person: Person) {
    if (!activeId || busy || !window.confirm(`Remove ${person.username} from this group?`)) return;
    setBusy(person.id); setError('');
    try { await apiFetch(`/chat/groups/${encodeURIComponent(activeId)}/remove`, { method: 'POST', body: { userId: person.id } }); await loadConversations(); setNotice(`${person.username} was removed from the group.`); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not remove member.'); }
    finally { setBusy(''); }
  }
  async function openProfile(id: string) {
    try { const data = await apiFetch<Profile>(`/chat/profile/${encodeURIComponent(id)}`); setProfile(data); setProfileBio(data.bio || ''); setProfileAvatar(data.avatar || ''); }
    catch { setError('Could not load profile.'); }
  }
  async function saveProfile(e: React.FormEvent) {
    e.preventDefault(); setBusy('profile');
    try { const data = await apiFetch<Profile>('/chat/profile', { method: 'PATCH', body: { bio: profileBio, avatar: profileAvatar } }); setProfile(data); setMyAvatar(data.avatar || ''); setNotice('Your profile was updated.'); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not update profile.'); }
    finally { setBusy(''); }
  }
  async function leaveGroup() {
    if (!activeId || busy || !window.confirm('Leave this group? An admin can add you again.')) return; setBusy('leave'); setError('');
    try { await apiFetch(`/chat/groups/${encodeURIComponent(activeId)}/leave`, { method: 'POST' }); setActiveId(null); setMessages([]); setManageOpen(false); await loadConversations(); setNotice('You left the group.'); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not leave group.'); }
    finally { setBusy(''); }
  }
  async function send(e: React.FormEvent) {
    e.preventDefault(); if (!activeId || !text.trim() || busy) return; const sentText = text; setBusy('send'); setError('');
    try { await apiFetch(`/chat/conversations/${encodeURIComponent(activeId)}/messages`, { method: 'POST', body: { content: sentText, ...(reply ? { replyToId: reply.id } : {}) } }); try { if (user) { const key = `chatkori_draft_${user.id}_${activeId}`; if (localStorage.getItem(key) === sentText) localStorage.removeItem(key); } } catch { /* Storage may be unavailable. */ } if (activeRef.current === activeId) { setText(current => current === sentText ? '' : current); setReply(null); } await Promise.all([loadMessages(activeId), loadConversations()]); }
    catch (err) { setError(err instanceof Error ? err.message : 'Message could not be sent.'); }
    finally { setBusy(''); }
  }
  async function react(message: Message, emoji: string) {
    if (!activeId) return;
    try { await apiFetch(`/chat/conversations/${encodeURIComponent(activeId)}/messages/${encodeURIComponent(message.id)}/reactions`, { method: 'POST', body: { emoji } }); await loadMessages(activeId); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not react.'); }
  }
  async function changeTheme(theme: string) {
    if (!activeId) return;
    try { await apiFetch(`/chat/conversations/${encodeURIComponent(activeId)}/theme`, { method: 'POST', body: { theme } }); await loadConversations(); }
    catch { setError('Could not change conversation color.'); }
  }
  async function copyMessage(content: string) {
    try { await navigator.clipboard.writeText(content); setNotice('Message copied to your clipboard.'); }
    catch { setError('Could not copy the message. Please try again.'); }
  }
  function changeText(value: string) {
    setText(value);
    try { if (activeId && user) { const key = `chatkori_draft_${user.id}_${activeId}`; if (value) localStorage.setItem(key, value); else localStorage.removeItem(key); } } catch { /* Storage may be unavailable. */ }
    // This runs in input and picker event handlers, not during rendering.
    // eslint-disable-next-line react-hooks/purity
    if (activeId && value.trim() && Date.now() - lastTypingSent.current > 2500) { lastTypingSent.current = Date.now(); void apiFetch(`/chat/conversations/${encodeURIComponent(activeId)}/typing`, { method: 'POST' }).catch(() => {}); }
  }
  async function enableNotifications() {
    if (!('Notification' in window)) { setError('Browser notifications are not supported here.'); return; }
    const permission = await Notification.requestPermission(); setNotifications(permission === 'granted');
    setNotice(permission === 'granted' ? 'Notifications enabled while this tab is open.' : 'Notifications were not enabled.');
  }
  const previousUnread = useRef<number | null>(null);
  useEffect(() => {
    const count = conversations.reduce((sum, c) => sum + c.unreadCount, 0);
    if (notifications && previousUnread.current !== null && count > previousUnread.current && document.hidden && Notification.permission === 'granted') new Notification('ChatKori', { body: 'You have a new message.' });
    previousUnread.current = count;
  }, [conversations, notifications]);
  const shown = messages.filter(m => m.content.toLowerCase().includes(messageSearch.toLowerCase()));
  const filteredConversations = conversations.filter(c => filter === 'all' || (filter === 'unread' ? c.unreadCount > 0 : c.type === 'group'));
  function dayLabel(value: string) {
    const date = new Date(value); const today = new Date(); const yesterday = new Date(); yesterday.setDate(today.getDate() - 1);
    if (date.toDateString() === today.toDateString()) return 'Today';
    if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric' });
  }
  return <main className={`app-shell ${largeText ? 'large-text' : ''} ${reduceMotion ? 'reduce-motion' : ''}`}><aside className="app-sidebar"><Link href="/" className="brand"><span className="brand-mark">✳</span> chatkori<span className="brand-dot">.</span></Link><div className="sidebar-section"><div className="sidebar-label">YOUR SPACE</div><div className="sidebar-active"><ChatIcon name="chat"/> <span>Messages</span><span className="sidebar-arrow">↗</span></div></div><div className="sidebar-bottom"><ThemeToggle/><button className="logout-button" aria-label={notifications ? 'Notifications on' : 'Enable notifications'} onClick={() => void enableNotifications()}><ChatIcon name={notifications ? 'check' : 'bell'}/><span>{notifications ? 'Notifications on' : 'Enable notifications'}</span></button><details className="profile-menu"><summary className="profile profile-button" aria-label="Open profile menu"><div className="avatar peach">{myAvatar ?? (user?.avatar || user?.username?.charAt(0).toUpperCase())}</div><div><strong>{user?.username}</strong><small>Account menu &#9662;</small></div></summary><div className="profile-menu-popover"><div className="profile-menu-heading"><strong>{user?.username}</strong><small>Your ChatKori account</small></div><button type="button" onClick={e => { e.currentTarget.closest('details')?.removeAttribute('open'); if (user) void openProfile(user.id); }}><ChatIcon name="profile"/> View profile</button><button type="button" onClick={e => { e.currentTarget.closest('details')?.removeAttribute('open'); setPreviewPattern(pattern); setSettingsOpen(true); }}><ChatIcon name="sparkle"/> Appearance & accessibility</button><button type="button" className="profile-logout" onClick={logout}><ChatIcon name="logout"/> Log out</button></div></details></div></aside>
  <section className="chat-layout"><div className="chat-list"><div className="chat-list-heading"><div><span className="app-overline">YOUR LITTLE CORNER</span><h1>Messages<span>.</span></h1></div><div className="list-heading-actions"><span className={connected ? 'live-indicator' : 'live-indicator offline'} title={connected ? 'Live updates connected' : 'Reconnecting'}>●</span><button className="icon-action" onClick={() => { setGroupOpen(true); setError(''); }} title="Create group" aria-label="Create group"><ChatIcon name="plus"/></button></div></div><label className="search-label"><ChatIcon name="search"/><span className="sr-only">Find a user by username</span><input value={query} onChange={e => { setQuery(e.target.value); setResults([]); }} placeholder="Find someone by username" /></label>
  {!active && <div className="request-feedback" aria-live="polite">{notice && <div className="chat-notice" role="status"><span>✓ &nbsp;{notice}</span><button onClick={() => setNotice('')} aria-label="Dismiss notice">×</button></div>}{error && <div className="chat-error" role="alert"><span>{error}</span><button onClick={() => setError('')} aria-label="Dismiss error">×</button></div>}</div>}
  {query.trim().length >= 2 ? <div className="chat-list-body"><div className="sidebar-label">PEOPLE</div>{results.length ? results.map(person => { const conversation = conversations.find(c => c.type === 'direct' && c.user.id === person.id); const pending = requests.find(r => r.user.id === person.id); return <div key={person.id} className="person-result"><span className="avatar peach">{person.username.charAt(0).toUpperCase()}</span><div className="person-details"><strong>{person.username}</strong><small>{conversation ? 'Already connected' : pending?.direction === 'sent' ? 'Waiting for their response' : pending?.direction === 'received' ? 'They sent you a request' : 'Connect to start chatting'}</small></div>{conversation ? <button className="person-action" onClick={() => void requestPerson(person)}>Open chat</button> : pending?.direction === 'received' ? <button className="person-action" onClick={() => setQuery('')}>Review request</button> : pending ? <span className="request-badge sent">Request sent ✓</span> : <button className="person-action" disabled={!!busy} onClick={() => void requestPerson(person)}>{busy === person.id ? 'Sending…' : 'Send request'}</button>}</div>; }) : <p className="list-hint">No matching people yet.</p>}</div> : <div className="chat-list-body">{requests.length > 0 && <div className="request-section"><div className="request-heading"><span>MEMBER REQUESTS</span><span className="request-count">{requests.length}</span></div>{requests.map(request => <div key={request.id} className="request-card"><span className="avatar peach">{request.user.username.charAt(0).toUpperCase()}</span><div className="request-info"><strong>{request.user.username}</strong><span className={`request-badge ${request.direction === 'received' ? 'received' : 'sent'}`}>{request.direction === 'received' ? '↓ Incoming request' : '✓ Request sent'}</span><small>{request.direction === 'received' ? 'Accept to start chatting.' : 'Waiting for them to accept.'}</small>{request.direction === 'received' && <div className="request-actions"><button disabled={!!busy} onClick={() => void answerRequest(request, true)}>{busy === `${request.id}:accept` ? 'Accepting…' : 'Accept request'}</button><button disabled={!!busy} onClick={() => void answerRequest(request, false)}>{busy === `${request.id}:decline` ? 'Declining…' : 'Decline'}</button></div>}</div></div>)}</div>}<div className="conversation-filters" aria-label="Filter conversations">{(['all', 'unread', 'groups'] as const).map(option => <button key={option} type="button" className={filter === option ? 'selected' : ''} aria-pressed={filter === option} onClick={() => setFilter(option)}>{option === 'all' ? 'All' : option === 'unread' ? 'Unread' : 'Groups'}</button>)}</div><div className="sidebar-label">YOUR CONVERSATIONS</div>{filteredConversations.length ? filteredConversations.map(c => <button key={c.id} onClick={() => { if (activeId === c.id) return; setMessages([]); setReactionMenuId(null); shouldFollowMessages.current = true; unreadEntry.current = { id: c.id, count: c.unreadCount, resolved: false }; unreadJumped.current = false; setFirstUnreadId(undefined); setActiveId(c.id); setReply(null); setMessageSearch(''); setSearchOpen(false); setTyping(''); }} className={`conversation-row ${activeId === c.id ? 'selected' : ''}`}><span className={`avatar ${c.type === 'group' ? 'group-avatar' : 'peach'}`}>{c.type === 'group' ? '✳' : (c.user.avatar || c.user.username.charAt(0).toUpperCase())}</span><span className="conversation-info"><strong>{c.pinned && '📌 '}{title(c)}</strong><small>{c.lastMessage ? (c.lastMessage.senderId === user?.id ? `You: ${c.lastMessage.content}` : c.lastMessage.content) : 'Say hello!'}</small></span>{c.unreadCount > 0 && <span className="unread-badge" aria-label={`${c.unreadCount} unread messages`}>{c.unreadCount}</span>}</button>) : <p className="list-hint">{filter === 'all' ? 'No conversations yet. Search for a username and send a request.' : filter === 'unread' ? 'No unread conversations.' : 'No group conversations yet.'}</p>}</div>}</div>
  <div className="chat-panel" data-chat-theme={active?.theme || 'sage'} data-pattern={pattern}>{active && notice && <div className="chat-notice" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notice">×</button></div>}{active && error && <div className="chat-error" role="alert">{error}<button onClick={() => setError('')} aria-label="Dismiss error">×</button></div>}{active ? <><header className="conversation-header"><span className={`avatar ${active.type === 'group' ? 'group-avatar' : 'peach'}`}>{active.type === 'group' ? '✳' : (active.user.avatar || active.user.username.charAt(0).toUpperCase())}</span><div className="header-person">{active.type === 'direct' ? <button className="profile-link" onClick={() => void openProfile(active.user.id)}>{title(active)} &rarr;</button> : <strong>{title(active)}</strong>}<small>{typing || (active.type === 'group' ? `${active.members.length} members` : connected ? (active.online ? 'Online' : 'Offline') : 'Reconnecting…')}</small></div><div className="header-actions"><label className="theme-select-label"><span className="sr-only">Conversation color</span><select value={active.theme} onChange={e => void changeTheme(e.target.value)} title="Choose your conversation color"><option value="sage">Sage</option><option value="peach">Peach</option><option value="lavender">Lavender</option><option value="ocean">Ocean</option></select></label><button className="icon-action" onClick={() => { if (searchOpen) { setSearchOpen(false); setMessageSearch(''); } else { setSearchOpen(true); } }} title={searchOpen ? 'Close message search' : 'Search messages'} aria-label={searchOpen ? 'Close message search' : 'Search messages'} aria-expanded={searchOpen}><ChatIcon name="search"/></button>{active.type === 'group' && <button className="icon-action" onClick={() => setManageOpen(true)} aria-label="Group members" title="Group members"><ChatIcon name="users"/></button>}<button className="mobile-back" onClick={() => setActiveId(null)}>← Back</button></div></header>{searchOpen && <div className="message-search"><label className="sr-only" htmlFor="message-search">Search messages</label><input id="message-search" value={messageSearch} onChange={e => setMessageSearch(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') { setSearchOpen(false); setMessageSearch(''); } }} placeholder="Search this conversation" /><button type="button" onClick={() => { setSearchOpen(false); setMessageSearch(''); }} aria-label="Close message search">&times;</button></div>}<div className="message-list" aria-label="Messages" tabIndex={0} onScroll={e => { const el = e.currentTarget; shouldFollowMessages.current = el.scrollHeight - el.scrollTop - el.clientHeight < 100; }}>{shown.length === 0 && <div className="message-empty">{messageSearch ? 'No matching messages.' : 'This is the beginning of your conversation. Say hello ✳'}</div>}{shown.map((message, index) => <Fragment key={message.id}>{(index === 0 || new Date(shown[index - 1].createdAt).toDateString() !== new Date(message.createdAt).toDateString()) && <div className="day-divider"><span>{dayLabel(message.createdAt)}</span></div>}{message.id === firstUnreadId && <div className="unread-divider" data-unread-divider><span>New messages</span></div>}<div className={`message-item ${message.senderId === user?.id ? 'mine' : ''}`}>{active.type === 'group' && message.senderId !== user?.id && <span className="message-sender">{message.sender?.username}</span>}<div className="message-bubble">{message.replyTo && <div className="reply-quote"><strong>{message.replyTo.sender.username}</strong><span>{message.replyTo.content}</span></div>}{message.content}</div><div className="message-meta"><time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time>{active.type === 'direct' && message.senderId === user?.id && active.otherReadAt && new Date(active.otherReadAt) >= new Date(message.createdAt) && <span>Seen ✓</span>}<details className="message-actions"><summary aria-label="Message actions">&bull;&bull;&bull;</summary><div><button type="button" onClick={e => { e.currentTarget.closest('details')?.removeAttribute('open'); setReply(message); }}>Reply</button><button type="button" onClick={e => { e.currentTarget.closest('details')?.removeAttribute('open'); void copyMessage(message.content); }}>Copy</button><button type="button" onClick={e => { e.currentTarget.closest('details')?.removeAttribute('open'); setEmojiTarget(message); }}>React</button></div></details></div><div className="reaction-row reaction-saved">{Array.from(new Set((message.reactions || []).map(r => r.emoji))).map(emoji => { const count = message.reactions.filter(r => r.emoji === emoji).length; const mine = message.reactions.some(r => r.emoji === emoji && r.userId === user?.id); return <button key={emoji} type="button" className={mine ? 'reaction selected' : 'reaction'} aria-label={`${emoji}, ${count} reactions`} aria-pressed={mine} onClick={() => void react(message, emoji)}>{emoji}<span>{count}</span></button>; })}</div><button type="button" className="reaction-toggle" aria-label="Choose a reaction" aria-expanded={reactionMenuId === message.id} onClick={() => setReactionMenuId(current => current === message.id ? null : message.id)}><ChatIcon name="smile"/></button><div className={`reaction-toolbar ${reactionMenuId === message.id ? 'reaction-toolbar-open' : ''}`} aria-label="React to message">{reactions.map(emoji => { const mine = message.reactions?.some(r => r.emoji === emoji && r.userId === user?.id); return <button key={emoji} type="button" className={mine ? 'reaction selected' : 'reaction'} aria-label={`React ${emoji}`} aria-pressed={!!mine} onClick={() => { setReactionMenuId(null); void react(message, emoji); }}>{emoji}</button>; })}<button className="reaction reaction-more" type="button" aria-label="Choose another reaction" title="Choose another reaction" onClick={() => { setReactionMenuId(null); setEmojiTarget(message); }}><ChatIcon name="smile"/></button></div></div></Fragment>)}<div ref={end}/></div>{reply && <div className="reply-preview"><span>Replying to <strong>{reply.sender?.username || 'a message'}</strong>: {reply.content}</span><button onClick={() => setReply(null)} aria-label="Cancel reply">×</button></div>}{active.type === 'group' && mentionOpen && <div className="mention-picker" aria-label="Mention a group member"><span>MENTION SOMEONE</span>{active.members.filter(member => member.id !== user?.id).map(member => <button key={member.id} onClick={() => { changeText(`${text}${text && !text.endsWith(' ') ? ' ' : ''}@${member.username} `); setMentionOpen(false); }} type="button">@{member.username}</button>)}<button type="button" onClick={() => setMentionOpen(false)}>Close</button></div>}<form className="message-form" onSubmit={send}>{active.type === 'group' && <button type="button" className="starter-button" aria-label="Mention a group member" title="Mention a group member" onClick={() => setMentionOpen(!mentionOpen)}>@</button>}<button type="button" className="starter-button emoji-button" aria-label="Add emoji to message" title="Add emoji" onClick={() => setEmojiTarget('composer')}><span aria-hidden="true">&#9786;</span></button><label className="sr-only" htmlFor="message">Your message</label><textarea ref={messageInput} id="message" rows={1} maxLength={4000} value={text} onChange={e => changeText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} placeholder="Write a little something…"/><button className="button button-dark" disabled={busy === 'send' || !text.trim()}><span className="send-label">{busy === 'send' ? 'Sending…' : 'Send'}</span><ChatIcon name="send"/></button></form></> : <div className="empty-chat"><div className="welcome-card"><div className="welcome-card-top"><span>YOUR CHATKORI SPACE</span><ChatIcon name="sparkle"/></div><div className="welcome-icon"><ChatIcon name="chat"/></div><div className="welcome-heading"><span className="welcome-kicker">A GOOD PLACE TO START</span><h2>Hey {user?.username},<br/><em>let’s catch up.</em></h2><p>Great conversations start with a little hello. Find a friend or bring everyone together.</p></div><div className="welcome-actions"><button className="button button-dark" onClick={() => setGroupOpen(true)}>Start a group <span><ChatIcon name="plus"/></span></button><span className="welcome-tip">← Search for a username to connect</span></div><div className="welcome-card-footer"><span>✦ &nbsp; YOUR PEOPLE, YOUR SPACE</span><span>MADE FOR CONNECTION</span></div></div></div>}</div></section>
  {settingsOpen && <div className="modal-backdrop" onClick={() => setSettingsOpen(false)}><section className="chat-modal details-panel settings-panel" role="dialog" aria-modal="true" aria-labelledby="settings-title" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setSettingsOpen(false)} aria-label="Close settings">&times;</button><div className="eyebrow"><span className="eyebrow-dot"/> MAKE IT YOURS</div><h2 id="settings-title">Your chat, your way.</h2><p>These preferences are saved on this device.</p><div className="modal-label">CHAT BACKGROUND</div><div className={`pattern-preview preview-${previewPattern}`}><span>Preview your conversations</span></div><div className="pattern-options">{['plain', 'dots', 'lines', 'gradient'].map(option => <button type="button" key={option} className={previewPattern === option ? 'selected' : ''} aria-pressed={previewPattern === option} onClick={() => setPreviewPattern(option)}>{option}</button>)}</div><button type="button" className="button button-dark settings-apply" onClick={() => { setPattern(previewPattern); try { localStorage.setItem('chatkori_pattern', previewPattern); } catch {} }}>Apply background</button><div className="modal-label">ACCESSIBILITY</div><label className="settings-option"><span><strong>Larger chat text</strong><small>Make messages easier to read.</small></span><input type="checkbox" checked={largeText} onChange={e => { setLargeText(e.target.checked); try { localStorage.setItem('chatkori_large_text', String(e.target.checked)); } catch {} }}/></label><label className="settings-option"><span><strong>Reduce animations</strong><small>Keep movement to a minimum.</small></span><input type="checkbox" checked={reduceMotion} onChange={e => { setReduceMotion(e.target.checked); try { localStorage.setItem('chatkori_reduce_motion', String(e.target.checked)); } catch {} }}/></label></section></div>}
  {emojiTarget && <div className="modal-backdrop emoji-backdrop" onClick={() => setEmojiTarget(null)} onKeyDown={e => { if (e.key === 'Escape') setEmojiTarget(null); }}><section className="emoji-dialog" role="dialog" aria-modal="true" aria-label={emojiTarget === 'composer' ? 'Choose an emoji for your message' : 'Choose a reaction'} onClick={e => e.stopPropagation()}><div className="emoji-dialog-head"><strong>{emojiTarget === 'composer' ? 'Add an emoji' : 'React to message'}</strong><button type="button" onClick={() => setEmojiTarget(null)} aria-label="Close emoji picker">&times;</button></div><EmojiPicker className="chatkori-emoji-picker" width="100%" height={380} onEmojiClick={data => { if (emojiTarget === 'composer') { const input = messageInput.current; const start = input?.selectionStart ?? text.length; const end = input?.selectionEnd ?? start; const next = text.slice(0, start) + data.emoji + text.slice(end); if (next.length <= 4000) { changeText(next); requestAnimationFrame(() => { input?.focus(); input?.setSelectionRange(start + data.emoji.length, start + data.emoji.length); }); } } else { void react(emojiTarget, data.emoji); } setEmojiTarget(null); }}/></section></div>}
  {groupOpen && <div className="modal-backdrop" onClick={() => setGroupOpen(false)}><section className="chat-modal" role="dialog" aria-modal="true" aria-labelledby="group-title" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setGroupOpen(false)} aria-label="Close">×</button><div className="eyebrow"><span className="eyebrow-dot"/> BRING YOUR PEOPLE TOGETHER</div><h2 id="group-title">Make a little space.</h2><p>Create a group with people you’re already connected to.</p>{error && <div className="form-error" role="alert">{error}</div>}<form onSubmit={createGroup}><label>Group name<input value={groupName} maxLength={60} onChange={e => setGroupName(e.target.value)} placeholder="e.g. The weekend crew" required /></label><div className="modal-label">CHOOSE CONTACTS <span>{selected.length}/19</span></div><div className="contact-list">{contacts.length ? contacts.map(person => <label key={person.id} className="contact-choice"><input type="checkbox" checked={selected.includes(person.id)} onChange={e => setSelected(e.target.checked ? [...selected, person.id] : selected.filter(id => id !== person.id))}/><span className="avatar peach">{person.username.charAt(0).toUpperCase()}</span><strong>{person.username}</strong></label>) : <p className="list-hint">Connect with someone first. Search for their username and send a request.</p>}</div><button className="button button-dark modal-submit" disabled={!selected.length || !groupName.trim() || !!busy}>{busy === 'group' ? 'Creating…' : 'Create group'} ↗</button></form></section></div>}
  {manageOpen && active?.type === 'group' && <div className="modal-backdrop" onClick={() => setManageOpen(false)}><section className="chat-modal details-panel" role="dialog" aria-modal="true" aria-labelledby="members-title" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setManageOpen(false)} aria-label="Close">×</button><div className="eyebrow"><span className="eyebrow-dot"/> YOUR GROUP</div><h2 id="members-title">{title(active)}</h2><p>{active.members.length} members · {active.role === 'admin' ? 'You are an admin' : 'You are a member'}</p><div className="modal-label">MEMBERS</div><div className="contact-list">{active.members.map(person => <div className="contact-choice" key={person.id}><span className="avatar peach">{person.username.charAt(0).toUpperCase()}</span><strong>{person.username}{person.id === user?.id ? ' (you)' : ''}</strong><small>{person.role === 'admin' ? 'Admin' : 'Member'}</small>{active.role === 'admin' && person.id !== user?.id && <button className="remove-member" disabled={!!busy} onClick={() => void removeMember(person)}>Remove</button>}</div>)}</div>{active.role === 'admin' && <><div className="modal-label">ADD A CONTACT</div><div className="contact-list">{contacts.filter(person => !active.members.some(member => member.id === person.id)).map(person => <div className="contact-choice" key={person.id}><span className="avatar peach">{person.username.charAt(0).toUpperCase()}</span><strong>{person.username}</strong><button className="person-action" disabled={!!busy} onClick={() => void addMember(person)}>{busy === person.id ? 'Adding…' : 'Add'}</button></div>)}</div></>}<button className="leave-button" disabled={!!busy} onClick={() => void leaveGroup()}>Leave group</button></section></div>}
  {profile && <div className="modal-backdrop" onClick={() => setProfile(null)}><section className="chat-modal details-panel" role="dialog" aria-modal="true" aria-labelledby="profile-title" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setProfile(null)} aria-label="Close">&times;</button><div className="eyebrow"><span className="eyebrow-dot"/> A LITTLE ABOUT ME</div><div className="profile-hero-avatar">{profileAvatar || profile.username.charAt(0).toUpperCase()}</div><h2 id="profile-title">{profile.username}</h2>{profile.id === user?.id ? <form onSubmit={saveProfile}><label>Bio<input maxLength={160} value={profileBio} onChange={e => setProfileBio(e.target.value)} placeholder="A little something about you" /></label><div className="modal-label">CHOOSE AN AVATAR</div><div className="avatar-choices">{['', '\u{1F331}', '\u{1F33B}', '\u{1F319}', '\u{1F43C}', '\u{1F98A}', '\u{1F438}'].map(avatar => <button type="button" key={avatar || 'initial'} className={profileAvatar === avatar ? 'avatar-choice selected' : 'avatar-choice'} aria-label={avatar ? `Choose ${avatar} avatar` : 'Use initial'} aria-pressed={profileAvatar === avatar} onClick={() => setProfileAvatar(avatar)}>{avatar || profile.username.charAt(0).toUpperCase()}</button>)}</div>{error && <div className="form-error" role="alert">{error}</div>}<button className="button button-dark modal-submit" disabled={!!busy}>{busy === 'profile' ? 'Saving...' : 'Save profile'} &rarr;</button></form> : <p>{profile.bio || 'No bio yet.'}</p>}</section></div>}
  </main>;
}
