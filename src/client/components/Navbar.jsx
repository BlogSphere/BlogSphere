import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { logoutUser } from '../redux/authSlice.js';
import { Bell, Search, Sun, Moon, PenSquare, LogOut, User, Menu, X, ChevronDown, Check, Brain, Trophy, BookOpen, LayoutDashboard, Sparkles, Flame, Zap, History } from 'lucide-react';
import GamificationModal from './GamificationModal.jsx';
import api from '../utils/api.js';
import socket from '../utils/socket.js';
import logo from '../assets/logo.png';
import Stats24hBadge from './Stats24hBadge.jsx';
import { getUserAvatar, handleAvatarError } from '../utils/imageUtils.js';

export default function Navbar() {
  const { user, isAuthenticated } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const [darkMode, setDarkMode] = useState(
    localStorage.getItem('theme') === 'dark' ||
    (!localStorage.getItem('theme') && window.matchMedia('(prefers-color-scheme: dark)').matches)
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isGamificationOpen, setIsGamificationOpen] = useState(false);
  const [gamificationData, setGamificationData] = useState(null);

  const notificationRef = useRef(null);
  const userMenuRef = useRef(null);

  // Sync theme
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [darkMode]);

  // Fetch Notifications & Setup Socket
  useEffect(() => {
    if (isAuthenticated && user) {
      if (!socket.connected) {
        socket.connect();
      }
      socket.emit('join_user', user._id);

      api.get('/api/users/gamification').then(res => setGamificationData(res.data)).catch(() => {});
      api.get('/api/notifications')
        .then((res) => {
          setNotifications(res.data.notifications || []);
          setUnreadCount((res.data.notifications || []).filter(n => !n.isRead).length);
        })
        .catch(console.error);

      const handleNotification = (newNotif) => {
        setNotifications((prev) => [newNotif, ...prev]);
        setUnreadCount((prev) => prev + 1);
      };

      socket.on('notification_received', handleNotification);

      return () => {
        socket.off('notification_received', handleNotification);
      };
    }
  }, [isAuthenticated, user]);

  // Click Outside hooks
  useEffect(() => {
    function handleClickOutside(event) {
      if (notificationRef.current && !notificationRef.current.contains(event.target)) {
        setShowNotifications(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setShowUserMenu(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setShowSearchBar(false);
      setMobileMenuOpen(false);
      navigate(`/?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const handleLogout = () => {
    dispatch(logoutUser());
    setShowUserMenu(false);
    navigate('/');
  };

  const markNotificationRead = async (id) => {
    try {
      await api.put(`/api/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      console.error(err);
    }
  };

  const handleNotificationClick = (n) => {
    if (!n.isRead) {
      markNotificationRead(n._id);
    }
    setShowNotifications(false);

    if (n.referenceId) {
      if (['community_post', 'comment', 'like', 'reaction', 'collab', 'bookmark_update'].includes(n.type)) {
        if (n.message.includes('You joined')) {
          navigate('/communities');
        } else {
          // Automatically redirect to the blog article
          navigate(`/blog/${n.referenceId}`);
        }
      } else if (n.type === 'follow') {
        navigate(`/profile/${n.referenceId}`);
      } else if (['collection_added', 'collection_followed'].includes(n.type)) {
        navigate('/collections');
      }
    }
  };

  const isActive = (path) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  return (
    <nav className="sticky top-0 z-50 transition-all border-b border-slate-200/90 dark:border-slate-800/80 bg-white/90 dark:bg-[#0b0d11]/90 backdrop-blur-md w-full">
      <div className="w-full px-4 sm:px-6 lg:px-8 mx-auto max-w-[1700px]">
        <div className="flex items-center justify-between gap-2 lg:gap-4 h-16 min-w-0">
          {/* Brand Logo & Main Nav */}
          <div className="flex items-center gap-3 lg:gap-4 shrink-0">
            <Link to="/" className="flex items-center gap-2.5 group shrink-0">
              <div className="p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700/80 transition-transform group-hover:scale-105 shadow-xs shrink-0">
                <img src={logo} alt="BlogSphere Logo" className="w-8 h-8 object-contain shrink-0" />
              </div>
              <span className="hidden text-xl font-serif font-black tracking-tight sm:block text-slate-900 dark:text-white shrink-0">
                BlogSphere<span className="text-amber-500">.</span>
              </span>
            </Link>

            <div className="hidden lg:flex items-center gap-0.5 xl:gap-1 text-xs font-bold pl-3 xl:pl-5 border-l border-slate-200 dark:border-slate-800 shrink-0">
              <Link 
                to="/" 
                className={`px-2.5 xl:px-3 py-1.5 rounded-full whitespace-nowrap transition-all ${
                  isActive('/') 
                    ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 font-bold shadow-xs' 
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                Blogs
              </Link>
              <Link 
                to="/collections" 
                className={`px-2.5 xl:px-3 py-1.5 rounded-full whitespace-nowrap transition-all ${
                  isActive('/collections') 
                    ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 font-bold shadow-xs' 
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                Collections
              </Link>
              <Link 
                to="/communities" 
                className={`px-2.5 xl:px-3 py-1.5 rounded-full whitespace-nowrap transition-all ${
                  isActive('/communities') 
                    ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 font-bold shadow-xs' 
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                Communities
              </Link>
              <Link 
                to="/connect" 
                className={`px-2.5 xl:px-3 py-1.5 rounded-full whitespace-nowrap transition-all ${
                  isActive('/connect') 
                    ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 font-bold shadow-xs' 
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                Network
              </Link>
              <Link 
                to="/leaderboard" 
                className={`px-2.5 xl:px-3 py-1.5 rounded-full whitespace-nowrap transition-all ${
                  isActive('/leaderboard') 
                    ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 font-bold shadow-xs' 
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                Leaderboard
              </Link>
            </div>
          </div>

          {/* Search bar */}
          <div className="flex-1 max-w-xs 2xl:max-w-sm mx-2 my-auto hidden lg:block min-w-[160px]">
            <form onSubmit={handleSearch} className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search blogs, essays, topics..."
                className="w-full py-2 pl-9 pr-4 text-xs font-medium transition-all border rounded-full bg-stone-100/90 border-stone-200 focus:outline-none focus:ring-1 focus:ring-stone-400 focus:bg-white dark:bg-stone-900/90 dark:border-stone-800 dark:focus:border-stone-700 dark:focus:bg-stone-900 text-stone-800 dark:text-stone-100 dark:placeholder-stone-500"
              />
              <Search className="absolute w-3.5 h-3.5 text-stone-400 dark:text-stone-500 top-2.5 left-3" />
            </form>
          </div>

          {/* Controls & User Profile Dropdown */}
          <div className="flex items-center gap-1.5 sm:gap-2 lg:gap-2.5 shrink-0">

            {/* Search Toggle for < lg screens */}
            <button
              type="button"
              onClick={() => setShowSearchBar((prev) => !prev)}
              className="p-2 transition-colors rounded-full bg-slate-100 dark:bg-[#141720] border border-slate-200 dark:border-slate-800 shrink-0 text-slate-600 dark:text-slate-300 hover:text-amber-500 lg:hidden hidden sm:flex"
              title="Search Articles"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Dark Mode Toggle */}
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 transition-transform hover:scale-105 rounded-full bg-slate-100 dark:bg-[#141720] border border-slate-200 dark:border-slate-800 shrink-0 text-slate-600 dark:text-amber-400"
              title="Toggle Light/Dark Theme"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>

            {isAuthenticated ? (
              <>
                {/* Streak & Gamification Level Pill */}
                <button
                  type="button"
                  onClick={() => setIsGamificationOpen(true)}
                  className="items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-400 hover:scale-[1.03] transition-all shadow-xs hidden sm:flex shrink-0"
                  title="View your Streak, Level, and Achievement Badges"
                >
                  <Flame className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
                  <span>{gamificationData?.streak?.current || user?.gamification?.streak?.current || 1}d</span>
                  <span className="text-[10px] text-amber-500/40">•</span>
                  <span className="text-[11px] font-extrabold text-amber-800 dark:text-amber-300">
                    Lv.{gamificationData?.level || user?.gamification?.level || 1}
                  </span>
                </button>

                {/* Write Article Link */}
                <Link
                  to="/editor"
                  className="items-center gap-1.5 px-4 py-2 text-xs font-bold text-slate-950 bg-amber-500 hover:bg-amber-400 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400 rounded-full transition-all shadow-sm hidden md:flex hover:scale-[1.02] shrink-0"
                >
                  <PenSquare className="w-3.5 h-3.5" />
                  <span>Write</span>
                </Link>

                {/* Daily Briefs */}
                <Link
                  to="/daily-briefs"
                  className="items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-all rounded-full bg-slate-100 dark:bg-[#141720] border border-slate-200 dark:border-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-800 hidden 2xl:flex shrink-0"
                >
                  <Brain className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Briefs</span>
                </Link>

                {/* Notifications Dropdown */}
                <div className="relative" ref={notificationRef}>
                  <button
                    onClick={() => setShowNotifications(!showNotifications)}
                    className="relative p-2 transition-colors rounded-full bg-slate-100 dark:bg-[#141720] border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadCount > 0 && (
                      <span className="absolute top-0 right-0 flex items-center justify-center w-4 h-4 text-[10px] font-black text-slate-950 rounded-full bg-amber-500 ring-2 ring-white dark:ring-[#0b0d11]">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  {showNotifications && (
                    <div className="absolute right-0 w-80 mt-2 origin-top-right rounded-3xl shadow-2xl ring-1 ring-black/5 focus:outline-none overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-fade-in">
                      <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-950/50">
                        <span className="font-extrabold text-xs text-slate-800 dark:text-slate-100 uppercase tracking-wider">Notifications</span>
                        {unreadCount > 0 && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 font-extrabold dark:bg-rose-950/40 dark:text-rose-400 border border-rose-500/20">
                            {unreadCount} new
                          </span>
                        )}
                      </div>
                      <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
                        {notifications.length === 0 ? (
                          <div className="px-4 py-8 text-center text-slate-400 text-xs font-semibold">
                            All quiet here! No new notifications.
                          </div>
                        ) : (
                          notifications.map((n) => (
                            <div
                              key={n._id}
                              onClick={() => handleNotificationClick(n)}
                              className={`px-4 py-3 flex gap-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-[#1b1f2b]/60 transition-colors ${
                                !n.isRead ? 'bg-amber-500/10 dark:bg-amber-500/10' : ''
                              }`}
                            >
                              <div className="flex-1">
                                <p className="text-xs font-medium text-slate-800 dark:text-slate-200 leading-snug">{n.message}</p>
                                <span className="text-[10px] text-slate-400 mt-1 block font-bold">
                                  {new Date(n.createdAt).toLocaleDateString()}
                                </span>
                              </div>
                              {!n.isRead && (
                                <div className="w-2 h-2 rounded-full bg-amber-500 self-center shrink-0" />
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* User Menu Trigger */}
                <div className="relative shrink-0" ref={userMenuRef}>
                  <button
                    onClick={() => setShowUserMenu(!showUserMenu)}
                    className="flex items-center gap-2 focus:outline-none p-1 rounded-full hover:bg-slate-100 dark:hover:bg-[#1b1f2b] transition-colors"
                  >
                    <img
                      src={getUserAvatar(user?.profileImage, user?.name)}
                      alt={user?.name || 'User'}
                      referrerPolicy="no-referrer"
                      onError={(e) => handleAvatarError(e, user?.name)}
                      className="w-8 h-8 rounded-full object-cover ring-2 ring-amber-500/30 bg-amber-500/10"
                    />
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
                  </button>

                  {showUserMenu && (
                    <div className="absolute right-0 w-60 mt-2 origin-top-right rounded-3xl shadow-2xl ring-1 ring-black/5 focus:outline-none overflow-hidden bg-white dark:bg-[#141720] border border-slate-200 dark:border-[#232734] animate-fade-in">
                      <div className="px-5 py-4 border-b border-slate-100 dark:border-[#232734] bg-slate-50 dark:bg-[#0b0d11]">
                        <p className="text-sm font-black text-slate-900 dark:text-white truncate">{user?.name}</p>
                        <p className="text-xs text-amber-500 font-bold capitalize mt-0.5">@{user?.username || 'user'}</p>
                      </div>
                      
                      <div className="p-2 space-y-1">
                        <Link
                          to={`/profile/${user?._id}`}
                          onClick={() => setShowUserMenu(false)}
                          className="flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1a1e29] rounded-xl transition-colors"
                        >
                          <User className="w-4 h-4 text-amber-500" />
                          <span>My Profile</span>
                        </Link>

                        <Link
                          to="/dashboard"
                          onClick={() => setShowUserMenu(false)}
                          className="flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1a1e29] rounded-xl transition-colors"
                        >
                          <LayoutDashboard className="w-4 h-4 text-amber-500" />
                          <span>Author Dashboard</span>
                        </Link>

                        <Link
                          to="/daily-briefs"
                          onClick={() => setShowUserMenu(false)}
                          className="flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1a1e29] rounded-xl transition-colors"
                        >
                          <Brain className="w-4 h-4 text-amber-500" />
                          <span>AI Daily Briefs</span>
                        </Link>

                        {user?.role !== 'admin' && (
                          <Link
                            to="/history"
                            onClick={() => setShowUserMenu(false)}
                            className="flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1a1e29] rounded-xl transition-colors"
                          >
                            <History className="w-4 h-4 text-amber-500" />
                            <span>Read History</span>
                          </Link>
                        )}
                      </div>

                      <div className="p-2 border-t border-slate-100 dark:border-[#232734]">
                        <button
                          onClick={handleLogout}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-xl transition-colors"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="hidden md:flex items-center gap-2">
                <Link
                  to="/login"
                  className="px-3.5 py-1.5 text-xs font-semibold text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/login?tab=register"
                  className="px-4 py-1.5 text-xs font-bold text-white bg-stone-900 hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-white rounded-full transition-all shadow-xs"
                >
                  Get Started
                </Link>
              </div>
            )}

            {/* Mobile menu trigger */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 transition-colors rounded-full hover:bg-slate-100 dark:hover:bg-slate-900 lg:hidden"
            >
              {mobileMenuOpen ? <X className="w-5 h-5 text-slate-700 dark:text-slate-300" /> : <Menu className="w-5 h-5 text-slate-700 dark:text-slate-300" />}
            </button>
          </div>
        </div>

        {/* Expandable Search Bar for < lg screens */}
        {showSearchBar && (
          <div className="pb-3 pt-1 lg:hidden animate-fade-in">
            <form onSubmit={handleSearch} className="relative">
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search blogs, essays, topics..."
                className="w-full py-2 pl-9 pr-10 text-xs font-medium transition-all border rounded-full bg-stone-100/90 border-stone-200 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:bg-white dark:bg-stone-900/90 dark:border-stone-800 dark:focus:border-amber-500/60 dark:focus:bg-stone-900 text-stone-800 dark:text-stone-100 dark:placeholder-stone-500"
              />
              <Search className="absolute w-3.5 h-3.5 text-stone-400 dark:text-stone-500 top-2.5 left-3" />
              <button
                type="button"
                onClick={() => setShowSearchBar(false)}
                className="absolute right-2.5 top-2 p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Mobile / Tablet Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 lg:hidden px-4 pt-3 pb-6 space-y-3 animate-fade-in">
          <div className="flex justify-center pb-1">
            <Stats24hBadge />
          </div>
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider"
          >
            Home
          </Link>
          <Link
            to="/collections"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider"
          >
            Collections 📚
          </Link>
          <Link
            to="/communities"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider"
          >
            Communities
          </Link>
          <Link
            to="/connect"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider"
          >
            Connect People 🤝
          </Link>
          <Link
            to="/leaderboard"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider"
          >
            Leaderboard 🏆
          </Link>

          <form onSubmit={handleSearch} className="relative py-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search..."
              className="w-full py-2 pl-10 pr-4 text-xs font-semibold border rounded-full bg-slate-100 border-slate-200 dark:bg-slate-800 dark:border-slate-700 text-slate-800 dark:text-slate-100"
            />
            <Search className="absolute w-4 h-4 text-slate-400 top-4 left-3.5" />
          </form>

          {isAuthenticated && (
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Link
                to="/daily-briefs"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 w-full justify-center px-4 py-2.5 text-xs font-extrabold text-slate-700 dark:text-slate-300 rounded-full bg-slate-100 dark:bg-slate-800"
              >
                <Brain className="w-4 h-4 text-amber-500" />
                <span>AI Briefs</span>
              </Link>
              {user?.role !== 'admin' && (
                <Link
                  to="/history"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2 w-full justify-center px-4 py-2.5 text-xs font-extrabold text-slate-700 dark:text-slate-300 rounded-full bg-slate-100 dark:bg-slate-800"
                >
                  <History className="w-4 h-4 text-amber-500" />
                  <span>Read History</span>
                </Link>
              )}
              {/* Mobile Gamification Button */}
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  setIsGamificationOpen(true);
                }}
                className="flex items-center gap-2 w-full justify-center px-4 py-2 text-xs font-bold text-amber-700 dark:text-amber-400 rounded-full bg-amber-500/10 border border-amber-500/20"
              >
                <Flame className="w-4 h-4 text-amber-500" />
                <span>Streak: {gamificationData?.streak?.current || 1} Days · Level {gamificationData?.level || 1}</span>
              </button>

              <Link
                to="/editor"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 w-full justify-center px-4 py-2.5 text-xs font-extrabold text-slate-950 rounded-full bg-amber-500 hover:bg-amber-400 shadow-md shadow-amber-500/20"
              >
                <PenSquare className="w-4 h-4" />
                <span>Write Article</span>
              </Link>
            </div>
          )}

          {!isAuthenticated && (
            <div className="flex flex-col gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full text-center py-2.5 text-xs font-extrabold text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 rounded-2xl"
              >
                Sign In
              </Link>
              <Link
                to="/login?tab=register"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full text-center py-2.5 text-xs font-extrabold text-slate-950 bg-amber-500 hover:bg-amber-400 rounded-2xl shadow-md shadow-amber-500/20"
              >
                Sign Up
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Gamification Modal */}
      <GamificationModal
        isOpen={isGamificationOpen}
        onClose={() => setIsGamificationOpen(false)}
      />
    </nav>
  );
}
