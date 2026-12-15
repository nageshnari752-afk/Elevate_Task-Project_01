import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Lock, MessageSquare, Send } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { apiRequest } from '../../services/api.js';
import { connectSocket } from '../../services/socket.js';
import { formatDateTime } from '../../utils/format.js';
import { Avatar } from '../../components/ui/Avatar.jsx';
import { EmptyState, ErrorAlert, LoadingSpinner } from '../../components/ui/StateViews.jsx';
import { StatusBadge } from '../../components/ui/StatusBadge.jsx';

const WRITABLE_STATUSES = new Set(['OFFERED', 'ACTIVE', 'SUBMITTED', 'REVISION_REQUESTED']);

export function MessagesPage() {
  const { contractId } = useParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [text, setText] = useState('');
  const [olderMessages, setOlderMessages] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [sendError, setSendError] = useState('');
  const messagesEndRef = useRef(null);

  const { data: contractsRes, isLoading: loadingContracts } = useQuery({
    queryKey: ['contracts', 'all-for-chat'],
    queryFn: () => apiRequest('/contracts', { params: { limit: 50 } }),
  });

  const { data: activeContractRes } = useQuery({
    queryKey: ['contract', contractId],
    queryFn: () => apiRequest(`/contracts/${contractId}`),
    enabled: Boolean(contractId),
  });

  const {
    data: messagesRes,
    isLoading: loadingMessages,
    isError: isMessagesError,
    error: messagesError,
    refetch: refetchMessages,
  } = useQuery({
    queryKey: ['contract-messages', contractId],
    queryFn: () => apiRequest(`/contracts/${contractId}/messages`, { params: { limit: 30 } }),
    enabled: Boolean(contractId),
    // 10-second polling fallback when sockets are unavailable
    refetchInterval: 10000,
  });

  useEffect(() => {
    setOlderMessages([]);
    setNextCursor(null);
    setSendError('');
  }, [contractId]);

  useEffect(() => {
    if (messagesRes?.pagination && nextCursor === null && olderMessages.length === 0) {
      setNextCursor(messagesRes.pagination.nextCursor || null);
    }
  }, [messagesRes, nextCursor, olderMessages.length]);

  useEffect(() => {
    if (!contractId || !user) return undefined;
    const socket = connectSocket();
    if (!socket) return undefined;

    const joinRoom = () => {
      socket.emit('contract:join', { contractId });
    };

    const handleNewMessage = (incoming) => {
      if (incoming?.contractId !== contractId) return;
      queryClient.setQueryData(['contract-messages', contractId], (old) => {
        if (!old) return old;
        const exists = old.data.some((m) => m.id === incoming.id);
        if (exists) return old;
        return {
          ...old,
          data: [...old.data, incoming],
        };
      });
    };

    const handleReconnect = () => {
      joinRoom();
      queryClient.invalidateQueries({ queryKey: ['contract-messages', contractId] });
    };

    joinRoom();
    socket.on('message:new', handleNewMessage);
    socket.on('connect', handleReconnect);

    return () => {
      socket.emit('contract:leave', { contractId });
      socket.off('message:new', handleNewMessage);
      socket.off('connect', handleReconnect);
    };
  }, [contractId, user, queryClient]);

  const combinedMessages = useMemo(() => {
    const latest = messagesRes?.data || [];
    const seen = new Set();
    const merged = [];
    for (const msg of [...olderMessages, ...latest]) {
      if (!seen.has(msg.id)) {
        seen.add(msg.id);
        merged.push(msg);
      }
    }
    return merged;
  }, [olderMessages, messagesRes]);

  useEffect(() => {
    if (combinedMessages.length > 0 && olderMessages.length === 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [combinedMessages.length, olderMessages.length]);

  const loadOlder = async () => {
    if (!contractId || !nextCursor || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const res = await apiRequest(`/contracts/${contractId}/messages`, {
        params: { before: nextCursor, limit: 30 },
      });
      setOlderMessages((prev) => [...(res.data || []), ...prev]);
      setNextCursor(res.pagination?.nextCursor || null);
    } finally {
      setLoadingOlder(false);
    }
  };

  const sendMutation = useMutation({
    mutationFn: (payload) =>
      apiRequest(`/contracts/${contractId}/messages`, { method: 'POST', body: payload }),
    onSuccess: (res) => {
      setText('');
      setSendError('');
      const created = res.data;
      queryClient.setQueryData(['contract-messages', contractId], (old) => {
        if (!old) return old;
        if (old.data.some((m) => m.id === created.id)) return old;
        return { ...old, data: [...old.data, created] };
      });
    },
    onError: (err) => setSendError(err.message),
  });

  const handleSend = (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    if (trimmed.length > 2000) {
      setSendError('Message cannot exceed 2,000 characters.');
      return;
    }
    sendMutation.mutate({ text: trimmed });
  };

  const contracts = contractsRes?.data || [];
  const activeContract = activeContractRes?.data;
  const isWritable = activeContract ? WRITABLE_STATUSES.has(activeContract.status) : false;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-900">Contract Messages</h1>

      <div className="grid min-h-[540px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs md:grid-cols-3">
        {/* Conversations List */}
        <aside
          className={`border-slate-200 md:border-r ${
            contractId ? 'hidden md:block' : 'block'
          }`}
        >
          <div className="border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-800">Conversations</h2>
          </div>
          {loadingContracts ? (
            <LoadingSpinner label="Loading threads..." />
          ) : !contracts.length ? (
            <div className="p-6 text-center text-sm text-slate-500">
              No contract threads yet. Messaging opens once a contract offer is created.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {contracts.map((c) => {
                const counterpart = user?.role === 'client' ? c.freelancer?.name : c.client?.name;
                const isSelected = c.id === contractId;
                return (
                  <li key={c.id}>
                    <Link
                      to={`/messages/${c.id}`}
                      className={`flex items-start gap-3 px-4 py-3.5 transition-colors ${
                        isSelected ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <Avatar
                        name={counterpart}
                        size="sm"
                        tone={user?.role === 'client' ? 'emerald' : 'indigo'}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-slate-900">
                            {counterpart || 'Participant'}
                          </span>
                          <StatusBadge status={c.status} />
                        </div>
                        <p className="mt-1 truncate text-xs text-slate-600">{c.titleSnapshot}</p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        {/* Active Conversation Pane */}
        <section
          className={`flex flex-col md:col-span-2 ${
            contractId ? 'flex' : 'hidden md:flex'
          }`}
        >
          {!contractId ? (
            <div className="flex flex-1 items-center justify-center p-8">
              <EmptyState
                icon={MessageSquare}
                title="Select a contract conversation"
                description="Choose a contract thread on the left to view private messages and collaborate."
              />
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <Link
                    to="/messages"
                    aria-label="Back to conversations"
                    className="rounded-lg p-1 text-slate-600 hover:bg-slate-100 md:hidden"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </Link>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      {activeContract?.titleSnapshot || 'Contract Chat'}
                    </h2>
                    {activeContract ? (
                      <p className="text-xs text-slate-500">
                        With{' '}
                        {user?.role === 'client'
                          ? activeContract.freelancer?.name
                          : activeContract.client?.name}
                      </p>
                    ) : null}
                  </div>
                </div>
                {activeContract ? (
                  <div className="flex items-center gap-2">
                    <StatusBadge status={activeContract.status} />
                    <Link
                      to={`/contracts/${activeContract.id}`}
                      className="text-xs font-semibold text-indigo-600 hover:underline"
                    >
                      View Contract
                    </Link>
                  </div>
                ) : null}
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/50 p-4 sm:p-5 max-h-[420px]">
                {nextCursor ? (
                  <div className="text-center">
                    <button
                      type="button"
                      onClick={loadOlder}
                      disabled={loadingOlder}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {loadingOlder ? 'Loading...' : 'Load older messages'}
                    </button>
                  </div>
                ) : null}

                {loadingMessages ? (
                  <LoadingSpinner label="Loading messages..." />
                ) : isMessagesError ? (
                  <ErrorAlert
                    message={messagesError?.message || 'Could not load messages.'}
                    onRetry={refetchMessages}
                  />
                ) : !combinedMessages.length ? (
                  <p className="py-12 text-center text-sm text-slate-500">
                    No messages yet. Start the conversation below.
                  </p>
                ) : (
                  combinedMessages.map((msg) => {
                    const isMine = msg.senderId === user?.id;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm shadow-2xs sm:max-w-[75%] ${
                            isMine
                              ? 'bg-indigo-600 text-white'
                              : 'border border-slate-200 bg-white text-slate-900'
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                        </div>
                        <span className="mt-1 text-[11px] text-slate-400">
                          {isMine ? 'You' : msg.sender?.name || 'Participant'} ·{' '}
                          {formatDateTime(msg.createdAt)}
                        </span>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {activeContract && !isWritable ? (
                <div className="flex items-center gap-2 border-t border-slate-200 bg-slate-100 px-5 py-3 text-xs font-medium text-slate-600">
                  <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    This conversation is read-only because the contract status is {activeContract.status}.
                  </span>
                </div>
              ) : (
                <form onSubmit={handleSend} className="border-t border-slate-200 bg-white p-4">
                  <ErrorAlert message={sendError} />
                  <div className="mt-1 flex gap-2">
                    <label htmlFor="chat-input" className="sr-only">
                      Message text
                    </label>
                    <input
                      id="chat-input"
                      type="text"
                      maxLength={2000}
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder="Write a message (max 2,000 characters)..."
                      className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                    />
                    <button
                      type="submit"
                      disabled={!text.trim() || sendMutation.isPending}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      <Send className="h-4 w-4" aria-hidden="true" />
                      <span>Send</span>
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
