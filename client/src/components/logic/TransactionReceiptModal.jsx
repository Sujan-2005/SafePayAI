import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Copy,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "../../utils/transactions";

const riskBadgeClass = (level) => {
  if (level === "HIGH") return "bg-red-500/20 text-red-400 border-red-500/40";
  if (level === "MEDIUM") return "bg-yellow-500/20 text-yellow-400 border-yellow-500/40";
  return "bg-green-500/20 text-green-400 border-green-500/40";
};

const TransactionReceiptModal = ({ transaction, onClose }) => {
  const navigate = useNavigate();

  if (!transaction) return null;

  const isCredit = transaction.type === "CREDIT";
  const riskPercent = Math.round((Number(transaction.riskScore || 0)) * 100);

  const handleDispute = () => {
    const params = new URLSearchParams({
      txId: transaction.txId || transaction.id,
      upi: transaction.partyUPI || transaction.recipientUPI || "",
    });
    onClose();
    navigate(`/help-support?${params.toString()}`);
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.94, opacity: 0, y: 16 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.94, opacity: 0, y: 16 }}
          className="w-full max-w-md bg-gray-900 border border-gray-700 rounded-xl shadow-2xl overflow-hidden text-white"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800 bg-gray-800/60">
            <div className="flex items-center gap-2">
              {isCredit ? (
                <ArrowDownLeft className="h-5 w-5 text-green-400" />
              ) : (
                <ArrowUpRight className="h-5 w-5 text-red-400" />
              )}
              <h3 className="text-lg font-semibold">Transaction Receipt</h3>
            </div>
            <Button variant="ghost" size="icon" onClick={onClose} className="text-gray-400 hover:text-white">
              <X className="h-5 w-5" />
            </Button>
          </div>

          <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto bg-gray-900 [color-scheme:dark]">
            <div className="text-center py-2">
              <p className={`text-3xl font-bold ${isCredit ? "text-green-400" : "text-red-400"}`}>
                {isCredit ? "+" : "-"}
                {formatCurrency(transaction.amount)}
              </p>
              <div className="flex items-center justify-center gap-2 mt-2">
                <Badge className="bg-blue-500/20 text-blue-300 border-blue-500/30">
                  {transaction.status || "SUCCESS"}
                </Badge>
                <Badge className={riskBadgeClass(transaction.riskLevel)}>
                  {transaction.riskLevel || "LOW"} RISK ({riskPercent}%)
                </Badge>
              </div>
            </div>

            <div className="space-y-2.5 bg-gray-800/50 border border-gray-800 rounded-lg p-4 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-gray-400">UTR / Tx ID</span>
                <button
                  type="button"
                  onClick={() => navigator.clipboard?.writeText(transaction.txId || transaction.id)}
                  className="flex items-center gap-1.5 text-gray-200 font-mono text-xs hover:text-blue-400"
                >
                  <span>{transaction.txId || transaction.id}</span>
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex justify-between gap-2">
                <span className="text-gray-400">Date & Time</span>
                <span className="text-gray-200 text-right">
                  {transaction.date ? new Date(transaction.date).toLocaleString("en-IN") : "-"}
                </span>
              </div>

              <div className="flex justify-between gap-2">
                <span className="text-gray-400">From</span>
                <span className="text-gray-200 text-right">{transaction.senderUPI}</span>
              </div>

              <div className="flex justify-between gap-2">
                <span className="text-gray-400">To</span>
                <span className="text-gray-200 text-right">{transaction.recipientUPI}</span>
              </div>

              <div className="flex justify-between gap-2">
                <span className="text-gray-400">Category</span>
                <span className="text-gray-200">{transaction.category || "Other"}</span>
              </div>

              <div className="flex justify-between gap-2">
                <span className="text-gray-400">Remarks</span>
                <span className="text-gray-200 text-right">{transaction.remarks || "-"}</span>
              </div>

              {Number(transaction.cashback || 0) > 0 && (
                <div className="flex justify-between gap-2">
                  <span className="text-gray-400">Cashback Earned</span>
                  <span className="text-green-400 font-medium">
                    +{formatCurrency(transaction.cashback)}
                  </span>
                </div>
              )}
            </div>

            <div className="bg-gray-800/50 border border-gray-800 rounded-lg p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-400 mb-2">
                {transaction.riskLevel === "HIGH" ? (
                  <ShieldAlert className="h-4 w-4 text-red-400" />
                ) : (
                  <ShieldCheck className="h-4 w-4 text-green-400" />
                )}
                <span>ML Risk Snapshot</span>
              </div>
              <ul className="space-y-1 text-xs text-gray-300">
                {(transaction.riskReasons?.length
                  ? transaction.riskReasons
                  : ["Verified via SafePayAI Random Forest model"]
                ).map((reason, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-blue-400 mt-0.5 shrink-0" />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 px-5 py-4 border-t border-gray-800 bg-gray-800/40">
            <Button
              variant="outline"
              onClick={handleDispute}
              className="flex-1 border-red-500/40 text-red-400 hover:bg-red-500/10 hover:text-red-300"
            >
              <AlertTriangle className="h-4 w-4 mr-2" />
              Dispute / Report Issue
            </Button>
            <Button onClick={onClose} className="bg-blue-600 hover:bg-blue-700 text-white">
              Close
            </Button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export default TransactionReceiptModal;
