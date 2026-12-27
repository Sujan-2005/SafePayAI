import { useState } from "react";
import {
  Search,
  Bell,
  CreditCard,
  Menu,
  CheckCheck,
  AlertTriangle,
  ArrowDownLeft,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import SidebarContent from "./SidebarContent";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "./firebase";
import { useNavigate } from "react-router-dom";

const Header = ({ user }) => {
  const [notifOpen, setNotifOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState("");
  const navigate = useNavigate();

  const notifications = Array.isArray(user?.notifications) ? user.notifications : [];
  const unreadCount = notifications.filter((n) => !n.read).length;
  const displayName = user?.displayName || user?.name || "User";

  const handleMarkAllRead = async () => {
    if (!user?.uid || notifications.length === 0) return;
    try {
      const updated = notifications.map((n) => ({ ...n, read: true }));
      await updateDoc(doc(db, "users", user.uid), { notifications: updated });
    } catch (err) {
      console.error("Error marking notifications read:", err);
    }
  };

  const handleQuickSearchSubmit = (e) => {
    if (e.key === "Enter" && quickSearch.trim()) {
      navigate(`/transactions?q=${encodeURIComponent(quickSearch.trim())}`);
    }
  };

  const getNotifIcon = (type) => {
    if (type === "warning" || type === "fraud") {
      return <AlertTriangle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />;
    }
    if (type === "credit") {
      return <ArrowDownLeft className="h-4 w-4 text-green-400 shrink-0 mt-0.5" />;
    }
    return <Info className="h-4 w-4 text-blue-400 shrink-0 mt-0.5" />;
  };

  return (
    <header className="sticky top-0 z-20 backdrop-blur-xl bg-black/20 border-b border-white/10">
      <div className="flex items-center justify-between px-6 py-4">
        <div className="flex items-center">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden mr-2">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 p-0 bg-[#0f172a] border-r border-white/10">
              <SidebarContent />
            </SheetContent>
          </Sheet>
          <div className="flex items-center md:hidden">
            <CreditCard className="h-8 w-8 text-blue-400" />
            <span className="ml-2 text-xl font-bold text-blue-400">safepayAI</span>
          </div>
        </div>

        <div className="flex items-center space-x-4">
          <div className="relative hidden sm:block">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-white/50" />
            <Input
              type="text"
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
              onKeyDown={handleQuickSearchSubmit}
              placeholder="Quick search..."
              className="pl-9 w-64 bg-white/5 border-white/10 text-white placeholder:text-white/50 focus:bg-white/10"
            />
          </div>

          <div className="relative">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setNotifOpen((prev) => !prev)}
              className="text-white/70 hover:text-white relative"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </Button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 bg-gray-900 border border-gray-700 rounded-xl shadow-2xl z-50 overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-gray-800 bg-gray-800/60">
                  <span className="text-sm font-semibold text-white">
                    Notifications {unreadCount > 0 ? `(${unreadCount})` : ""}
                  </span>
                  {notifications.length > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      <span>Mark all as read</span>
                    </button>
                  )}
                </div>

                <div className="max-h-72 overflow-y-auto divide-y divide-gray-800">
                  {notifications.length === 0 ? (
                    <div className="p-4 text-xs text-gray-400 text-center">
                      No notifications yet.
                    </div>
                  ) : (
                    notifications.slice(0, 15).map((n) => (
                      <div
                        key={n.id}
                        className={`p-3 flex items-start gap-2.5 text-xs ${
                          n.read ? "opacity-60" : "bg-blue-500/5"
                        }`}
                      >
                        {getNotifIcon(n.type)}
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-white">{n.title}</div>
                          <div className="text-gray-400 mt-0.5 break-words">{n.message}</div>
                          {n.createdAt && (
                            <div className="text-[10px] text-gray-500 mt-1">
                              {new Date(n.createdAt).toLocaleString("en-IN")}
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <Avatar>
            <AvatarImage src={user?.photoURL} alt={displayName} />
            <AvatarFallback>{displayName?.charAt(0) || "U"}</AvatarFallback>
          </Avatar>
        </div>
      </div>
    </header>
  );
};

export default Header;
