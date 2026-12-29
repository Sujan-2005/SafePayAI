import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../components/logic/firebase";
import mappedTransactions from "../components/logic/mapped_transactions.json";

export const API_URL = (
  import.meta.env.VITE_API_URL || "http://127.0.0.1:5000"
).replace(/\/+$/, "");

export const DEFAULT_BALANCE = 25000;
export const DEFAULT_DAILY_LIMIT = 50000;

export const CATEGORIES = [
  "Rent",
  "Utilities",
  "Groceries",
  "Entertainment",
  "Food",
  "Transport",
  "Shopping",
  "Bills",
  "Other",
];

export const FEATURE_KEYS = [
  "Transaction Amount",
  "Transaction Frequency",
  "Recipient Blacklist Status",
  "Device Fingerprinting",
  "VPN or Proxy Usage",
  "Behavioral Biometrics",
  "Time Since Last Transaction",
  "Social Trust Score",
  "Account Age",
  "High-Risk Transaction Times",
  "Past Fraudulent Behavior Flags",
  "Location-Inconsistent Transactions",
  "Normalized Transaction Amount",
  "Transaction Context Anomalies",
  "Fraud Complaints Count",
  "Merchant Category Mismatch",
  "User Daily Limit Exceeded",
  "Recent High-Value Transaction Flags",
  "Recipient Verification Status_suspicious",
  "Recipient Verification Status_verified",
  "Geo-Location Flags_normal",
  "Geo-Location Flags_unusual",
];

export const formatCurrency = (n) =>
  `₹${Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const generateTxId = () => {
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `UTR${Date.now()}${rand}`;
};

export const generateUPIId = (name = "user") => {
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const cleanName =
    String(name || "user")
      .split(" ")[0]
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "") || "user";
  return `${cleanName}${randomSuffix}@expressbank`;
};

export const getRandomMappedSample = () => {
  const idx = Math.floor(Math.random() * mappedTransactions.length);
  const sample = mappedTransactions[idx];
  // In mapped_transactions.json, `user_friendly` holds the 22 numeric/boolean model features
  // and `model_processed` holds the human-readable summary fields.
  const hasOneHot =
    sample?.user_friendly &&
    "Recipient Verification Status_verified" in sample.user_friendly;

  if (hasOneHot) {
    return {
      modelData: sample.user_friendly,
      transactionDetails: sample.model_processed,
    };
  }
  return {
    modelData: sample?.model_processed || {},
    transactionDetails: sample?.user_friendly || {},
  };
};

export const extractFeaturesFromModelData = (modelData = {}, fallbackDetails = {}) => {
  const src = { ...fallbackDetails, ...modelData };
  return FEATURE_KEYS.map((key) => {
    if (key === "Recipient Verification Status_suspicious") {
      if (key in src) return Number(Boolean(src[key]));
      return src["Recipient Verification Status"] === "suspicious" ? 1 : 0;
    }
    if (key === "Recipient Verification Status_verified") {
      if (key in src) return Number(Boolean(src[key]));
      return src["Recipient Verification Status"] === "verified" ? 1 : 0;
    }
    if (key === "Geo-Location Flags_normal") {
      if (key in src) return Number(Boolean(src[key]));
      return src["Geo-Location Flags"] === "normal" ? 1 : 0;
    }
    if (key === "Geo-Location Flags_unusual") {
      if (key in src) return Number(Boolean(src[key]));
      return src["Geo-Location Flags"] === "unusual" ? 1 : 0;
    }
    const val = Number(src[key] ?? 0);
    return Number.isFinite(val) ? val : 0;
  });
};

export const computeRiskReasons = (modelData = {}, transactionDetails = {}, riskLevel = "LOW") => {
  const reasons = [];
  const src = { ...transactionDetails, ...modelData };

  if (Number(src["Recipient Blacklist Status"]) > 0) {
    reasons.push("Recipient UPI is flagged on blacklist");
  }
  if (Number(src["Past Fraudulent Behavior Flags"]) > 0) {
    reasons.push("Past fraudulent behavior flags detected");
  }
  if (Number(src["Fraud Complaints Count"]) > 0) {
    reasons.push("Prior fraud complaints reported against recipient");
  }
  if (Number(src["VPN or Proxy Usage"]) > 0) {
    reasons.push("VPN or proxy usage detected in transaction profile");
  }
  if (
    Boolean(src["Geo-Location Flags_unusual"]) ||
    src["Geo-Location Flags"] === "unusual" ||
    Number(src["Location-Inconsistent Transactions"]) > 0
  ) {
    reasons.push("Unusual or inconsistent geo-location activity");
  }
  if (
    Boolean(src["Recipient Verification Status_suspicious"]) ||
    src["Recipient Verification Status"] === "suspicious"
  ) {
    reasons.push("Recipient verification status marked suspicious");
  }
  if (Number(src["High-Risk Transaction Times"]) > 0) {
    reasons.push("Transaction pattern occurs during high-risk hours");
  }
  if (Number(src["Recent High-Value Transaction Flags"]) > 0) {
    reasons.push("Recent high-value transaction anomaly");
  }
  if (Number(src["User Daily Limit Exceeded"]) > 0) {
    reasons.push("Daily limit exceeded flag");
  }
  if (Number(src["Merchant Category Mismatch"]) > 0) {
    reasons.push("Merchant category mismatch detected");
  }

  if (reasons.length === 0) {
    if (riskLevel === "LOW") {
      reasons.push("Verified recipient profile with normal transaction patterns");
    } else if (riskLevel === "MEDIUM") {
      reasons.push("Moderate behavioral anomaly score from ML model");
    } else {
      reasons.push("High anomaly probability predicted by Random Forest model");
    }
  }

  return reasons;
};

export const normalizeCategory = (raw) => {
  if (!raw) return "Other";
  const match = CATEGORIES.find((c) => c.toLowerCase() === String(raw).trim().toLowerCase());
  return match || "Other";
};

export const parseFirestoreDate = (value) => {
  if (!value) return new Date();
  if (value instanceof Date) return value;
  if (typeof value?.toDate === "function") return value.toDate();
  if (typeof value?.seconds === "number") return new Date(value.seconds * 1000);
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
};

export const normalizeTransaction = (docSnap, currentUserUpi) => {
  const data = typeof docSnap.data === "function" ? docSnap.data() : docSnap;
  const id = docSnap.id || data.id || data.txId;
  const date = parseFirestoreDate(data.createdAt || data.date);
  const isIncoming =
    Boolean(currentUserUpi) &&
    data.recipientUPI === currentUserUpi &&
    data.senderUPI !== currentUserUpi;

  const type = isIncoming ? "CREDIT" : "DEBIT";
  const partyUPI = isIncoming ? data.senderUPI : data.recipientUPI;
  const partyName = isIncoming
    ? data.senderName || data.senderUPI
    : data.recipientName || data.recipientUPI;

  return {
    id,
    txId: data.txId || id,
    senderUid: data.senderUid || null,
    senderUPI: data.senderUPI || "",
    senderName: data.senderName || data.senderUPI || "Unknown",
    recipientUid: data.recipientUid || null,
    recipientUPI: data.recipientUPI || "",
    recipientName: data.recipientName || data.recipientUPI || "Unknown",
    partyUPI: partyUPI || "",
    partyName: partyName || "Unknown",
    amount: Number(data.amount || 0),
    category: normalizeCategory(data.category || data.remarks),
    remarks: data.remarks || data.category || "Payment",
    type,
    status: data.status || "SUCCESS",
    riskScore: typeof data.riskScore === "number" ? data.riskScore : 0.08,
    riskLevel: data.riskLevel || "LOW",
    riskReasons: Array.isArray(data.riskReasons) ? data.riskReasons : [],
    cashback: Number(data.cashback || 0),
    date,
  };
};

export const ensureUserDocument = async (firebaseUser) => {
  if (!firebaseUser) return null;
  const userRef = doc(db, "users", firebaseUser.uid);
  const snap = await getDoc(userRef);

  if (!snap.exists()) {
    const upiId = generateUPIId(firebaseUser.displayName || "user");
    const { modelData, transactionDetails } = getRandomMappedSample();
    const newUser = {
      uid: firebaseUser.uid,
      displayName: firebaseUser.displayName || "SafePay User",
      name: firebaseUser.displayName || "SafePay User",
      email: firebaseUser.email || "",
      phone: "",
      photoURL: firebaseUser.photoURL || "",
      upiId,
      balance: DEFAULT_BALANCE,
      cashbackEarned: 0,
      dailyLimit: DEFAULT_DAILY_LIMIT,
      beneficiaries: [],
      notifications: [
        {
          id: `notif_${Date.now()}`,
          title: "Welcome to SafePayAI",
          message: `Your UPI ID ${upiId} is active with ₹${DEFAULT_BALANCE.toLocaleString("en-IN")} starting balance.`,
          type: "info",
          read: false,
          createdAt: new Date().toISOString(),
        },
      ],
      supportTickets: [],
      transactionDetails,
      modelData,
      createdAt: serverTimestamp(),
    };
    await setDoc(userRef, newUser);
    return newUser;
  }

  const existing = snap.data();
  const patch = {};
  if (typeof existing.balance !== "number") patch.balance = DEFAULT_BALANCE;
  if (typeof existing.cashbackEarned !== "number") patch.cashbackEarned = 0;
  if (typeof existing.dailyLimit !== "number") patch.dailyLimit = DEFAULT_DAILY_LIMIT;
  if (!existing.displayName && existing.name) patch.displayName = existing.name;
  if (!existing.name && existing.displayName) patch.name = existing.displayName;
  if (!Array.isArray(existing.beneficiaries)) patch.beneficiaries = [];
  if (!Array.isArray(existing.notifications)) patch.notifications = [];
  if (!Array.isArray(existing.supportTickets)) patch.supportTickets = [];
  if (!existing.upiId) patch.upiId = generateUPIId(existing.displayName || firebaseUser.displayName || "user");
  if (!existing.modelData || !existing.transactionDetails) {
    const { modelData, transactionDetails } = getRandomMappedSample();
    if (!existing.modelData) patch.modelData = modelData;
    if (!existing.transactionDetails) patch.transactionDetails = transactionDetails;
  }

  if (Object.keys(patch).length > 0) {
    await updateDoc(userRef, patch);
  }
  return { ...existing, ...patch };
};
