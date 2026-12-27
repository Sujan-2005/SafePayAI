import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Header from "./Header";
import SidebarContent from "./SidebarContent";
import { motion } from "framer-motion";
import { auth, db } from "./firebase";
import { doc, updateDoc, deleteDoc } from "firebase/firestore";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Check,
  Copy,
  Database,
  LogOut,
  Moon,
  Sun,
  Settings as SettingsIcon,
  Trash2,
} from "lucide-react";
import { useAuthUser } from "../../hooks/useAuthUser";
import { DEFAULT_DAILY_LIMIT } from "../../utils/transactions";
import { seedDemoData } from "../../utils/seedDemoData";

const Settings = () => {
  const { authUser, userData, transactions, loading } = useAuthUser({ withTransactions: true });
  const [theme, setTheme] = useState(localStorage.getItem("theme") || "dark");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [photoURL, setPhotoURL] = useState("");
  const [dailyLimit, setDailyLimit] = useState(String(DEFAULT_DAILY_LIMIT));
  const [updating, setUpdating] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [copied, setCopied] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  useEffect(() => {
    if (userData) {
      setName(userData.displayName || userData.name || authUser?.displayName || "");
      setPhone(userData.phone || "");
      setPhotoURL(userData.photoURL || authUser?.photoURL || "");
      setDailyLimit(String(userData.dailyLimit ?? DEFAULT_DAILY_LIMIT));
    }
  }, [userData, authUser]);

  const handleThemeToggle = () => {
    const newTheme = theme === "dark" ? "light" : "dark";
    setTheme(newTheme);
    localStorage.setItem("theme", newTheme);
    document.documentElement.classList.toggle("dark");
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    if (!authUser) return;

    const parsedLimit = Number(dailyLimit);
    if (!Number.isFinite(parsedLimit) || parsedLimit < 1000) {
      setStatusMsg("Daily transfer limit must be at least ₹1,000.");
      return;
    }

    setUpdating(true);
    setStatusMsg("");
    try {
      const userRef = doc(db, "users", authUser.uid);
      await updateDoc(userRef, {
        name: name.trim(),
        displayName: name.trim(),
        phone: phone.trim(),
        photoURL: photoURL.trim(),
        dailyLimit: parsedLimit,
      });
      setStatusMsg("Profile & daily limit updated successfully.");
    } catch (err) {
      console.error("Error updating profile:", err);
      setStatusMsg("Failed to update profile.");
    } finally {
      setUpdating(false);
    }
  };

  const handleCopyUpi = async () => {
    if (!userData?.upiId) return;
    await navigator.clipboard?.writeText(userData.upiId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleLoadDemo = async () => {
    if (!authUser || !userData) return;
    setSeeding(true);
    setStatusMsg("");
    try {
      const res = await seedDemoData(authUser, userData);
      if (res.alreadySeeded) {
        setStatusMsg("Demo activity is already loaded for your account.");
      } else {
        setStatusMsg(
          `Loaded ${res.seededUsers} demo UPI users and ${res.seededTx} historical transactions.`
        );
      }
    } catch (err) {
      console.error("Error seeding demo data:", err);
      setStatusMsg("Failed to load demo activity.");
    } finally {
      setSeeding(false);
    }
  };

  const handleLogout = async () => {
    await auth.signOut();
    window.location.reload();
  };

  const handleDeleteAccount = async () => {
    if (!authUser) return;
    try {
      const userRef = doc(db, "users", authUser.uid);
      await deleteDoc(userRef);
      await authUser.delete();
      window.location.reload();
    } catch (err) {
      console.error("Error deleting account:", err);
      setStatusMsg("Re-authenticate before deleting your account.");
    } finally {
      setDeleteConfirmOpen(false);
    }
  };

  const mergedHeaderUser = userData
    ? { ...userData, photoURL: userData.photoURL || authUser?.photoURL }
    : authUser;

  const showSeedButton = transactions.length === 0 || import.meta.env.DEV;

  return (
    <div className="flex min-h-screen bg-gray-900 text-white">
      <aside className="hidden md:flex flex-col w-72 min-h-screen border-r border-gray-800 bg-gray-900">
        <SidebarContent />
      </aside>

      <div className="flex-1 p-6 overflow-y-auto">
        <Header user={mergedHeaderUser} />

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex items-center justify-between mb-6"
        >
          <div className="flex items-center space-x-4 mt-4">
            <div className="h-12 w-12 rounded-full bg-gradient-to-r from-purple-500 to-indigo-600 flex items-center justify-center text-white text-lg font-semibold">
              <SettingsIcon className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-purple-400">Settings</h2>
              <p className="text-sm text-gray-400">Manage your account and preferences</p>
            </div>
          </div>
        </motion.div>

        {statusMsg && (
          <div className="mb-4 p-3 rounded-lg bg-blue-500/15 border border-blue-500/40 text-blue-200 text-sm">
            {statusMsg}
          </div>
        )}

        {loading ? (
          <div className="text-gray-400">Loading settings...</div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {/* Profile Card */}
            <Card className="bg-gray-800 border-gray-700">
              <CardHeader>
                <CardTitle className="text-lg font-semibold text-blue-400">
                  Profile & Limits
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleUpdateProfile} className="space-y-3">
                  <div className="flex items-center space-x-3">
                    <Avatar className="h-12 w-12 ring-2 ring-blue-500">
                      {photoURL ? (
                        <AvatarImage src={photoURL} />
                      ) : (
                        <AvatarFallback>{name?.charAt(0) || "U"}</AvatarFallback>
                      )}
                    </Avatar>
                    <input
                      value={photoURL}
                      onChange={(e) => setPhotoURL(e.target.value)}
                      className="w-full p-2 rounded bg-gray-900 border border-gray-700 text-white text-sm"
                      placeholder="Photo URL"
                    />
                  </div>

                  <div>
                    <label className="text-sm text-gray-300">Your UPI ID</label>
                    <div className="flex items-center gap-2 mt-1">
                      <input
                        value={userData?.upiId || ""}
                        readOnly
                        className="w-full p-2 rounded bg-gray-900/60 border border-gray-700 text-gray-300 font-mono text-sm"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handleCopyUpi}
                        className="border-gray-700 bg-gray-900 text-gray-200"
                      >
                        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>

                  <div>
                    <label className="text-sm text-gray-300">Full Name</label>
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full mt-1 p-2 rounded bg-gray-900 border border-gray-700 text-white"
                      placeholder="Enter your name"
                    />
                  </div>

                  <div>
                    <label className="text-sm text-gray-300">Phone</label>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full mt-1 p-2 rounded bg-gray-900 border border-gray-700 text-white"
                      placeholder="+91 9876543210"
                    />
                  </div>

                  <div>
                    <label className="text-sm text-gray-300">Daily Transfer Limit (₹)</label>
                    <input
                      type="number"
                      min="1000"
                      step="500"
                      value={dailyLimit}
                      onChange={(e) => setDailyLimit(e.target.value)}
                      className="w-full mt-1 p-2 rounded bg-gray-900 border border-gray-700 text-white"
                    />
                  </div>

                  <div className="flex justify-end pt-2">
                    <Button type="submit" disabled={updating}>
                      {updating ? "Updating..." : "Save Changes"}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            {/* Preferences & Account Card */}
            <Card className="bg-gray-800 border-gray-700">
              <CardHeader>
                <CardTitle className="text-lg font-semibold text-green-400">
                  Preferences & Account
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <span>Theme</span>
                  <Button
                    variant="outline"
                    onClick={handleThemeToggle}
                    className="flex items-center space-x-2 border-gray-700 bg-gray-900 text-gray-200"
                  >
                    {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                    <span>{theme === "dark" ? "Light Mode" : "Dark Mode"}</span>
                  </Button>
                </div>

                {showSeedButton && authUser && (
                  <>
                    <div className="border-t border-gray-700 my-3" />
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-white">Demo Data</p>
                        <p className="text-xs text-gray-400">
                          Seed 10 demo UPI accounts & 28 transactions
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        onClick={handleLoadDemo}
                        disabled={seeding}
                        className="border-blue-500/40 text-blue-300 hover:bg-blue-500/10 flex items-center gap-2"
                      >
                        <Database className="h-4 w-4" />
                        <span>{seeding ? "Loading..." : "Load Demo Activity"}</span>
                      </Button>
                    </div>
                  </>
                )}

                <div className="border-t border-gray-700 my-3" />

                <div className="flex justify-between">
                  <Button
                    variant="outline"
                    className="flex items-center space-x-2 border-gray-700 bg-gray-900 text-gray-200"
                    onClick={handleLogout}
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Logout</span>
                  </Button>

                  <Button
                    variant="destructive"
                    className="flex items-center space-x-2"
                    onClick={() => setDeleteConfirmOpen(true)}
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Delete Account</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent className="bg-gray-900 border-gray-700 text-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete your SafePayAI account?</AlertDialogTitle>
            <AlertDialogDescription className="text-gray-400">
              This will permanently remove your user profile, UPI ID, and saved beneficiaries.
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-gray-800 border-gray-700 text-gray-200">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteAccount}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Delete Permanently
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Settings;
