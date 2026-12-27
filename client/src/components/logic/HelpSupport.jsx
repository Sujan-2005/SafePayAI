import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Header from "./Header.jsx";
import SidebarContent from "./SidebarContent";
import { db } from "./firebase.js";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { Mail, LifeBuoy, MessageCircle, Phone } from "lucide-react";
import { motion } from "framer-motion";
import { useAuthUser } from "../../hooks/useAuthUser";
import { formatCurrency } from "../../utils/transactions";
import { useSearchParams } from "react-router-dom";

const FAQS = [
  {
    q: "How does SafePayAI verify a UPI ID?",
    a: "We run a risk analysis using our Random Forest model and cross-check with stored flags. The UI shows risk scores and warnings for high-risk recipients.",
  },
  {
    q: "Where are my saved beneficiaries stored?",
    a: "Saved beneficiaries are stored in your Firestore user document under `beneficiaries`. They are tied to your Google account UID.",
  },
  {
    q: "How are cashback rewards calculated?",
    a: "Verified LOW-risk outgoing transactions earn 1.5% instant cashback credited directly to your balance.",
  },
  {
    q: "How do I report a fraud?",
    a: "Select the transaction ID below and submit a Fraud Report ticket. Our team reviews flagged transactions immediately.",
  },
];

const CATEGORIES = ["Technical", "Billing", "Fraud Report", "Feature Request", "Other"];
const PRIORITIES = ["Low", "Normal", "High", "Urgent"];

const ticketStatusBadge = (status) => {
  if (status === "Resolved") return "bg-green-500/20 text-green-300 border-green-500/40";
  if (status === "In Review") return "bg-yellow-500/20 text-yellow-300 border-yellow-500/40";
  return "bg-blue-500/20 text-blue-300 border-blue-500/40";
};

const HelpSupport = () => {
  const { authUser, userData, transactions, loading } = useAuthUser({ withTransactions: true });
  const [searchParams] = useSearchParams();

  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [priority, setPriority] = useState("Normal");
  const [selectedTxId, setSelectedTxId] = useState("");
  const [message, setMessage] = useState("");
  const [phone, setPhone] = useState("");
  const [sending, setSending] = useState(false);
  const [statusBanner, setStatusBanner] = useState("");

  useEffect(() => {
    const txIdParam = searchParams.get("txId");
    const upiParam = searchParams.get("upi");
    if (txIdParam) {
      setSelectedTxId(txIdParam);
      setCategory("Fraud Report");
      setPriority("High");
      setSubject(`Dispute for Transaction ${txIdParam}`);
      setMessage(
        `Reporting an issue with transaction ${txIdParam}${
          upiParam ? ` involving UPI ID ${upiParam}` : ""
        }.`
      );
    }
  }, [searchParams]);

  const tickets = Array.isArray(userData?.supportTickets) ? userData.supportTickets : [];

  const handleSubmitTicket = async (e) => {
    e.preventDefault();
    if (!authUser) {
      setStatusBanner("Please sign in with Google to submit a support request.");
      return;
    }
    if (!subject.trim() || !message.trim()) {
      setStatusBanner("Please enter a subject and message.");
      return;
    }

    setSending(true);
    setStatusBanner("");
    const ticket = {
      id: `tkt_${Date.now()}`,
      txId: selectedTxId || null,
      subject: subject.trim(),
      category,
      priority,
      message: message.trim(),
      phone: phone.trim() || null,
      status: category === "Fraud Report" ? "In Review" : "Open",
      createdAt: new Date().toISOString(),
    };

    try {
      const userRef = doc(db, "users", authUser.uid);
      const snap = await getDoc(userRef);
      const current =
        snap.exists() && Array.isArray(snap.data().supportTickets)
          ? snap.data().supportTickets
          : [];
      const currentNotifs =
        snap.exists() && Array.isArray(snap.data().notifications)
          ? snap.data().notifications
          : [];

      const updatedTickets = [ticket, ...current];
      const newNotif = {
        id: `notif_${Date.now()}`,
        title: `Ticket ${ticket.id} (${ticket.status})`,
        message: `Support request "${ticket.subject}" has been logged.`,
        type: "info",
        read: false,
        createdAt: new Date().toISOString(),
      };

      await setDoc(
        userRef,
        {
          supportTickets: updatedTickets,
          notifications: [newNotif, ...currentNotifs].slice(0, 30),
        },
        { merge: true }
      );

      setSubject("");
      setCategory(CATEGORIES[0]);
      setPriority("Normal");
      setSelectedTxId("");
      setMessage("");
      setPhone("");
      setStatusBanner("Support request submitted successfully.");
    } catch (err) {
      console.error("Error submitting ticket:", err);
      setStatusBanner("Failed to submit support request. Please try again later.");
    } finally {
      setSending(false);
    }
  };

  const handleCopySupportEmail = async () => {
    const email = "support@safepayai.example";
    try {
      await navigator.clipboard?.writeText(email);
      setStatusBanner(`Support email copied: ${email}`);
    } catch {
      window.location.href = `mailto:${email}`;
    }
  };

  const mergedHeaderUser = userData
    ? { ...userData, photoURL: userData.photoURL || authUser?.photoURL }
    : authUser;

  return (
    <div className="flex min-h-screen bg-gray-900 text-white">
      <aside className="hidden md:flex flex-col w-72 min-h-screen border-r border-gray-800 bg-gray-900">
        <SidebarContent />
      </aside>

      <div className="flex-1 p-6 overflow-y-auto">
        <Header user={mergedHeaderUser} />

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="flex flex-wrap items-center justify-between gap-3 mb-6"
        >
          <div className="flex items-center space-x-4 mt-4">
            <div className="h-12 w-12 rounded-full bg-gradient-to-r from-green-500 to-emerald-600 flex items-center justify-center text-white text-lg font-semibold">
              <LifeBuoy className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-blue-400">Help & Support</h2>
              <p className="text-sm text-gray-400">
                Get help, dispute transactions, or report fraud.
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <Button onClick={handleCopySupportEmail} className="flex items-center space-x-2">
              <Mail className="h-4 w-4" />
              <span>support@safepayai.example</span>
            </Button>
            <Button
              variant="ghost"
              onClick={() => navigator.clipboard?.writeText("+91 9876543210")}
            >
              <Phone className="h-4 w-4" />
              <span className="ml-2 text-sm text-gray-300">+91 98765 43210</span>
            </Button>
          </div>
        </motion.div>

        {statusBanner && (
          <div className="mb-4 p-3 rounded-lg bg-blue-500/15 border border-blue-500/40 text-blue-200 text-sm">
            {statusBanner}
          </div>
        )}

        {/* FAQ */}
        <Card className="bg-gray-800 border-gray-700 mb-6">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-blue-400">
              Frequently Asked Questions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {FAQS.map((f, i) => (
                <div key={i} className="p-3 rounded border border-gray-800 bg-gray-900">
                  <div className="text-sm font-medium text-white">{f.q}</div>
                  <div className="text-xs text-gray-400 mt-1">{f.a}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Submit a Request */}
        <Card className="bg-gray-800 border-gray-700 mb-6">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-green-400">
              Submit a Request
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmitTicket} className="space-y-3">
              <div>
                <label className="text-sm text-gray-300">Related Transaction (optional)</label>
                <select
                  value={selectedTxId}
                  onChange={(e) => setSelectedTxId(e.target.value)}
                  className="w-full mt-1 p-2 rounded bg-gray-900 border border-gray-700 text-white text-sm"
                >
                  <option value="">-- None --</option>
                  {transactions.slice(0, 20).map((t) => (
                    <option key={t.id} value={t.txId}>
                      {t.txId} • {t.partyUPI} • {formatCurrency(t.amount)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-sm text-gray-300">Subject</label>
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full mt-1 p-2 rounded bg-gray-900 border border-gray-700 text-white"
                  placeholder="Briefly describe the issue"
                  required
                />
              </div>

              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="text-sm text-gray-300">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full mt-1 p-2 rounded bg-gray-900 border border-gray-700 text-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="w-36">
                  <label className="text-sm text-gray-300">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="w-full mt-1 p-2 rounded bg-gray-900 border border-gray-700 text-white"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-sm text-gray-300">Phone (optional)</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  type="tel"
                  className="w-full mt-1 p-2 rounded bg-gray-900 border border-gray-700 text-white"
                  placeholder="+91 98765 43210"
                />
              </div>

              <div>
                <label className="text-sm text-gray-300">Message</label>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={4}
                  className="w-full mt-1 p-2 rounded bg-gray-900 border border-gray-700 text-white"
                  placeholder="Describe your issue or request in detail."
                  required
                />
              </div>

              <div className="flex justify-end">
                <Button type="submit" className="flex items-center space-x-2" disabled={sending}>
                  <MessageCircle className="h-4 w-4" />
                  <span>{sending ? "Sending..." : "Send Request"}</span>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Your Submitted Requests */}
        <Card className="bg-gray-800 border-gray-700">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-purple-400">
              Your Support Requests
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-gray-400">Loading your tickets...</div>
            ) : tickets.length === 0 ? (
              <div className="text-gray-400">
                You have no support requests. Submit one above.
              </div>
            ) : (
              <div className="space-y-3">
                {tickets.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-3 bg-gray-900 border border-gray-800 rounded p-3"
                  >
                    <div>
                      <div className="text-sm font-medium text-white">{t.subject}</div>
                      <div className="text-xs text-gray-400">
                        {t.category} • {t.priority}
                        {t.txId ? ` • Tx: ${t.txId}` : ""} •{" "}
                        {new Date(t.createdAt).toLocaleString("en-IN")}
                      </div>
                      <div className="text-xs text-gray-500 mt-1">{t.message}</div>
                      {t.phone && <div className="text-xs text-gray-500 mt-1">📞 {t.phone}</div>}
                    </div>
                    <Badge className={ticketStatusBadge(t.status)}>{t.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default HelpSupport;
