import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, Trash2, X } from 'lucide-react';
import { apiRequest } from '../api';
import type { ChatMessage } from '../types';
import { useToast } from './Toast';

interface ChatbotWidgetProps {
  accountType: 'student' | 'professional';
  currentPage: string;
  messages: ChatMessage[];
  onMessagesChange: (messages: ChatMessage[]) => void;
  inlineMode?: boolean;
}

const STUDENT_SUGGESTIONS = [
  'How do I upload my certificate?',
  'Why am I not eligible for an internship?',
  'What is the difference between an application fee and a stipend?',
  'How do I submit my GitHub repository?',
];

const PRO_SUGGESTIONS = [
  'What does my resume completeness score mean?',
  'Why is my job compatibility score low?',
  'How can I improve my resume without inventing facts?',
  'How do Discover Jobs and Personalized Marketplace differ?',
];

export function ChatbotWidget({
  accountType,
  currentPage,
  messages,
  onMessagesChange,
  inlineMode = false,
}: ChatbotWidgetProps) {
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const suggestions = accountType === 'student' ? STUDENT_SUGGESTIONS : PRO_SUGGESTIONS;
  const accentBg = accountType === 'professional' ? 'bg-slate-900 hover:bg-slate-800' : 'bg-blue-600 hover:bg-blue-700';

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, inlineMode]);

  const sendMessage = async (textToSend?: string) => {
    const msg = (textToSend ?? input).trim();
    if (!msg || sending) return;
    if (!textToSend) setInput('');
    setSending(true);
    try {
      const res = await apiRequest<{ messages: ChatMessage[] }>('/api/chat', {
        method: 'POST',
        body: JSON.stringify({ message: msg, currentPage }),
      });
      onMessagesChange(res.messages);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to reach SkillTwin AI Assistant.', 'error');
    } finally {
      setSending(false);
    }
  };

  const clearHistory = async () => {
    try {
      const res = await apiRequest<{ messages: ChatMessage[] }>('/api/chat', { method: 'DELETE' });
      onMessagesChange(res.messages);
      notify('Conversation cleared.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to clear chat.', 'error');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage();
  };

  const chatBody = (
    <div className="flex flex-col h-full bg-white">
      <div className={`px-4 py-3 flex items-center justify-between border-b ${accountType === 'professional' ? 'bg-slate-900 text-white border-slate-800' : 'bg-blue-600 text-white border-blue-700'}`}>
        <div>
          <p className="text-sm font-semibold">SkillTwin AI Assistant</p>
          <p className="text-[11px] opacity-80">
            Grounded in your {accountType === 'student' ? 'Student' : 'Professional'} workspace · {currentPage}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={clearHistory}
            title="Clear conversation"
            className="p-1.5 rounded hover:bg-white/15 transition-colors cursor-pointer"
            aria-label="Clear conversation"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          {!inlineMode && (
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1.5 rounded hover:bg-white/15 transition-colors cursor-pointer"
              aria-label="Close assistant"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/70">
        {messages.length === 0 && (
          <div className="text-xs text-slate-600 bg-white border border-slate-200 rounded-lg p-3.5 leading-relaxed">
            Ask me anything about SkillTwin features, your current scores, certificates, GitHub analysis, or roadmaps.
            I stay focused strictly on helping you inside SkillTwin.
          </div>
        )}

        {messages.map((m) => (
          <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
            <div
              className={`max-w-[85%] rounded-lg px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                m.role === 'user'
                  ? accountType === 'professional'
                    ? 'bg-slate-900 text-white'
                    : 'bg-blue-600 text-white'
                  : 'bg-white border border-slate-200 text-slate-800'
              }`}
            >
              {m.content}
            </div>
            {m.role === 'assistant' && m.suggestedFollowUps && m.suggestedFollowUps.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {m.suggestedFollowUps.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendMessage(q)}
                    className="text-xs px-2.5 py-1 bg-white border border-slate-200 rounded-md text-slate-700 hover:bg-slate-100 cursor-pointer text-left"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}

        {sending && (
          <div className="flex items-start">
            <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2 text-xs text-slate-500">
              Thinking based on your SkillTwin profile...
            </div>
          </div>
        )}
      </div>

      {/* Suggested Questions Strip */}
      <div className="px-3 py-2 border-t border-slate-100 bg-white flex gap-1.5 overflow-x-auto">
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => sendMessage(s)}
            className="text-[11px] px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
          >
            {s}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="p-3 border-t border-slate-200 bg-white flex items-center gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask SkillTwin Assistant..."
          className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-500"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className={`p-2.5 text-white rounded-lg transition-colors cursor-pointer disabled:opacity-50 ${accentBg}`}
          aria-label="Send message"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );

  if (inlineMode) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 font-display">SkillTwin AI Assistant</h1>
          <p className="text-sm text-slate-600 mt-1">
            Website-bound career assistant grounded in your SkillTwin account data and platform guides.
          </p>
        </div>
        <div className="h-[560px] border border-slate-200 rounded-xl overflow-hidden">{chatBody}</div>
      </div>
    );
  }

  return (
    <div className="no-print">
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold text-white rounded-xl shadow-lg transition-transform hover:scale-[1.02] cursor-pointer ${accentBg}`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>SkillTwin AI</span>
        </button>
      )}

      {open && (
        <div className="fixed bottom-4 right-4 z-50 w-[calc(100vw-2rem)] sm:w-[390px] h-[520px] max-h-[82vh] border border-slate-300 rounded-xl shadow-2xl overflow-hidden">
          {chatBody}
        </div>
      )}
    </div>
  );
}
