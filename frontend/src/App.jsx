import React, { useState, useEffect, useRef } from 'react';
import './App.css';

function App() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'light');
  const [dbStatus, setDbStatus] = useState({ checked: false, online: false, indexed: false });
  const messagesEndRef = useRef(null);

  const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:5000/api';

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  // Check backend and Pinecone status on load
  useEffect(() => {
    checkStatus();
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const checkStatus = async () => {
    try {
      const res = await fetch(`${API_BASE}/status`);
      if (res.ok) {
        const data = await res.json();
        setDbStatus({
          checked: true,
          online: true,
          indexed: data.status?.exists || false
        });
      } else {
        setDbStatus({ checked: true, online: false, indexed: false });
      }
    } catch (err) {
      console.error('Failed to check API status:', err);
      setDbStatus({ checked: true, online: false, indexed: false });
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const toggleTheme = () => {
    setTheme(prev => (prev === 'light' ? 'dark' : 'light'));
  };

  const handleSend = async (textToSend) => {
    const text = textToSend || input.trim();
    if (!text) return;

    if (!textToSend) setInput('');

    // Append user message
    const userMsg = { text, sender: 'user', timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      const replyText = data.reply || "No response received.";

      setMessages(prev => [...prev, {
        text: replyText,
        sender: 'bot',
        timestamp: new Date()
      }]);
    } catch (error) {
      console.error('Error sending message:', error);
      setMessages(prev => [...prev, {
        text: 'Sorry, I encountered an error connecting to the server. Please ensure the backend is running.',
        sender: 'bot',
        timestamp: new Date(),
        isError: true
      }]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      handleSend();
    }
  };

  // Pre-process response texts to style clauses/sections beautifully
  const formatBotMessage = (text) => {
    // Look for patterns like Clause X.Y.Z or Section X and wrap in tag
    const clauseRegex = /(clause:\s*\d+\.\d+\.\d+|clause\s*\d+\.\d+\.\d+|section\s*\d+)/ig;
    const parts = text.split(clauseRegex);
    return parts.map((part, index) => {
      if (part.match(clauseRegex)) {
        return <span key={index} className="clause-tag">{part}</span>;
      }
      return part;
    });
  };

  const formatTime = (date) => {
    try {
      const d = new Date(date);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  const suggestedQuestions = [
    "What are the official working hours?",
    "What is the policy on remote work?",
    "What are the technical skills of Manikandan P?",
    "What projects did Manikandan P work on?"
  ];

  return (
    <div className="app-container">
      {/* DB Status Seeding Banner */}
      {dbStatus.checked && !dbStatus.online && (
        <div className="setup-warning">
          <span>⚠️ Backend server appears to be offline. Start it on port 5000.</span>
          <button className="btn-text-action" onClick={checkStatus}>Retry</button>
        </div>
      )}
      {dbStatus.checked && dbStatus.online && !dbStatus.indexed && (
        <div className="setup-warning" style={{ background: 'rgba(245, 158, 11, 0.15)', borderColor: 'rgba(245, 158, 11, 0.2)', color: '#d97706' }}>
          <span>⚠️ Pinecone index is empty. Please seed using: <code>npm run seed</code>.</span>
          <button className="btn-text-action" onClick={checkStatus}>Refresh</button>
        </div>
      )}

      {/* Header */}
      <header className="app-header">
        <div className="brand" onClick={checkStatus}>
          <div className="logo-avatar">
            🤖
          </div>
          <div className="title-area">
            <h1>Automaitee HR Policy Assistant</h1>
            <p>
              <span className={`status-dot ${dbStatus.online && dbStatus.indexed ? '' : 'offline'}`}></span>
              {dbStatus.online && dbStatus.indexed ? 'online' : 'offline'}
            </p>
          </div>
        </div>
        <div className="controls">
          <button className="btn-icon" onClick={toggleTheme} aria-label="Toggle theme">
            {theme === 'light' ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="5"></circle>
                <line x1="12" y1="1" x2="12" y2="3"></line>
                <line x1="12" y1="21" x2="12" y2="23"></line>
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
                <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
                <line x1="1" y1="12" x2="3" y2="12"></line>
                <line x1="21" y1="12" x2="23" y2="12"></line>
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
                <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
              </svg>
            )}
          </button>
        </div>
      </header>

      {/* Chat Area */}
      <main className="chat-window">
        {messages.length === 0 ? (
          <div className="empty-state">
            <div className="welcome-logo">📄</div>
            <h3 className="welcome-title">Automaitee HR & Records RAG</h3>
            <p className="welcome-desc">Ask queries regarding the company HR policy or candidate resumes. I will search Pinecone namespaces and answer.</p>
            <div className="suggested-chips">
              {suggestedQuestions.map((q, idx) => (
                <button key={idx} className="chip" onClick={() => handleSend(q)}>
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            <div className="info-notice">
              🔒 Messages are generated using Google Gemini & Pinecone RAG semantic lookup.
            </div>
            {messages.map((msg, index) => (
              <div key={index} className={`message-row ${msg.sender}`}>
                <div className={`message ${msg.sender}`}>
                  <div className="bubble">
                    {msg.sender === 'bot' ? formatBotMessage(msg.text) : msg.text}
                  </div>
                </div>
              </div>
            ))}
          </>
        )}

        {/* Loading Indicator */}
        {loading && (
          <div className="message-row bot">
            <div className="message bot">
              <div className="bubble" style={{ paddingBottom: '10px' }}>
                <div className="typing-indicator">
                  <span className="typing-dot"></span>
                  <span className="typing-dot"></span>
                  <span className="typing-dot"></span>
                </div>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </main>

      {/* Input Area */}
      <footer className="input-area">
        <div className="input-wrapper">
          <input
            type="text"
            className="chat-input"
            placeholder="Type a message"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            disabled={loading}
          />
        </div>
        <button 
          className="btn-send" 
          onClick={() => handleSend()} 
          disabled={loading || !input.trim()}
          aria-label="Send message"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="22" y1="2" x2="11" y2="13"></line>
            <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
          </svg>
        </button>
      </footer>
    </div>
  );
}

export default App;
