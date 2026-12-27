import {
  collection,
  doc,
  getDocs,
  query,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "../components/logic/firebase";
import mappedTransactions from "../components/logic/mapped_transactions.json";
import { DEFAULT_BALANCE, DEFAULT_DAILY_LIMIT } from "./transactions";

const DEMO_USERS = [
  { id: "demo_rahul", name: "Rahul Sharma", upiId: "rahul@expressbank", highRisk: false },
  { id: "demo_priya", name: "Priya Nair", upiId: "priya@expressbank", highRisk: false },
  { id: "demo_karan", name: "Karan Verma", upiId: "karan8910@yesbank", highRisk: true },
  { id: "demo_zomato", name: "Zomato Orders", upiId: "zomato@upi", highRisk: false },
  { id: "demo_bescom", name: "BESCOM Power", upiId: "bescom@upi", highRisk: false },
  { id: "demo_aarav", name: "Aarav Mehta", upiId: "aarav@expressbank", highRisk: false },
  { id: "demo_sneha", name: "Sneha Iyer", upiId: "sneha@expressbank", highRisk: false },
  { id: "demo_amazon", name: "Amazon Pay", upiId: "amazon@upi", highRisk: false },
  { id: "demo_rohan", name: "Rohan Das", upiId: "rohan9911@yesbank", highRisk: true },
  { id: "demo_meera", name: "Meera Krishnan", upiId: "meera@expressbank", highRisk: false },
];

const pickSampleByLabel = (targetLabel, offset = 0) => {
  const matches = mappedTransactions.filter(
    (item) => Number(item?.user_friendly?.Label ?? item?.model_processed?.Label ?? 0) === targetLabel
  );
  const pool = matches.length ? matches : mappedTransactions;
  const sample = pool[offset % pool.length];
  return {
    modelData: sample.user_friendly,
    transactionDetails: sample.model_processed,
  };
};

const LEDGER_TEMPLATES = [
  { type: "CREDIT", partyName: "TechCorp Payroll", partyUPI: "payroll@expressbank", amount: 42000, category: "Other", remarks: "Monthly Salary", daysAgo: 165, riskScore: 0.04, riskLevel: "LOW" },
  { type: "DEBIT", partyName: "Aarav Mehta", partyUPI: "aarav@expressbank", amount: 11500, category: "Rent", remarks: "House Rent", daysAgo: 162, riskScore: 0.07, riskLevel: "LOW" },
  { type: "DEBIT", partyName: "Zomato Orders", partyUPI: "zomato@upi", amount: 540, category: "Food", remarks: "Dinner order", daysAgo: 158, riskScore: 0.06, riskLevel: "LOW" },
  { type: "DEBIT", partyName: "BESCOM Power", partyUPI: "bescom@upi", amount: 1850, category: "Utilities", remarks: "Electricity Bill", daysAgo: 150, riskScore: 0.05, riskLevel: "LOW" },
  { type: "DEBIT", partyName: "Amazon Pay", partyUPI: "amazon@upi", amount: 2499, category: "Shopping", remarks: "Headphones", daysAgo: 141, riskScore: 0.11, riskLevel: "LOW" },
  { type: "CREDIT", partyName: "TechCorp Payroll", partyUPI: "payroll@expressbank", amount: 42000, category: "Other", remarks: "Monthly Salary", daysAgo: 135, riskScore: 0.04, riskLevel: "LOW" },
  { type: "DEBIT", partyName: "Aarav Mehta", partyUPI: "aarav@expressbank", amount: 11500, category: "Rent", remarks: "House Rent", daysAgo: 132, riskScore: 0.07, riskLevel: "LOW" },
  { type: "DEBIT", partyName: "Metro Transit", partyUPI: "metro@upi", amount: 420, category: "Transport", remarks: "Metro pass", daysAgo: 125, riskScore: 0.05, riskLevel: "LOW" },
  { type: "DEBIT", partyName: "FreshMart", partyUPI: "freshmart@upi", amount: 1680, category: "Groceries", remarks: "Weekly groceries", daysAgo: 118, riskScore: 0.06, riskLevel: "LOW" },
  { type: "CREDIT", partyName: "Priya Nair", partyUPI: "priya@expressbank", amount: 1800, category: "Other", remarks: "Trip split", daysAgo: 112, riskScore: 0.08, riskLevel: "LOW" },
  { type: "DEBIT", partyName: "BookMyShow", partyUPI: "bms@upi", amount: 780, category: "Entertainment", remarks: "Movie tickets", daysAgo: 105, riskScore: 0.09, riskLevel: "LOW" },
  { type: "CREDIT", partyName: "TechCorp Payroll", partyUPI: "payroll@expressbank", amount: 42000, category: "Other", remarks: "Monthly Salary", daysAgo: 98, riskScore: 0.04, riskLevel: "LOW" },
  { type: "DEBIT", partyName: "Aarav Mehta", partyUPI: "aarav@expressbank", amount: 11500, category: "Rent", remarks: "House Rent", daysAgo: 95, riskScore: 0.07, riskLevel: "LOW" },
  { type: "DEBIT", partyName: "BESCOM Power", partyUPI: "bescom@upi", amount: 2120, category: "Bills", remarks: "Electricity & Broadband", daysAgo: 88, riskScore: 0.05, riskLevel: "LOW" },
  { type: "DEBIT", partyName: "Zomato Orders", partyUPI: "zomato@upi", amount: 690, category: "Food", remarks: "Lunch combo", daysAgo: 81, riskScore: 0.06, riskLevel: "LOW" },
  { type: "DEBIT", partyName: "Uber India", partyUPI: "uber@upi", amount: 385, category: "Transport", remarks: "Airport ride", daysAgo: 74, riskScore: 0.08, riskLevel: "LOW" },
  { type: "CREDIT", partyName: "TechCorp Payroll", partyUPI: "payroll@expressbank", amount: 42000, category: "Other", remarks: "Monthly Salary", daysAgo: 65, riskScore: 0.04, riskLevel: "LOW" },
  { type: "DEBIT", partyName: "Aarav Mehta", partyUPI: "aarav@expressbank", amount: 11500, category: "Rent", remarks: "House Rent", daysAgo: 62, riskScore: 0.07, riskLevel: "LOW" },
  { type: "DEBIT", partyName: "Amazon Pay", partyUPI: "amazon@upi", amount: 3299, category: "Shopping", remarks: "Running shoes", daysAgo: 55, riskScore: 0.14, riskLevel: "LOW" },
  { type: "DEBIT", partyName: "FreshMart", partyUPI: "freshmart@upi", amount: 1940, category: "Groceries", remarks: "Monthly pantry", daysAgo: 46, riskScore: 0.06, riskLevel: "LOW" },
  { type: "CREDIT", partyName: "Rahul Sharma", partyUPI: "rahul@expressbank", amount: 2500, category: "Other", remarks: "Freelance design", daysAgo: 38, riskScore: 0.09, riskLevel: "LOW" },
  { type: "CREDIT", partyName: "TechCorp Payroll", partyUPI: "payroll@expressbank", amount: 42000, category: "Other", remarks: "Monthly Salary", daysAgo: 31, riskScore: 0.04, riskLevel: "LOW" },
  { type: "DEBIT", partyName: "Aarav Mehta", partyUPI: "aarav@expressbank", amount: 11500, category: "Rent", remarks: "House Rent", daysAgo: 28, riskScore: 0.07, riskLevel: "LOW" },
  { type: "DEBIT", partyName: "BESCOM Power", partyUPI: "bescom@upi", amount: 1790, category: "Utilities", remarks: "Electricity Bill", daysAgo: 21, riskScore: 0.05, riskLevel: "LOW" },
  { type: "DEBIT", partyName: "Zomato Orders", partyUPI: "zomato@upi", amount: 860, category: "Food", remarks: "Weekend dinner", daysAgo: 14, riskScore: 0.06, riskLevel: "LOW" },
  { type: "DEBIT", partyName: "Sneha Iyer", partyUPI: "sneha@expressbank", amount: 1200, category: "Entertainment", remarks: "Concert pass", daysAgo: 9, riskScore: 0.12, riskLevel: "LOW" },
  { type: "DEBIT", partyName: "Karan Verma", partyUPI: "karan8910@yesbank", amount: 450, category: "Other", remarks: "Quick transfer", daysAgo: 5, riskScore: 0.84, riskLevel: "HIGH" },
  { type: "DEBIT", partyName: "Uber India", partyUPI: "uber@upi", amount: 295, category: "Transport", remarks: "Office commute", daysAgo: 2, riskScore: 0.06, riskLevel: "LOW" },
];

export async function seedDemoData(authUser, userData) {
  if (!authUser || !userData?.upiId) {
    throw new Error("Please sign in before seeding demo data.");
  }

  // 1. Seed 10 demo users idempotently
  for (let i = 0; i < DEMO_USERS.length; i++) {
    const u = DEMO_USERS[i];
    const { modelData, transactionDetails } = pickSampleByLabel(u.highRisk ? 1 : 0, i);
    await setDoc(
      doc(db, "users", u.id),
      {
        uid: u.id,
        displayName: u.name,
        name: u.name,
        email: `${u.id}@demo.safepayai.in`,
        photoURL: "",
        upiId: u.upiId,
        balance: DEFAULT_BALANCE,
        cashbackEarned: 0,
        dailyLimit: DEFAULT_DAILY_LIMIT,
        beneficiaries: [],
        notifications: [],
        modelData,
        transactionDetails,
        isDemo: true,
      },
      { merge: true }
    );
  }

  // 2. Check if demo transactions already exist for this user
  const existingQ = query(
    collection(db, "transactions"),
    where("senderUid", "==", authUser.uid)
  );
  const existingSnap = await getDocs(existingQ);
  const alreadySeeded = existingSnap.docs.some((d) =>
    String(d.data().txId || "").startsWith("UTR_DEMO_")
  );

  if (alreadySeeded) {
    return { seededUsers: DEMO_USERS.length, seededTx: 0, alreadySeeded: true };
  }

  // 3. Create 28 historical transactions across the past 6 months
  const batch = writeBatch(db);
  const now = Date.now();
  let netDelta = 0;
  let totalCashback = 0;

  LEDGER_TEMPLATES.forEach((tpl, idx) => {
    const createdDate = new Date(now - tpl.daysAgo * 24 * 60 * 60 * 1000);
    const txId = `UTR_DEMO_${authUser.uid.slice(0, 6)}_${idx + 1}`;
    const txRef = doc(db, "transactions", txId);

    const isCredit = tpl.type === "CREDIT";
    const cashback =
      !isCredit && tpl.riskLevel === "LOW"
        ? Math.round(tpl.amount * 0.015 * 100) / 100
        : 0;

    if (isCredit) {
      netDelta += tpl.amount;
    } else {
      netDelta -= tpl.amount;
      netDelta += cashback;
      totalCashback += cashback;
    }

    batch.set(txRef, {
      txId,
      senderUid: isCredit ? "demo_external" : authUser.uid,
      senderUPI: isCredit ? tpl.partyUPI : userData.upiId,
      senderName: isCredit ? tpl.partyName : userData.displayName || userData.name || "You",
      recipientUid: isCredit ? authUser.uid : null,
      recipientUPI: isCredit ? userData.upiId : tpl.partyUPI,
      recipientName: isCredit ? userData.displayName || userData.name || "You" : tpl.partyName,
      amount: tpl.amount,
      category: tpl.category,
      remarks: tpl.remarks,
      type: tpl.type,
      status: tpl.riskLevel === "HIGH" ? "FLAGGED" : "SUCCESS",
      riskScore: tpl.riskScore,
      riskLevel: tpl.riskLevel,
      riskReasons:
        tpl.riskLevel === "HIGH"
          ? ["Recipient UPI is flagged on blacklist", "High anomaly probability predicted by Random Forest model"]
          : ["Verified recipient profile with normal transaction patterns"],
      cashback,
      createdAt: Timestamp.fromDate(createdDate),
    });
  });

  await batch.commit();

  // 4. Update user balance, cashbackEarned, and add starter beneficiaries if empty
  const baseBalance = DEFAULT_BALANCE;
  const computedBalance = Math.max(5000, Math.round((baseBalance + netDelta) * 100) / 100);
  const currentBeneficiaries = Array.isArray(userData.beneficiaries)
    ? userData.beneficiaries
    : [];

  const starterBeneficiaries =
    currentBeneficiaries.length > 0
      ? currentBeneficiaries
      : [
          {
            name: "Rahul Sharma",
            upi: "rahul@expressbank",
            bank: "Express Bank",
            phone: "+91 98765 11111",
            lastRiskLevel: "LOW",
            addedAt: new Date().toISOString(),
          },
          {
            name: "Priya Nair",
            upi: "priya@expressbank",
            bank: "Express Bank",
            phone: "+91 98765 22222",
            lastRiskLevel: "LOW",
            addedAt: new Date().toISOString(),
          },
          {
            name: "Karan Verma",
            upi: "karan8910@yesbank",
            bank: "Yes Bank",
            phone: "+91 98765 33333",
            lastRiskLevel: "HIGH",
            addedAt: new Date().toISOString(),
          },
        ];

  await updateDoc(doc(db, "users", authUser.uid), {
    balance: computedBalance,
    cashbackEarned: Math.round((Number(userData.cashbackEarned || 0) + totalCashback) * 100) / 100,
    beneficiaries: starterBeneficiaries,
  });

  return {
    seededUsers: DEMO_USERS.length,
    seededTx: LEDGER_TEMPLATES.length,
    alreadySeeded: false,
  };
}
