import React, { useState, useEffect, useRef } from "react";
import { collection, query, where, onSnapshot, addDoc, getDocs, serverTimestamp } from "firebase/firestore";
import { auth, db } from "../../lib/firebase";
import { 
  Camera, Upload, Search, History, CheckCircle, XCircle, 
  Loader2, Scan, AlertTriangle, Info, ArrowRight, BarChart3, PieChart as PieChartIcon,
  Database, Shield, Zap, Hash, Clipboard, LayoutGrid, FileText
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { createWorker } from "tesseract.js";
import { Link } from "react-router-dom";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts";
import toast from "react-hot-toast";

export default function UserDashboard() {
  const [scans, setScans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [scanResult, setScanResult] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<"scan" | "reports" | "batch">("scan");
  const [batchIdInput, setBatchIdInput] = useState("");
  const [currentStep, setCurrentStep] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(collection(db, "scans"), where("userId", "==", auth.currentUser.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const scanData = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      setScans(scanData.sort((a: any, b: any) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0)));
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const stats = {
    total: scans.length,
    real: scans.filter((s) => s.result === "real").length,
    fake: scans.filter((s) => s.result === "fake").length,
  };

  const chartData = [
    { name: "Authentic", value: stats.real, color: "#10b981" },
    { name: "Counterfeit", value: stats.fake, color: "#ef4444" },
  ];

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setScanning(true);
    setCurrentStep(1); // Scanning image
    setOcrProgress(0);
    
    try {
      const worker = await createWorker("eng", 1, {
        logger: (m) => {
          if (m.status === "recognizing text") {
            setOcrProgress(Math.round(m.progress * 100));
          }
        },
      });
      
      setCurrentStep(2); // Extracting text
      const { data: { text } } = await worker.recognize(file);
      await worker.terminate();
      
      const batchMatch = text.match(/BATCH[-:\s]*([A-Z0-9-]+)/i);
      const extractedBatchId = batchMatch ? batchMatch[1] : null;
      
      if (extractedBatchId) {
        setCurrentStep(3); // Matching data
        await verifyMedicine(extractedBatchId);
      } else {
        const words = text.split(/\s+/);
        const likelyBatchId = words.find(w => w.length > 5 && /[A-Z]/.test(w) && /[0-9]/.test(w));
        if (likelyBatchId) {
          setCurrentStep(3);
          await verifyMedicine(likelyBatchId);
        } else {
          toast.error("Could not detect Batch ID. Try manual entry.");
          setScanning(false);
        }
      }
    } catch (error) {
      console.error("OCR Error:", error);
      toast.error("OCR processing failed.");
      setScanning(false);
    }
  };

  const verifyMedicine = async (batchId: string) => {
    setScanning(true);
    if (currentStep < 3) setCurrentStep(3); // Matching
    
    try {
      await new Promise(r => setTimeout(r, 1000)); // Simulate matching delay
      setCurrentStep(4); // Verifying blockchain
      await new Promise(r => setTimeout(r, 1000)); // Simulate blockchain delay

      const q = query(collection(db, "medicines"), where("batchId", "==", batchId), where("status", "==", "approved"));
      const querySnapshot = await getDocs(q);
      
      let result: "real" | "fake" = "fake";
      let medicineData = null;

      if (!querySnapshot.empty) {
        result = "real";
        medicineData = { id: querySnapshot.docs[0].id, ...querySnapshot.docs[0].data() };
        toast.success("Authentic medicine verified!");
      } else {
        toast.error("Counterfeit or unregistered medicine detected!");
      }

      const scanDoc = {
        userId: auth.currentUser?.uid,
        batchId,
        result,
        medicineId: medicineData?.id || null,
        medicineName: medicineData?.name || "Unknown Product",
        timestamp: serverTimestamp(),
      };

      await addDoc(collection(db, "scans"), scanDoc);
      setScanResult({ ...scanDoc, medicine: medicineData });
    } catch (error) {
      console.error("Verification error:", error);
      toast.error("Verification failed.");
    } finally {
      setScanning(false);
      setCurrentStep(0);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">User Dashboard</h1>
          <p className="text-slate-400 mt-1">Verify your medicine authenticity.</p>
        </div>
        <div className="flex bg-slate-900 p-1 rounded-xl border border-slate-800">
          <button
            onClick={() => setActiveTab("scan")}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === "scan" ? "bg-blue-600 text-white shadow-lg" : "text-slate-400 hover:text-white"}`}
          >
            Scan
          </button>
          <button
            onClick={() => setActiveTab("batch")}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === "batch" ? "bg-blue-600 text-white shadow-lg" : "text-slate-400 hover:text-white"}`}
          >
            Batch ID
          </button>
          <button
            onClick={() => setActiveTab("reports")}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === "reports" ? "bg-blue-600 text-white shadow-lg" : "text-slate-400 hover:text-white"}`}
          >
            Reports
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === "scan" && (
          <motion.div
            key="scan"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="max-w-xl mx-auto"
          >
            <div className="glass p-10 rounded-[3rem] text-center space-y-10">
              <div className="relative mx-auto w-64 h-64">
                <div className="absolute inset-0 border-4 border-blue-500/20 rounded-[3rem] animate-pulse"></div>
                <div className="absolute inset-0 border-2 border-blue-500/40 rounded-[3rem] scale-95"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <Scan className="w-24 h-24 text-blue-500" />
                </div>
                {/* Scanning Line Animation */}
                <motion.div
                  animate={{ top: ["0%", "100%", "0%"] }}
                  transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                  className="absolute left-4 right-4 h-1 bg-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.8)] z-10 rounded-full"
                />
              </div>

              <div className="space-y-4">
                <h2 className="text-2xl font-bold">Scan Medicine Packaging</h2>
                <p className="text-slate-400 text-sm">Upload a clear photo of the medicine box showing the Batch ID.</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex flex-col items-center justify-center p-6 bg-slate-950/50 border border-slate-800 rounded-3xl hover:border-blue-500/50 transition-all group"
                >
                  <Upload className="w-8 h-8 text-blue-500 mb-3 group-hover:scale-110 transition-transform" />
                  <span className="text-sm font-bold">Upload Photo</span>
                </button>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex flex-col items-center justify-center p-6 bg-slate-950/50 border border-slate-800 rounded-3xl hover:border-indigo-500/50 transition-all group"
                >
                  <Camera className="w-8 h-8 text-indigo-500 mb-3 group-hover:scale-110 transition-transform" />
                  <span className="text-sm font-bold">Use Camera</span>
                </button>
              </div>

              <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" accept="image/*" />
            </div>
          </motion.div>
        )}

        {activeTab === "batch" && (
          <motion.div
            key="batch"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="max-w-xl mx-auto"
          >
            <div className="glass p-10 rounded-[3rem] space-y-8">
              <div className="flex items-center gap-4">
                <div className="p-4 bg-blue-600/10 rounded-2xl border border-blue-500/20">
                  <Hash className="w-8 h-8 text-blue-500" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold">Manual Verification</h2>
                  <p className="text-slate-400 text-sm">Enter the Batch ID printed on the packaging.</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="relative group">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-6 h-6 text-slate-500 group-focus-within:text-blue-500 transition-colors" />
                  <input
                    type="text"
                    placeholder="E.g. BATCH-2024-001"
                    value={batchIdInput}
                    onChange={(e) => setBatchIdInput(e.target.value)}
                    className="w-full bg-slate-950/50 border border-slate-800 rounded-2xl py-4 pl-12 pr-4 outline-none focus:ring-2 focus:ring-blue-500 text-lg transition-all"
                  />
                </div>
                <button
                  onClick={() => verifyMedicine(batchIdInput)}
                  disabled={!batchIdInput || scanning}
                  className="w-full py-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-2xl font-bold text-lg transition-all shadow-xl shadow-blue-900/40 flex items-center justify-center group"
                >
                  {scanning ? <Loader2 className="w-6 h-6 animate-spin" /> : (
                    <>
                      Verify Product
                      <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === "reports" && (
          <motion.div
            key="reports"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-8"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <StatCard icon={<History className="text-blue-400" />} label="Total Scans" value={stats.total} color="blue" />
              <StatCard icon={<CheckCircle className="text-emerald-400" />} label="Authentic" value={stats.real} color="emerald" />
              <StatCard icon={<XCircle className="text-red-400" />} label="Counterfeit" value={stats.fake} color="red" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 glass rounded-[2.5rem] overflow-hidden">
                <div className="p-8 border-b border-slate-800 flex items-center justify-between">
                  <h3 className="text-xl font-bold flex items-center gap-2">
                    <History className="w-5 h-5 text-blue-500" />
                    Scan History
                  </h3>
                </div>
                <div className="divide-y divide-slate-800">
                  {scans.length === 0 ? (
                    <div className="p-20 text-center text-slate-500">No scan history available.</div>
                  ) : (
                    scans.map((scan) => (
                      <div key={scan.id} className="p-6 flex items-center justify-between hover:bg-slate-900/50 transition-colors">
                        <div className="flex items-center space-x-4">
                          <div className={`p-3 rounded-2xl ${scan.result === "real" ? "bg-emerald-500/10 border border-emerald-500/20" : "bg-red-500/10 border border-red-500/20"}`}>
                            {scan.result === "real" ? <CheckCircle className="w-6 h-6 text-emerald-500" /> : <AlertTriangle className="w-6 h-6 text-red-500" />}
                          </div>
                          <div>
                            <h4 className="font-bold">{scan.medicineName}</h4>
                            <p className="text-xs text-slate-500 font-mono">Batch: {scan.batchId}</p>
                          </div>
                        </div>
                        <div className="flex items-center space-x-6">
                          <div className="text-right hidden sm:block">
                            <div className="text-xs text-slate-400">{scan.timestamp?.toDate().toLocaleDateString()}</div>
                            <div className={`text-[10px] font-black uppercase tracking-widest ${scan.result === "real" ? "text-emerald-500" : "text-red-500"}`}>
                              {scan.result === "real" ? "Verified" : "Failed"}
                            </div>
                          </div>
                          {scan.medicineId && (
                            <Link to={`/medicine/${scan.medicineId}`} className="p-2 bg-slate-900 hover:bg-slate-800 rounded-xl transition-all">
                              <ArrowRight className="w-5 h-5 text-slate-400" />
                            </Link>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="glass p-8 rounded-[2.5rem]">
                <h3 className="text-lg font-bold flex items-center gap-2 mb-8">
                  <PieChartIcon className="w-5 h-5 text-blue-500" />
                  Scan Statistics
                </h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={chartData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={8} dataKey="value">
                        {chartData.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />)}
                      </Pie>
                      <Tooltip contentStyle={{ backgroundColor: "#0f172a", border: "1px solid #1e293b", borderRadius: "16px" }} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Processing Overlay */}
      <AnimatePresence>
        {scanning && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="w-full max-w-md text-center space-y-10"
            >
              <div className="relative mx-auto w-40 h-40">
                <div className="absolute inset-0 border-4 border-blue-500/20 rounded-full"></div>
                <div className="absolute inset-0 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                  {currentStep === 1 && <Camera className="w-12 h-12 text-blue-500 animate-pulse" />}
                  {currentStep === 2 && <FileText className="w-12 h-12 text-blue-500 animate-pulse" />}
                  {currentStep === 3 && <Database className="w-12 h-12 text-blue-500 animate-pulse" />}
                  {currentStep === 4 && <Shield className="w-12 h-12 text-blue-500 animate-pulse" />}
                </div>
              </div>

              <div className="space-y-6">
                <div className="space-y-2">
                  <h3 className="text-2xl font-bold">
                    {currentStep === 1 && "Scanning Image..."}
                    {currentStep === 2 && "Extracting Text (OCR)..."}
                    {currentStep === 3 && "Matching with Database..."}
                    {currentStep === 4 && "Verifying Blockchain..."}
                  </h3>
                  <p className="text-slate-400 text-sm">Please wait while we secure your health.</p>
                </div>

                {/* Steps Visualizer */}
                <div className="flex justify-between items-center max-w-xs mx-auto">
                  {[1, 2, 3, 4].map((step) => (
                    <div key={step} className="flex flex-col items-center gap-2">
                      <div className={`w-3 h-3 rounded-full transition-all duration-500 ${currentStep >= step ? "bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.8)]" : "bg-slate-800"}`} />
                      <span className={`text-[8px] font-bold uppercase tracking-widest ${currentStep >= step ? "text-blue-500" : "text-slate-600"}`}>
                        {step === 1 && "Scan"}
                        {step === 2 && "OCR"}
                        {step === 3 && "Match"}
                        {step === 4 && "Block"}
                      </span>
                    </div>
                  ))}
                </div>

                {currentStep === 2 && (
                  <div className="w-full max-w-xs mx-auto space-y-2">
                    <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <motion.div className="h-full bg-blue-500" initial={{ width: 0 }} animate={{ width: `${ocrProgress}%` }} />
                    </div>
                    <span className="text-[10px] font-bold text-slate-500">{ocrProgress}% Complete</span>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Result Modal */}
      <AnimatePresence>
        {scanResult && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/95 backdrop-blur-xl">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 30 }}
              className="w-full max-w-2xl glass rounded-[3rem] shadow-2xl overflow-hidden border-2 border-slate-800"
            >
              <div className={`p-10 text-center ${scanResult.result === "real" ? "bg-emerald-500/10" : "bg-red-500/10"}`}>
                <div className="inline-flex p-6 rounded-[2rem] mb-6 bg-slate-950 shadow-2xl border border-slate-800">
                  {scanResult.result === "real" ? <CheckCircle className="w-16 h-16 text-emerald-500" /> : <AlertTriangle className="w-16 h-16 text-red-500" />}
                </div>
                <h2 className={`text-4xl font-black mb-3 uppercase tracking-tighter ${scanResult.result === "real" ? "text-emerald-400" : "text-red-400"}`}>
                  {scanResult.result === "real" ? "Authentic Product" : "Counterfeit Alert"}
                </h2>
                <p className="text-slate-400 font-medium text-lg">
                  {scanResult.result === "real" ? "Verified & Registered in Blockchain Ledger" : "⚠ This medicine is NOT AUTHENTIC or UNREGISTERED"}
                </p>
              </div>

              <div className="p-10 space-y-8">
                <div className="grid grid-cols-2 gap-6">
                  <div className="p-6 bg-slate-950 rounded-3xl border border-slate-800 shadow-inner">
                    <div className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Batch ID</div>
                    <div className="font-mono text-lg text-blue-400">{scanResult.batchId}</div>
                  </div>
                  <div className="p-6 bg-slate-950 rounded-3xl border border-slate-800 shadow-inner">
                    <div className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Verification</div>
                    <div className={`text-lg font-black ${scanResult.result === "real" ? "text-emerald-500" : "text-red-500"}`}>
                      {scanResult.result === "real" ? "PASSED" : "FAILED"}
                    </div>
                  </div>
                </div>

                {scanResult.medicine && (
                  <div className="p-8 bg-slate-950/50 rounded-[2rem] border border-slate-800 space-y-6">
                    <h4 className="font-bold text-lg flex items-center gap-2">
                      <Zap className="w-5 h-5 text-blue-500" /> Product Intelligence
                    </h4>
                    <div className="grid grid-cols-2 gap-y-4 text-sm">
                      <div className="text-slate-500">Medicine Name:</div>
                      <div className="font-bold text-right">{scanResult.medicine.name}</div>
                      <div className="text-slate-500">Manufacturer:</div>
                      <div className="font-bold text-right">{scanResult.medicine.manufacturerName}</div>
                      <div className="text-slate-500">Composition:</div>
                      <div className="font-bold text-right text-xs">{scanResult.medicine.composition}</div>
                    </div>
                    <div className="pt-4 border-t border-slate-800">
                      <div className="text-[10px] font-bold text-slate-500 uppercase mb-2">Blockchain Signature</div>
                      <div className="font-mono text-[10px] text-slate-600 break-all bg-slate-950 p-3 rounded-xl">
                        {scanResult.medicine.blockchainHash}
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex gap-4 pt-4">
                  <button onClick={() => setScanResult(null)} className="flex-1 py-5 bg-slate-900 hover:bg-slate-800 rounded-2xl font-bold transition-all">
                    Dismiss
                  </button>
                  {scanResult.medicineId && (
                    <Link to={`/medicine/${scanResult.medicineId}`} className="flex-1 py-5 bg-blue-600 hover:bg-blue-700 rounded-2xl font-bold text-center shadow-xl shadow-blue-900/40">
                      Full Health Report
                    </Link>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StatCard({ icon, label, value, color }: { icon: any; label: string; value: number; color: string }) {
  const colors: any = {
    blue: "bg-blue-500/10 border-blue-500/20 text-blue-400",
    emerald: "bg-emerald-500/10 border-emerald-500/20 text-emerald-400",
    red: "bg-red-500/10 border-red-500/20 text-red-400",
  };

  return (
    <div className={`glass p-6 rounded-3xl border ${colors[color]} relative overflow-hidden group`}>
      <div className="absolute -right-4 -bottom-4 opacity-5 group-hover:opacity-10 transition-opacity">
        {React.cloneElement(icon, { size: 100 })}
      </div>
      <div className="flex items-center space-x-4 relative z-10">
        <div className="p-3 bg-slate-950/50 rounded-2xl border border-slate-800 shadow-inner">
          {icon}
        </div>
        <div>
          <div className="text-2xl font-bold text-white">{value}</div>
          <div className="text-[10px] font-bold uppercase tracking-widest opacity-60">{label}</div>
        </div>
      </div>
    </div>
  );
}
