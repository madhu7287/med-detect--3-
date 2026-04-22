import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { doc, getDoc, updateDoc, serverTimestamp } from "firebase/firestore";
import { auth, db } from "../lib/firebase";
import { 
  Shield, CheckCircle, XCircle, Loader2, Info, Zap, 
  AlertTriangle, Clock, User, Factory, FileText, 
  Activity, Pill, AlertCircle, Users, ArrowLeft,
  ChevronRight, Sparkles, Hash, History
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { QRCodeSVG } from "qrcode.react";
import { GoogleGenAI } from "@google/genai";
import toast from "react-hot-toast";

export default function MedicineDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [medicine, setMedicine] = useState<any>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [aiResult, setAiResult] = useState<any>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [showRejectInput, setShowRejectInput] = useState(false);

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

  useEffect(() => {
    const fetchData = async () => {
      if (!id) return;
      
      try {
        const medDoc = await getDoc(doc(db, "medicines", id));
        if (medDoc.exists()) {
          setMedicine({ id: medDoc.id, ...medDoc.data() });
          if (medDoc.data().aiAnalysis) {
            setAiResult(medDoc.data().aiAnalysis);
          }
        }

        if (auth.currentUser) {
          const userDoc = await getDoc(doc(db, "users", auth.currentUser.uid));
          if (userDoc.exists()) {
            setUserRole(userDoc.data().role);
          }
        }
      } catch (error) {
        console.error("Error fetching medicine:", error);
        toast.error("Failed to load medicine details.");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [id]);

  const handleAnalyze = async () => {
    setAnalyzing(true);
    try {
      const prompt = `Analyze the following medicine data and provide a detailed health report:
      Medicine Data:
      Name: ${medicine.name}
      Composition: ${medicine.composition}
      Dosage: ${medicine.dosage}
      
      Return the response in JSON format with exactly these keys:
      - about: A brief summary of what the medicine is.
      - uses: Array of primary uses/indications.
      - dosage: Detailed suggested dosage instructions.
      - sideEffects: Array of potential side effects.
      - precautions: Array of safety precautions.
      - ageGroup: Suitability for different age groups (Children, Adults, Elderly).
      
      Return ONLY the JSON.`;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          responseMimeType: "application/json"
        }
      });
      
      const text = response.text;
      if (!text) throw new Error("No response from AI");
      
      const data = JSON.parse(text);
      
      setAiResult(data);
      
      await updateDoc(doc(db, "medicines", id!), {
        aiAnalysis: data
      });
      toast.success("AI Analysis complete!");
    } catch (error) {
      console.error("Analysis failed:", error);
      toast.error("AI Analysis failed. Please try again.");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleStatusUpdate = async (status: "approved" | "rejected") => {
    if (status === "rejected" && !rejectionReason) {
      setShowRejectInput(true);
      return;
    }

    try {
      await updateDoc(doc(db, "medicines", id!), {
        status,
        rejectionReason: status === "rejected" ? rejectionReason : null,
        updatedAt: serverTimestamp(),
      });
      setMedicine({ ...medicine, status, rejectionReason });
      toast.success(`Medicine ${status} successfully.`);
      setShowRejectInput(false);
    } catch (error) {
      toast.error("Failed to update status.");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-12 h-12 animate-spin text-blue-500" />
      </div>
    );
  }

  if (!medicine) {
    return (
      <div className="text-center py-20">
        <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
        <h2 className="text-2xl font-bold">Medicine Not Found</h2>
        <button onClick={() => navigate(-1)} className="mt-4 text-blue-500 hover:underline">Go Back</button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-20">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate(-1)} className="p-3 bg-slate-900 hover:bg-slate-800 rounded-2xl transition-all">
            <ArrowLeft className="w-6 h-6" />
          </button>
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h1 className="text-3xl font-bold tracking-tight">{medicine.name}</h1>
              <StatusBadge status={medicine.status} />
            </div>
            <p className="text-slate-400 font-mono text-sm">Batch ID: {medicine.batchId}</p>
          </div>
        </div>

        {userRole === "admin" && medicine.status === "pending" && (
          <div className="flex items-center gap-3">
            <button
              onClick={() => handleStatusUpdate("approved")}
              className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 rounded-2xl font-bold transition-all shadow-lg shadow-emerald-900/20 flex items-center gap-2"
            >
              <CheckCircle className="w-5 h-5" /> Approve
            </button>
            <button
              onClick={() => setShowRejectInput(true)}
              className="px-6 py-3 bg-red-600 hover:bg-red-700 rounded-2xl font-bold transition-all shadow-lg shadow-red-900/20 flex items-center gap-2"
            >
              <XCircle className="w-5 h-5" /> Reject
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Core Info */}
        <div className="lg:col-span-2 space-y-8">
          {/* Main Info Card */}
          <div className="glass p-8 rounded-[2.5rem] relative overflow-hidden">
            <div className="absolute top-0 right-0 p-8 opacity-5">
              <Pill size={200} />
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-12 relative z-10">
              <div className="space-y-8">
                <div className="w-full aspect-video rounded-3xl overflow-hidden border border-slate-800 shadow-2xl">
                  <img src={medicine.imageUrl} alt={medicine.name} className="w-full h-full object-cover" />
                </div>
                <div className="p-6 bg-slate-950 rounded-3xl border border-slate-800 shadow-inner">
                  <div className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-4 flex items-center gap-2">
                    <Shield className="w-3 h-3" /> Blockchain Integrity Signature
                  </div>
                  <div className="font-mono text-[10px] text-blue-400 break-all leading-relaxed">
                    {medicine.blockchainHash}
                  </div>
                </div>
              </div>

              <div className="space-y-8">
                <InfoSection icon={<Factory className="text-indigo-400" />} label="Manufacturer" value={medicine.manufacturerName} />
                <InfoSection icon={<FileText className="text-blue-400" />} label="License No" value={medicine.manufacturerLicense} />
                <InfoSection icon={<Activity className="text-emerald-400" />} label="Composition" value={medicine.composition} />
                <div className="grid grid-cols-2 gap-4">
                  <InfoSection icon={<Clock className="text-slate-400" />} label="MFG Date" value={medicine.mfgDate} />
                  <InfoSection icon={<AlertCircle className="text-red-400" />} label="EXP Date" value={medicine.expDate} />
                </div>
              </div>
            </div>
          </div>

          {/* AI Analysis Section */}
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold flex items-center gap-3">
                <Sparkles className="w-6 h-6 text-blue-500" /> AI Intelligence Report
              </h2>
              {!aiResult && !analyzing && (
                <button
                  onClick={handleAnalyze}
                  className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 rounded-xl text-sm font-bold transition-all shadow-lg shadow-blue-900/20 flex items-center gap-2"
                >
                  Analyze with AI
                </button>
              )}
            </div>

            <AnimatePresence mode="wait">
              {analyzing ? (
                <motion.div
                  key="analyzing"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="glass p-20 rounded-[2.5rem] text-center space-y-6"
                >
                  <div className="relative mx-auto w-24 h-24">
                    <div className="absolute inset-0 border-4 border-blue-500/20 rounded-full"></div>
                    <div className="absolute inset-0 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                    <Sparkles className="absolute inset-0 m-auto w-8 h-8 text-blue-500 animate-pulse" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold">Gemini AI is Analyzing...</h3>
                    <p className="text-slate-400 text-sm">Generating detailed health and safety report.</p>
                  </div>
                </motion.div>
              ) : aiResult ? (
                <motion.div
                  key="result"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="grid grid-cols-1 md:grid-cols-2 gap-6"
                >
                  <AiCard title="About Medicine" icon={<Info className="text-blue-400" />} content={aiResult.about} />
                  <AiCard title="Primary Uses" icon={<CheckCircle className="text-emerald-400" />} list={aiResult.uses} />
                  <AiCard title="Suggested Dosage" icon={<Activity className="text-indigo-400" />} content={aiResult.dosage} />
                  <AiCard title="Side Effects" icon={<AlertTriangle className="text-red-400" />} list={aiResult.sideEffects} />
                  <AiCard title="Precautions" icon={<Shield className="text-amber-400" />} list={aiResult.precautions} />
                  <AiCard title="Age Group Suitability" icon={<Users className="text-purple-400" />} content={aiResult.ageGroup} />
                </motion.div>
              ) : (
                <div className="glass p-12 rounded-[2.5rem] text-center">
                  <Sparkles className="w-12 h-12 text-slate-700 mx-auto mb-4" />
                  <p className="text-slate-500">Click the button above to generate an AI-powered health report.</p>
                </div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Right Column: QR & Status */}
        <div className="space-y-8">
          {medicine.status === "approved" && (
            <div className="glass p-8 rounded-[2.5rem] text-center space-y-6">
              <h3 className="text-xl font-bold">Verification QR</h3>
              <div className="p-6 bg-white rounded-3xl inline-block shadow-2xl shadow-blue-900/20">
                <QRCodeSVG value={`${window.location.origin}/medicine/${medicine.id}`} size={180} level="H" />
              </div>
              <p className="text-xs text-slate-400 px-4">
                This QR code can be used by healthcare providers to verify the authenticity of this batch.
              </p>
            </div>
          )}

          {medicine.status === "rejected" && (
            <div className="glass p-8 rounded-[2.5rem] border-red-500/20 bg-red-500/5">
              <div className="flex items-center gap-3 text-red-400 mb-4">
                <XCircle className="w-6 h-6" />
                <h3 className="font-bold">Rejection Reason</h3>
              </div>
              <p className="text-slate-300 text-sm leading-relaxed italic">
                "{medicine.rejectionReason || "No specific reason provided."}"
              </p>
            </div>
          )}

          <div className="glass p-8 rounded-[2.5rem] space-y-6">
            <h3 className="font-bold flex items-center gap-2">
              <History className="w-5 h-5 text-blue-500" /> Audit Log
            </h3>
            <div className="space-y-4">
              <AuditItem label="Registered" date={medicine.createdAt?.toDate().toLocaleDateString()} />
              {medicine.updatedAt && (
                <AuditItem 
                  label={medicine.status === "approved" ? "Approved" : "Rejected"} 
                  date={medicine.updatedAt?.toDate().toLocaleDateString()} 
                  active 
                />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Rejection Modal */}
      <AnimatePresence>
        {showRejectInput && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="w-full max-w-md glass p-8 rounded-[2.5rem] shadow-2xl"
            >
              <h3 className="text-xl font-bold mb-4">Reject Medicine Request</h3>
              <p className="text-slate-400 text-sm mb-6">Please provide a reason for rejecting this medicine registration.</p>
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-2xl p-4 outline-none focus:ring-2 focus:ring-red-500 mb-6"
                placeholder="E.g. Incorrect composition details, invalid license..."
                rows={4}
              />
              <div className="flex gap-3">
                <button onClick={() => setShowRejectInput(false)} className="flex-1 py-3 bg-slate-900 hover:bg-slate-800 rounded-xl font-bold transition-all">
                  Cancel
                </button>
                <button
                  onClick={() => handleStatusUpdate("rejected")}
                  className="flex-1 py-3 bg-red-600 hover:bg-red-700 rounded-xl font-bold transition-all"
                >
                  Confirm Reject
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function InfoSection({ icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="space-y-1">
      <div className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-2">
        {React.cloneElement(icon, { size: 12 })} {label}
      </div>
      <div className="text-lg font-bold text-slate-200">{value}</div>
    </div>
  );
}

function AiCard({ title, icon, content, list }: { title: string; icon: any; content?: string; list?: string[] }) {
  return (
    <div className="glass p-6 rounded-3xl hover:border-blue-500/20 transition-all group">
      <div className="flex items-center gap-3 mb-4">
        <div className="p-2 bg-slate-950 rounded-xl border border-slate-800 shadow-inner group-hover:bg-blue-500/10 transition-colors">
          {icon}
        </div>
        <h4 className="font-bold text-slate-200">{title}</h4>
      </div>
      {content && <p className="text-sm text-slate-400 leading-relaxed">{content}</p>}
      {list && (
        <ul className="space-y-2">
          {list.map((item, i) => (
            <li key={i} className="text-sm text-slate-400 flex items-start gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 shrink-0" />
              {item}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AuditItem({ label, date, active }: { label: string; date: string; active?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className={`w-2 h-2 rounded-full ${active ? "bg-blue-500 animate-pulse shadow-[0_0_8px_rgba(59,130,246,0.8)]" : "bg-slate-700"}`} />
        <span className={`text-sm font-medium ${active ? "text-slate-200" : "text-slate-500"}`}>{label}</span>
      </div>
      <span className="text-xs text-slate-600 font-mono">{date}</span>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: any = {
    pending: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    approved: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    rejected: "bg-red-500/10 text-red-400 border-red-500/20",
  };

  return (
    <span className={`px-4 py-1.5 rounded-full text-[10px] font-black tracking-tighter border ${styles[status] || styles.pending}`}>
      {status.toUpperCase()}
    </span>
  );
}
