import React, { useEffect, useState, useCallback } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  History,
  Search,
  Trash2,
  Clock,
  BookOpen,
  CheckCircle2,
  ArrowUpRight,
  RotateCcw,
  Sparkles,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import api from '../utils/api.js';
import { useToast } from '../context/ToastContext.jsx';
import { getCoverImageForBlog, getUserAvatar, handleAvatarError } from '../utils/imageUtils.js';

const getSnippet = (content) => {
  if (!content) return '';
  let plain = content;
  try {
    const parsed = JSON.parse(content);
    if (Array.isArray(parsed)) {
      plain = parsed.map((b) => b.content || '').join(' ');
    }
  } catch (e) {
    // Legacy HTML content
  }
  const clean = plain.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  return clean.substring(0, 150) + (clean.length > 150 ? '...' : '');
};

const formatRelativeTime = (dateValue) => {
  if (!dateValue) return '';
  const date = new Date(dateValue);
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

const formatDuration = (seconds) => {
  if (!seconds || seconds < 5) return '< 1 min';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs}s`;
  if (mins < 60) return `${mins}m ${secs > 0 ? `${secs}s` : ''}`.trim();
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m`;
};

export default function ReadHistory() {
  const { user } = useSelector((state) => state.auth);
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';

  const [history, setHistory] = useState([]);
  const [stats, setStats] = useState({ totalRead: 0, completedCount: 0, totalTimeSeconds: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all'); // 'all' | 'completed' | 'in-progress'
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filteredCount, setFilteredCount] = useState(0);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  const PAGE_SIZE = 10;

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/users/read-history', {
        params: { search: search.trim(), filter, page, limit: PAGE_SIZE }
      });
      setHistory(res.data.history || []);
      setStats(res.data.stats || { totalRead: 0, completedCount: 0, totalTimeSeconds: 0 });
      setTotalPages(res.data.totalPages || 1);
      setFilteredCount(res.data.filteredCount ?? (res.data.history || []).length);
      if (res.data.page && res.data.page !== page) {
        setPage(res.data.page);
      }
    } catch (err) {
      console.error(err);
      showToast(err.response?.data?.error || 'Failed to load read history.', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, filter, page, showToast]);

  useEffect(() => {
    if (isAdmin) return;
    const timer = setTimeout(() => {
      fetchHistory();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchHistory, isAdmin]);

  if (isAdmin) {
    return <Navigate to="/admin" replace />;
  }

  const handleRemoveItem = async (blogId) => {
    try {
      await api.delete(`/api/users/read-history/${blogId}`);
      showToast('Removed article from read history.', 'info');
      if (history.length === 1 && page > 1) {
        setPage((p) => p - 1);
      } else {
        fetchHistory();
      }
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to remove item.', 'error');
    }
  };

  const handleClearAll = async () => {
    setClearing(true);
    try {
      await api.delete('/api/users/read-history');
      setHistory([]);
      setStats({ totalRead: 0, completedCount: 0, totalTimeSeconds: 0 });
      setPage(1);
      setTotalPages(1);
      setFilteredCount(0);
      setConfirmClear(false);
      showToast('Your read history has been cleared.', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to clear read history.', 'error');
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 text-[11px] font-bold uppercase tracking-wider mb-3">
            <History className="w-3.5 h-3.5" />
            <span>Reading Timeline</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-slate-900 dark:text-slate-50 tracking-tight">
            Blog Read History
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Articles you have opened and read on BlogSphere, sorted by most recent visit.
          </p>
        </div>

        {/* Clear History Control */}
        {stats.totalRead > 0 && (
          <div className="flex items-center gap-2 shrink-0">
            {confirmClear ? (
              <div className="flex items-center gap-2 p-1.5 rounded-full bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50">
                <span className="text-xs font-bold text-rose-700 dark:text-rose-300 pl-2.5">
                  Clear all history?
                </span>
                <button
                  type="button"
                  disabled={clearing}
                  onClick={handleClearAll}
                  className="px-3 py-1.5 rounded-full text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white transition-colors disabled:opacity-50"
                >
                  {clearing ? 'Clearing...' : 'Confirm'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-3 py-1.5 rounded-full text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141720] text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-200 dark:hover:border-rose-900/60 transition-all shadow-xs"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear History</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-[#232734] bg-white dark:bg-[#141720] shadow-xs flex items-center gap-4">
          <div className="p-3 rounded-xl bg-amber-500/10 text-amber-500">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Articles Read
            </span>
            <span className="block text-2xl font-serif font-bold text-slate-900 dark:text-slate-100">
              {stats.totalRead}
            </span>
          </div>
        </div>

        <div className="p-5 rounded-2xl border border-slate-200 dark:border-[#232734] bg-white dark:bg-[#141720] shadow-xs flex items-center gap-4">
          <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-500">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Finished Reading
            </span>
            <span className="block text-2xl font-serif font-bold text-slate-900 dark:text-slate-100">
              {stats.completedCount}
            </span>
          </div>
        </div>

        <div className="p-5 rounded-2xl border border-slate-200 dark:border-[#232734] bg-white dark:bg-[#141720] shadow-xs flex items-center gap-4">
          <div className="p-3 rounded-xl bg-blue-500/10 text-blue-500">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Time Spent
            </span>
            <span className="block text-2xl font-serif font-bold text-slate-900 dark:text-slate-100">
              {stats.totalTimeSeconds > 0 ? formatDuration(stats.totalTimeSeconds) : '0m'}
            </span>
          </div>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search read history by title, topic, tag, or author..."
            className="w-full py-2.5 pl-10 pr-4 text-xs font-medium rounded-full border border-slate-200 dark:border-[#232734] bg-white dark:bg-[#141720] text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
        </div>

        <div className="flex items-center gap-2">
          {[
            { id: 'all', label: 'All Reads' },
            { id: 'completed', label: 'Finished' },
            { id: 'in-progress', label: 'Opened' }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setFilter(tab.id);
                setPage(1);
              }}
              className={`px-3.5 py-2 rounded-full text-xs font-bold transition-all ${
                filter === tab.id
                  ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 shadow-xs'
                  : 'bg-white dark:bg-[#141720] border border-slate-200 dark:border-[#232734] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* History List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-36 rounded-2xl bg-slate-200/70 dark:bg-slate-800/50 animate-pulse"
            />
          ))}
        </div>
      ) : history.length === 0 ? (
        <div className="text-center py-16 px-6 rounded-3xl border border-slate-200 dark:border-[#232734] bg-white dark:bg-[#141720] space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto">
            <History className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-serif font-bold text-slate-900 dark:text-white">
            {stats.totalRead === 0 ? 'No Reading History Yet' : 'No Matching Articles'}
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {stats.totalRead === 0
              ? 'Any blog article you open will be recorded here automatically so you can jump back in anytime.'
              : 'Try clearing your search or switching the filter tab.'}
          </p>
          {stats.totalRead === 0 ? (
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-all shadow-sm"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Explore Blogs</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setFilter('all');
                setPage(1);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {history.map((item) => {
            const blog = item.blog;
            if (!blog) return null;
            const coverUrl = getCoverImageForBlog(blog);

            return (
              <article
                key={item._id}
                className="group flex flex-col sm:flex-row gap-5 p-4 sm:p-5 rounded-2xl border border-slate-200/90 dark:border-[#232734] bg-white dark:bg-[#141720] hover:border-slate-300 dark:hover:border-slate-700 shadow-xs hover:shadow-md transition-all"
              >
                {/* Thumbnail */}
                <Link
                  to={`/blog/${blog.slug}`}
                  className="sm:w-52 sm:h-36 aspect-[16/9] sm:aspect-auto rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0 relative"
                >
                  <img
                    src={coverUrl}
                    alt={blog.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    onError={(e) => {
                      e.currentTarget.src = getCoverImageForBlog({ title: `${blog.title}alt` });
                    }}
                  />
                  {blog.category && (
                    <span className="absolute top-2.5 left-2.5 bg-slate-900/85 text-white px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider">
                      {blog.category}
                    </span>
                  )}
                </Link>

                {/* Content & Meta */}
                <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                      <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-bold">
                        <Clock className="w-3 h-3" />
                        Last read {formatRelativeTime(item.lastReadAt)}
                      </span>
                      <span>•</span>
                      <span>Opened {item.readCount}×</span>
                      {item.totalDurationSeconds > 0 && (
                        <>
                          <span>•</span>
                          <span>{formatDuration(item.totalDurationSeconds)} spent</span>
                        </>
                      )}
                      {item.completed && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          Finished
                        </span>
                      )}
                    </div>

                    <Link to={`/blog/${blog.slug}`}>
                      <h2 className="font-serif text-xl font-bold text-slate-900 dark:text-slate-100 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors line-clamp-2">
                        {blog.title}
                      </h2>
                    </Link>

                    <p className="mt-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
                      {getSnippet(blog.content)}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
                    {blog.author?._id && blog.author._id !== 'anonymous' ? (
                      <Link
                        to={`/profile/${blog.author._id}`}
                        className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-amber-500 transition-colors"
                      >
                        <img
                          src={getUserAvatar(blog.author.profileImage, blog.author.name)}
                          alt={blog.author.name || 'Author'}
                          referrerPolicy="no-referrer"
                          onError={(e) => handleAvatarError(e, blog.author.name)}
                          className="w-6 h-6 rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700"
                        />
                        <span>{blog.author.name || 'Author'}</span>
                      </Link>
                    ) : (
                      <span className="text-xs font-bold text-slate-500">
                        {blog.author?.name || 'Anonymous Writer'}
                      </span>
                    )}

                    <div className="flex items-center gap-2">
                      <Link
                        to={`/blog/${blog.slug}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 hover:opacity-90 transition-opacity"
                      >
                        <span>Read Again</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(blog._id)}
                        className="p-2 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                        title="Remove from read history"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}

          {/* Pagination Controls (10 per page) */}
          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-200 dark:border-[#232734]">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filteredCount)} of {filteredCount} articles
              </p>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold border border-slate-200 dark:border-[#232734] bg-white dark:bg-[#141720] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev</span>
                </button>

                {Array.from({ length: totalPages }, (_, idx) => idx + 1)
                  .filter((pNum) => pNum === 1 || pNum === totalPages || Math.abs(pNum - page) <= 1)
                  .map((pNum, idx, arr) => (
                    <React.Fragment key={pNum}>
                      {idx > 0 && pNum - arr[idx - 1] > 1 && (
                        <span className="px-1.5 text-xs text-slate-400">...</span>
                      )}
                      <button
                        type="button"
                        onClick={() => setPage(pNum)}
                        className={`w-8 h-8 rounded-full text-xs font-bold transition-colors ${
                          pNum === page
                            ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 shadow-xs'
                            : 'bg-white dark:bg-[#141720] border border-slate-200 dark:border-[#232734] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {pNum}
                      </button>
                    </React.Fragment>
                  ))}

                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold border border-slate-200 dark:border-[#232734] bg-white dark:bg-[#141720] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none transition-colors"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
