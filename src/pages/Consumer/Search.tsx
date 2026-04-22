import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Search, ShieldCheck, AlertTriangle, History, 
  CheckCircle2, XCircle, Clock, ArrowLeft, ArrowRight,
  Database, Activity, Cpu, Info, Camera, Upload,
  FileText, User, ShieldAlert, LayoutDashboard, TrendingUp,
  PieChart as PieChartIcon
} from "lucide-react";
import { 
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend,
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts';
import toast from "react-hot-toast";
import api from "../../lib/api";
import { analyzeMedicine, compareImages, scanMedicineImage } from "../../services/geminiService";

export default function ConsumerSearch() {
  const [query, setQuery] = useState({ batchId: "", name: "" });
  const [result, setResult] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [userImage, setUserImage] = useState<string | null>(null);
  const [comparison, setComparison] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<"verify" | "history" | "dashboard">("verify");
  const [feedback, setFeedback] = useState({ rating: 5, comment: "" });
  const [submittingFeedback, setSubmittingFeedback] = useState(false);
  const [showFeedbackForm, setShowFeedbackForm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const user = JSON.parse(localStorage.getItem('user') || 'null');

  useEffect(() => {
    if (user) fetchHistory();
  }, []);

  const fetchHistory = async () => {
    try {
      const { data } = await api.get("/history");
      setHistory(data);
    } catch (error) {
      console.error("Failed to fetch history");
    }
  };

  const getChartData = () => {
    const authentic = history.filter(h => h.isReal).length;
    const fake = history.length - authentic;
    return [
      { name: 'Authentic', value: authentic, color: '#10b981' },
      { name: 'Fake', value: fake, color: '#ef4444' }
    ];
  };

  const getBarData = () => {
    // Group by date for the last 7 days
    const last7Days = [...Array(7)].map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - i);
      return d.toISOString().split('T')[0];
    }).reverse();

    return last7Days.map(date => {
      const dayScans = history.filter(h => h.timestamp.startsWith(date));
      return {
        date: new Date(date).toLocaleDateString(undefined, { weekday: 'short' }),
        authentic: dayScans.filter(h => h.isReal).length,
        fake: dayScans.filter(h => !h.isReal).length
      };
    });
  };

  const handleVerify = async (e?: React.FormEvent, customQuery?: { batchId: string; name: string }) => {
    if (e) e.preventDefault();
    const targetQuery = customQuery || query;
    if (!targetQuery.batchId || !targetQuery.name) {
      toast.error("Please provide both Batch ID and Medicine Name");
      return;
    }

    setLoading(true);
    setResult(null);

    try {
      const { data } = await api.post("/verify", {
        ...targetQuery,
        image: userImage
      }, {
        headers: { 'user-id': user?.id }
      });
      setResult(data);
      
      if (data.isReal) {
        toast.success("Medicine Verified: AUTHENTIC");
        
        // Automatically run AI analysis if not present
        if (!data.medicine.aiAnalysis) {
          setAnalyzing(true);
          try {
            const analysis = await analyzeMedicine({
              name: data.medicine.name,
              composition: data.medicine.composition || "Standard Composition",
              dosage: data.medicine.dosage || "Standard Dosage"
            });
            // Update the result state with the new analysis
            setResult((prev: any) => ({
              ...prev,
              medicine: { ...prev.medicine, aiAnalysis: analysis }
            }));
            // Optionally save it back to the server so it's cached for others
            await api.post(`/medicines/${data.medicine.id}/ai-analysis`, { aiAnalysis: JSON.stringify(analysis) });
          } catch (err) {
            console.error("Auto-analysis error:", err);
          } finally {
            setAnalyzing(false);
          }
        }

        // If user uploaded an image, compare it with manufacturer image
        if (userImage && data.medicine?.image) {
          setAnalyzing(true);
          try {
            const compResult = await compareImages(userImage, data.medicine.image);
            setComparison(compResult);
            if (compResult.isMatch) {
              toast.success("Visual Match Confirmed!");
            } else {
              toast.error("Visual Mismatch Detected! Be cautious.");
            }
          } catch (err) {
            console.error("Comparison error:", err);
          } finally {
            setAnalyzing(false);
          }
        }
      } else {
        toast.error("Medicine Verification: FAKE / NOT FOUND");
      }
      if (user) fetchHistory();
    } catch (error) {
      toast.error("Verification failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64 = reader.result as string;
        setUserImage(base64);
        setScanning(true);
        toast.loading("Scanning medicine packaging...", { id: "scan-toast" });
        
        try {
          const extracted = await scanMedicineImage(base64);
          if (extracted.medicineName || extracted.batchId) {
            setQuery({ 
              name: extracted.medicineName || query.name, 
              batchId: extracted.batchId || query.batchId 
            });
            
            if (extracted.medicineName && extracted.batchId) {
              toast.success("Scan complete! Verifying details...", { id: "scan-toast" });
              handleVerify(undefined, { name: extracted.medicineName, batchId: extracted.batchId });
            } else {
              toast.success("Partial details extracted. Please complete the rest.", { id: "scan-toast" });
            }
          } else {
            toast.error("Could not extract details. Please enter manually.", { id: "scan-toast" });
          }
        } catch (err) {
          toast.error("Scan failed. Please enter details manually.", { id: "scan-toast" });
        } finally {
          setScanning(false);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRunAI = async () => {
    if (!result?.medicine) return;
    setAnalyzing(true);
    try {
      const analysis = await analyzeMedicine({
        name: result.medicine.name,
        composition: result.medicine.composition || "Standard Composition",
        dosage: result.medicine.dosage || "Standard Dosage"
      });
      
      // Save to backend
      await api.post(`/medicines/${result.medicine.id}/ai-analysis`, { aiAnalysis: analysis });
      
      // Update local result
      setResult({
        ...result,
        medicine: {
          ...result.medicine,
          aiAnalysis: JSON.parse(analysis)
        }
      });
      toast.success("AI Health Analysis complete!");
    } catch (error) {
      toast.error("AI Analysis failed");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!result?.medicine) return;
    if (!user) {
      toast.error("Please login to submit feedback");
      return;
    }
    setSubmittingFeedback(true);
    try {
      await api.post("/feedback", {
        medicineId: result.medicine.id,
        rating: feedback.rating,
        comment: feedback.comment
      });
      toast.success("Feedback submitted successfully!");
      setFeedback({ rating: 5, comment: "" });
      setShowFeedbackForm(false);
    } catch (error) {
      toast.error("Failed to submit feedback");
    } finally {
      setSubmittingFeedback(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-12">
      {/* Header */}
      <div className="text-center space-y-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-sm font-medium mb-4"
        >
          <ShieldCheck className="w-4 h-4" />
          Secure Verification Engine
        </motion.div>
        <h1 className="text-4xl font-bold gradient-text">Verify Your Medicine</h1>
        <p className="text-slate-400 max-w-lg mx-auto">
          Scan your medicine or enter details to check authenticity against the Med-Detect blockchain.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex items-center justify-center gap-4 flex-wrap">
        <button
          onClick={() => setActiveTab("verify")}
          className={`px-8 py-3 rounded-2xl font-bold transition-all flex items-center gap-2 ${
            activeTab === "verify" ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20" : "glass text-slate-600 hover:text-blue-600"
          }`}
        >
          <Search className="w-5 h-5" /> Verify Now
        </button>
        {user && (
          <>
            <button
              onClick={() => setActiveTab("dashboard")}
              className={`px-8 py-3 rounded-2xl font-bold transition-all flex items-center gap-2 ${
                activeTab === "dashboard" ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20" : "glass text-slate-600 hover:text-blue-600"
              }`}
            >
              <LayoutDashboard className="w-5 h-5" /> Dashboard
            </button>
            <button
              onClick={() => setActiveTab("history")}
              className={`px-8 py-3 rounded-2xl font-bold transition-all flex items-center gap-2 ${
                activeTab === "history" ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20" : "glass text-slate-600 hover:text-blue-600"
              }`}
            >
              <History className="w-5 h-5" /> Scan History
            </button>
          </>
        )}
      </div>

      <AnimatePresence mode="wait">
        {activeTab === "verify" ? (
          <motion.div
            key="verify"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-8"
          >
            <div className="grid md:grid-cols-2 gap-8">
              {/* Scanner / Upload */}
              <div className="glass p-8 rounded-[2.5rem] border border-white/10 flex flex-col items-center justify-center text-center space-y-6">
                <div className="w-20 h-20 bg-blue-600/10 rounded-3xl flex items-center justify-center border border-blue-500/20">
                  <Camera className="w-10 h-10 text-blue-400" />
                </div>
                <div>
                  <h3 className="text-xl font-bold mb-2">Scan Medicine</h3>
                  <p className="text-sm text-slate-500">Upload a clear photo of the packaging.</p>
                </div>
                
                <div className="w-full space-y-3 text-left bg-white/5 p-4 rounded-2xl border border-white/5">
                  <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Scanning Tips</h4>
                  <ul className="space-y-2">
                    <li className="text-[11px] text-slate-400 flex items-center gap-2">
                      <div className="w-1 h-1 rounded-full bg-blue-500" />
                      Ensure good lighting (avoid glare)
                    </li>
                    <li className="text-[11px] text-slate-400 flex items-center gap-2">
                      <div className="w-1 h-1 rounded-full bg-blue-500" />
                      Keep the Batch ID & Name in focus
                    </li>
                    <li className="text-[11px] text-slate-400 flex items-center gap-2">
                      <div className="w-1 h-1 rounded-full bg-blue-500" />
                      Capture the text horizontally
                    </li>
                  </ul>
                </div>

                <input
                  type="file"
                  hidden
                  ref={fileInputRef}
                  accept="image/*"
                  capture="environment"
                  onChange={handleImageUpload}
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="px-6 py-3 bg-slate-900 hover:bg-slate-800 rounded-xl font-bold transition-all flex items-center gap-2 border border-white/5"
                >
                  <Upload className="w-4 h-4" /> Upload Image
                </button>
              </div>

              {/* Form */}
              <form onSubmit={handleVerify} className="glass p-8 rounded-[2.5rem] border border-white/10 space-y-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase ml-1">Medicine Name</label>
                    <div className="relative">
                      <Activity className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                      <input
                        type="text"
                        required
                        value={query.name}
                        onChange={(e) => setQuery({ ...query, name: e.target.value })}
                        className="w-full bg-slate-950 border border-white/10 rounded-2xl py-4 pl-12 pr-4 focus:ring-2 focus:ring-blue-500/50 outline-none transition-all"
                        placeholder="e.g. Paracetamol"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase ml-1">Batch ID</label>
                    <div className="relative">
                      <Database className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                      <input
                        type="text"
                        required
                        value={query.batchId}
                        onChange={(e) => setQuery({ ...query, batchId: e.target.value })}
                        className="w-full bg-slate-950 border border-white/10 rounded-2xl py-4 pl-12 pr-4 focus:ring-2 focus:ring-blue-500/50 outline-none transition-all"
                        placeholder="e.g. BATCH-2024-001"
                      />
                    </div>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-blue-600 hover:bg-blue-500 py-4 rounded-2xl font-bold transition-all shadow-xl shadow-blue-600/20 disabled:opacity-50"
                >
                  {loading ? "Verifying..." : "Verify Authenticity"}
                </button>
              </form>
            </div>

            <AnimatePresence>
              {result && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="space-y-6"
                >
                  <button
                    onClick={() => setResult(null)}
                    className="flex items-center gap-2 text-slate-600 hover:text-blue-600 transition-colors text-sm font-bold"
                  >
                    <ArrowLeft className="w-4 h-4" /> Back to Search
                  </button>

                  <div className={`glass p-8 md:p-12 rounded-[3rem] border space-y-8 ${
                    result.isReal ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-red-500/30 bg-red-500/5'
                  }`}>
                  <div className="flex flex-col md:flex-row gap-12 items-center md:items-start">
                    {/* Status Circle */}
                    <div className="flex-shrink-0">
                      <div className={`w-32 h-32 rounded-full flex items-center justify-center relative ${
                        result.isReal ? 'bg-emerald-500/20 text-emerald-400 shadow-[0_0_50px_rgba(16,185,129,0.2)]' : 'bg-red-500/20 text-red-400 shadow-[0_0_50px_rgba(239,68,68,0.2)]'
                      }`}>
                        <div className={`absolute inset-0 rounded-full animate-ping opacity-20 ${result.isReal ? 'bg-emerald-500' : 'bg-red-500'}`} />
                        {result.isReal ? <CheckCircle2 className="w-16 h-16 relative z-10" /> : <ShieldAlert className="w-16 h-16 relative z-10" />}
                      </div>
                    </div>

                    <div className="flex-grow space-y-6 text-center md:text-left">
                      <div>
                        <h2 className={`text-5xl font-black uppercase tracking-tighter mb-2 ${
                          result.isReal ? 'text-emerald-400' : 'text-red-400'
                        }`}>
                          {result.isReal ? 'Authentic' : 'Fake Medicine'}
                        </h2>
                        <p className="text-slate-300 text-lg leading-relaxed">
                          {result.isReal 
                            ? `This medicine has been verified against the secure blockchain ledger. It is a genuine product from an authorized manufacturer.`
                            : `WARNING: No matching record found for batch ID ${query.batchId}. This medicine may be unauthorized, expired, or counterfeit.`
                          }
                        </p>
                      </div>

                      {result.isReal && result.medicine && (
                        <div className="space-y-12 pt-12 border-t border-white/10">
                          {/* Image Comparison Section */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <div className="space-y-4">
                              <h4 className="text-sm font-bold text-slate-500 uppercase tracking-widest">Official Reference Image</h4>
                              <div className="aspect-video bg-slate-900 rounded-3xl overflow-hidden border border-white/10 relative group">
                                <img 
                                  src={result.medicine.image} 
                                  alt="Official"
                                  className="w-full h-full object-cover"
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 to-transparent flex items-end p-4">
                                  <p className="text-[10px] font-bold text-white uppercase tracking-widest">Manufacturer Record</p>
                                </div>
                              </div>
                            </div>
                            <div className="space-y-4">
                              <h4 className="text-sm font-bold text-slate-500 uppercase tracking-widest">Your Uploaded Image</h4>
                              <div className="aspect-video bg-slate-900 rounded-3xl overflow-hidden border border-white/10 relative group">
                                {userImage ? (
                                  <img 
                                    src={userImage} 
                                    alt="User Upload"
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <div className="w-full h-full flex flex-col items-center justify-center text-slate-600 bg-slate-950/50">
                                    <Camera className="w-12 h-12 mb-2" />
                                    <p className="text-xs">No image uploaded for comparison</p>
                                  </div>
                                )}
                                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 to-transparent flex items-end p-4">
                                  <p className="text-[10px] font-bold text-white uppercase tracking-widest">Consumer Scan</p>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Comparison Analysis */}
                          {comparison && (
                            <motion.div 
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              className={`p-6 rounded-3xl border ${
                                comparison.isMatch ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-red-500/10 border-red-500/20'
                              }`}
                            >
                              <div className="flex items-center gap-4 mb-4">
                                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                                  comparison.isMatch ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
                                }`}>
                                  {comparison.isMatch ? <ShieldCheck className="w-6 h-6" /> : <AlertTriangle className="w-6 h-6" />}
                                </div>
                                <div>
                                  <h4 className="font-bold">Visual Verification: {comparison.matchScore}% Match</h4>
                                  <p className="text-xs text-slate-400">{comparison.observations}</p>
                                </div>
                              </div>
                            </motion.div>
                          )}

                          {/* Detailed Medicine Info */}
                          <div className="space-y-8">
                            <div className="flex items-center justify-between">
                              <h3 className="text-2xl font-bold">Medicine Intelligence</h3>
                              {!result.medicine.aiAnalysis && (
                                <button
                                  onClick={handleRunAI}
                                  disabled={analyzing}
                                  className="px-4 py-2 bg-blue-600/10 hover:bg-blue-600/20 text-blue-400 rounded-xl text-xs font-bold flex items-center gap-2 transition-all"
                                >
                                  {analyzing ? <Activity className="w-4 h-4 animate-spin" /> : <Cpu className="w-4 h-4" />}
                                  Run Deep AI Analysis
                                </button>
                              )}
                            </div>

                            {result.medicine.aiAnalysis ? (
                              <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                                <div className="space-y-6">
                                  <div>
                                    <h4 className="text-sm font-bold text-blue-400 uppercase tracking-widest mb-3">About Medicine</h4>
                                    <p className="text-slate-300 leading-relaxed text-sm">
                                      {result.medicine.aiAnalysis.description}
                                    </p>
                                  </div>

                                  <div>
                                    <h4 className="text-sm font-bold text-purple-400 uppercase tracking-widest mb-3">Recommended Age Group</h4>
                                    <div className="p-4 bg-purple-500/5 border border-purple-500/10 rounded-2xl flex items-center gap-3">
                                      <div className="p-2 bg-purple-500/10 rounded-lg">
                                        <Activity className="w-5 h-5 text-purple-400" />
                                      </div>
                                      <p className="text-sm font-bold text-slate-200">{result.medicine.aiAnalysis.ageGroup || "Consult a doctor"}</p>
                                    </div>
                                  </div>

                                  <div>
                                    <h4 className="text-sm font-bold text-emerald-400 uppercase tracking-widest mb-3">Key Advantages</h4>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                      {result.medicine.aiAnalysis.advantages?.map((adv: string, i: number) => (
                                        <div key={i} className="flex items-center gap-2 p-3 bg-white/5 rounded-xl border border-white/5">
                                          <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                                          <span className="text-xs text-slate-300">{adv}</span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                </div>

                                <div className="space-y-6">
                                  <div>
                                    <h4 className="text-sm font-bold text-amber-400 uppercase tracking-widest mb-3">Usage & Dosage</h4>
                                    <div className="p-4 bg-amber-500/5 border border-amber-500/10 rounded-2xl space-y-3">
                                      <p className="text-sm text-slate-300 font-medium">{result.medicine.aiAnalysis.usage}</p>
                                      <div className="h-px bg-white/5" />
                                      <p className="text-xs text-slate-400 italic">{result.medicine.aiAnalysis.dosageInfo}</p>
                                    </div>
                                  </div>

                                  <h4 className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-3">Technical Specifications</h4>
                                  <div className="glass rounded-3xl border border-white/10 overflow-hidden">
                                    <table className="w-full text-left text-sm">
                                      <tbody className="divide-y divide-white/5">
                                        {result.medicine.aiAnalysis.tableData?.map((row: any, i: number) => (
                                          <tr key={i} className="hover:bg-white/5 transition-colors">
                                            <td className="px-6 py-4 font-bold text-slate-400 w-1/3">{row.key}</td>
                                            <td className="px-6 py-4 text-slate-200">{row.value}</td>
                                          </tr>
                                        ))}
                                        <tr>
                                          <td className="px-6 py-4 font-bold text-slate-400">Batch ID</td>
                                          <td className="px-6 py-4 text-slate-200">{result.medicine.batchId}</td>
                                        </tr>
                                        <tr>
                                          <td className="px-6 py-4 font-bold text-slate-400">Safety Status</td>
                                          <td className="px-6 py-4">
                                            <span className={`px-2 py-1 rounded-md text-[10px] font-bold uppercase ${
                                              result.medicine.aiAnalysis.riskLevel === 'low' ? 'bg-emerald-500/20 text-emerald-400' :
                                              result.medicine.aiAnalysis.riskLevel === 'medium' ? 'bg-amber-500/20 text-amber-400' :
                                              'bg-red-500/20 text-red-400'
                                            }`}>
                                              {result.medicine.aiAnalysis.riskLevel} Risk
                                            </span>
                                          </td>
                                        </tr>
                                      </tbody>
                                    </table>
                                  </div>

                                  <div className="p-6 bg-red-500/5 border border-red-500/10 rounded-3xl">
                                    <h4 className="text-xs font-bold text-red-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                                      <AlertTriangle className="w-4 h-4" />
                                      Safety Precautions
                                    </h4>
                                    <ul className="space-y-2">
                                      {result.medicine.aiAnalysis.precautions?.map((p: string, i: number) => (
                                        <li key={i} className="text-xs text-slate-400 flex items-start gap-2">
                                          <div className="w-1 h-1 rounded-full bg-red-500 mt-1.5 flex-shrink-0" />
                                          {p}
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-col items-center justify-center py-20 glass rounded-[3rem] border border-white/10 text-center space-y-4">
                                <div className="w-16 h-16 bg-slate-900 rounded-full flex items-center justify-center">
                                  <Cpu className="w-8 h-8 text-slate-700" />
                                </div>
                                <div>
                                  <p className="text-slate-400 font-medium">Deep Intelligence Not Yet Generated</p>
                                  <p className="text-xs text-slate-600">Click the button above to run a full AI analysis on this medicine.</p>
                                </div>
                              </div>
                            )}

                            {/* Feedback Section */}
                            <div className="pt-12 border-t border-white/10">
                              <div className="flex items-center justify-between mb-6">
                                <h3 className="text-2xl font-bold">Manufacturer Feedback</h3>
                                <button
                                  onClick={() => setShowFeedbackForm(!showFeedbackForm)}
                                  className="px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-bold transition-all shadow-lg shadow-blue-600/20"
                                >
                                  {showFeedbackForm ? "Close Form" : "Give Feedback"}
                                </button>
                              </div>

                              <AnimatePresence>
                                {showFeedbackForm && (
                                  <motion.div
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: "auto" }}
                                    exit={{ opacity: 0, height: 0 }}
                                    className="overflow-hidden"
                                  >
                                    <form onSubmit={handleFeedbackSubmit} className="glass p-6 rounded-3xl border border-white/10 space-y-4 mb-8">
                                      <div>
                                        <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Rating</label>
                                        <div className="flex gap-2">
                                          {[1, 2, 3, 4, 5].map((star) => (
                                            <button
                                              key={star}
                                              type="button"
                                              onClick={() => setFeedback({ ...feedback, rating: star })}
                                              className={`w-10 h-10 rounded-lg flex items-center justify-center transition-all ${
                                                feedback.rating >= star ? 'bg-amber-500 text-white' : 'bg-slate-900 text-slate-600'
                                              }`}
                                            >
                                              ★
                                            </button>
                                          ))}
                                        </div>
                                      </div>
                                      <div>
                                        <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Your Experience</label>
                                        <textarea
                                          value={feedback.comment}
                                          onChange={(e) => setFeedback({ ...feedback, comment: e.target.value })}
                                          className="w-full bg-slate-950 border border-white/10 rounded-xl p-4 text-sm focus:ring-2 focus:ring-blue-500/50 outline-none h-32"
                                          placeholder="Share your thoughts with the manufacturer..."
                                          required
                                        />
                                      </div>
                                      <div className="flex gap-4">
                                        <button
                                          type="button"
                                          onClick={() => setShowFeedbackForm(false)}
                                          className="flex-1 bg-slate-900 hover:bg-slate-800 py-3 rounded-xl font-bold transition-all border border-white/5"
                                        >
                                          Cancel
                                        </button>
                                        <button
                                          type="submit"
                                          disabled={submittingFeedback}
                                          className="flex-[2] bg-blue-600 hover:bg-blue-500 py-3 rounded-xl font-bold transition-all disabled:opacity-50"
                                        >
                                          {submittingFeedback ? "Submitting..." : "Send Feedback"}
                                        </button>
                                      </div>
                                    </form>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
            </AnimatePresence>
          </motion.div>
        ) : activeTab === "dashboard" ? (
          <motion.div
            key="dashboard"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-8"
          >
            {/* Stats Overview */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="glass p-6 rounded-3xl border border-white/10 relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                  <History className="w-12 h-12" />
                </div>
                <div className="flex items-center gap-4 mb-2">
                  <div className="p-3 bg-blue-600/10 rounded-xl">
                    <History className="w-6 h-6 text-blue-400" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-500 uppercase">Total Scans</h3>
                </div>
                <p className="text-4xl font-black">{history.length}</p>
                <p className="text-[10px] text-slate-500 mt-2 font-bold uppercase tracking-widest">Lifetime Activity</p>
              </div>
              <div className="glass p-6 rounded-3xl border border-white/10 relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                  <CheckCircle2 className="w-12 h-12" />
                </div>
                <div className="flex items-center gap-4 mb-2">
                  <div className="p-3 bg-emerald-600/10 rounded-xl">
                    <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-500 uppercase">Authentic</h3>
                </div>
                <p className="text-4xl font-black text-emerald-400">
                  {history.filter(h => h.isReal).length}
                </p>
                <p className="text-[10px] text-emerald-500/50 mt-2 font-bold uppercase tracking-widest">Verified Safe</p>
              </div>
              <div className="glass p-6 rounded-3xl border border-white/10 relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                  <ShieldAlert className="w-12 h-12" />
                </div>
                <div className="flex items-center gap-4 mb-2">
                  <div className="p-3 bg-red-600/10 rounded-xl">
                    <ShieldAlert className="w-6 h-6 text-red-400" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-500 uppercase">Fake Flagged</h3>
                </div>
                <p className="text-4xl font-black text-red-400">
                  {history.filter(h => !h.isReal).length}
                </p>
                <p className="text-[10px] text-red-500/50 mt-2 font-bold uppercase tracking-widest">Counterfeit Detected</p>
              </div>
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="glass p-8 rounded-[2.5rem] border border-white/10 h-[450px]">
                <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
                  <PieChartIcon className="w-5 h-5 text-blue-400" />
                  Verification Distribution
                </h3>
                <div className="h-full pb-16">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={getChartData()}
                        cx="50%"
                        cy="50%"
                        innerRadius={70}
                        outerRadius={110}
                        paddingAngle={8}
                        dataKey="value"
                      >
                        {getChartData().map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#0f172a', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '16px', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.3)' }}
                        itemStyle={{ color: '#fff' }}
                      />
                      <Legend verticalAlign="bottom" height={36} iconType="circle"/>
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="glass p-8 rounded-[2.5rem] border border-white/10 h-[450px]">
                <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-emerald-400" />
                  Weekly Scan Trends
                </h3>
                <div className="h-full pb-16">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={getBarData()}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                      <XAxis 
                        dataKey="date" 
                        stroke="#64748b" 
                        fontSize={10} 
                        tickLine={false} 
                        axisLine={false}
                      />
                      <YAxis 
                        stroke="#64748b" 
                        fontSize={10} 
                        tickLine={false} 
                        axisLine={false}
                      />
                      <Tooltip 
                        cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                        contentStyle={{ backgroundColor: '#0f172a', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '16px' }}
                      />
                      <Legend verticalAlign="bottom" height={36} iconType="circle" />
                      <Bar dataKey="authentic" name="Authentic" fill="#10b981" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="fake" name="Fake" fill="#ef4444" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Scanned Medicines Gallery */}
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-2xl font-bold flex items-center gap-3">
                  <Database className="w-6 h-6 text-blue-400" />
                  Scanned Medicines Vault
                </h3>
                <button 
                  onClick={() => setActiveTab("history")}
                  className="text-sm font-bold text-blue-400 hover:text-blue-300 flex items-center gap-2"
                >
                  View All <ArrowRight className="w-4 h-4" />
                </button>
              </div>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {history.slice(0, 4).map((item) => (
                  <div 
                    key={item.id} 
                    onClick={() => {
                      setQuery({ name: item.medicineName, batchId: item.batchId });
                      setActiveTab("verify");
                      handleVerify(undefined, { name: item.medicineName, batchId: item.batchId });
                    }}
                    className="glass p-4 rounded-3xl border border-white/10 hover:border-blue-500/30 transition-all cursor-pointer group"
                  >
                    <div className="aspect-square bg-slate-900 rounded-2xl mb-4 overflow-hidden relative">
                      {item.image ? (
                        <img src={item.image} alt={item.medicineName} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-700">
                          <Activity className="w-8 h-8" />
                        </div>
                      )}
                      <div className={`absolute top-2 right-2 px-2 py-1 rounded-lg text-[8px] font-bold uppercase tracking-widest ${
                        item.isReal ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
                      }`}>
                        {item.isReal ? 'Authentic' : 'Fake'}
                      </div>
                    </div>
                    <h4 className="font-bold text-sm truncate">{item.medicineName}</h4>
                    <p className="text-[10px] text-slate-500 truncate">Batch: {item.batchId}</p>
                  </div>
                ))}
                {history.length === 0 && (
                  <div className="col-span-full py-12 text-center glass rounded-3xl border border-dashed border-white/10">
                    <p className="text-slate-500 italic">No medicines scanned yet.</p>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="history"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-4"
          >
            {history.length === 0 ? (
              <div className="glass p-12 rounded-[2.5rem] text-center border border-white/10">
                <History className="w-12 h-12 text-slate-600 mx-auto mb-4" />
                <p className="text-slate-400">No scan history found.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {history.map((item) => (
                  <div key={item.id} className="glass p-6 rounded-[2rem] border border-white/10 flex flex-col gap-4 group hover:border-blue-500/30 transition-all">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className={`p-3 rounded-xl ${item.isReal ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                          {item.isReal ? <CheckCircle2 className="w-6 h-6" /> : <AlertTriangle className="w-6 h-6" />}
                        </div>
                        <div>
                          <h4 className="font-bold">{item.medicineName}</h4>
                          <p className="text-xs text-slate-500">Batch: {item.batchId}</p>
                        </div>
                      </div>
                      <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        item.isReal ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
                      }`}>
                        {item.isReal ? 'Authentic' : 'Fake'}
                      </span>
                    </div>
                    
                    {item.image && (
                      <div className="aspect-video bg-slate-900 rounded-2xl overflow-hidden border border-white/5">
                        <img src={item.image} alt="Scanned" className="w-full h-full object-cover opacity-60 group-hover:opacity-100 transition-opacity" />
                      </div>
                    )}
                    
                    <div className="flex items-center justify-between pt-2 border-t border-white/5">
                      <p className="text-[10px] text-slate-500">{new Date(item.timestamp).toLocaleString()}</p>
                      <button 
                        onClick={() => {
                          setQuery({ name: item.medicineName, batchId: item.batchId });
                          setActiveTab("verify");
                          handleVerify(undefined, { name: item.medicineName, batchId: item.batchId });
                        }}
                        className="text-[10px] font-bold text-blue-400 hover:text-blue-300 uppercase tracking-widest"
                      >
                        Re-Verify
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Live Feed Section */}
      <section className="glass p-8 rounded-[2.5rem] border border-white/10 overflow-hidden relative">
        <div className="absolute top-0 right-0 p-4">
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-bold uppercase tracking-widest">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Live Network
          </div>
        </div>
        
        <div className="flex items-center gap-4 mb-8">
          <div className="p-3 bg-blue-600/10 rounded-xl">
            <Activity className="w-6 h-6 text-blue-400" />
          </div>
          <div>
            <h3 className="text-xl font-bold">Network Activity</h3>
            <p className="text-xs text-slate-500">Real-time verification logs from the global ledger.</p>
          </div>
        </div>

        <div className="space-y-4">
          {[
            { id: 1, med: "Amoxicillin", batch: "AMX-992", status: "Verified", time: "2m ago" },
            { id: 2, med: "Ibuprofen", batch: "IBU-441", status: "Verified", time: "5m ago" },
            { id: 3, med: "Unknown", batch: "FAKE-123", status: "Flagged", time: "12m ago" },
          ].map((log) => (
            <div key={log.id} className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/5 hover:bg-white/10 transition-colors">
              <div className="flex items-center gap-4">
                <div className={`w-2 h-2 rounded-full ${log.status === 'Verified' ? 'bg-emerald-500' : 'bg-red-500'}`} />
                <div>
                  <p className="text-sm font-bold">{log.med} <span className="text-slate-500 font-normal ml-2">#{log.batch}</span></p>
                  <p className="text-[10px] text-slate-500 uppercase font-bold">{log.status} • {log.time}</p>
                </div>
              </div>
              <Database className="w-4 h-4 text-slate-600" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
