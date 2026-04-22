import React, { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Plus, Package, Clock, CheckCircle2, XCircle, 
  Search, Cpu, Info, Upload, Image as ImageIcon,
  Activity, Database, Camera, User
} from "lucide-react";
import toast from "react-hot-toast";
import api from "../../lib/api";
import { analyzeMedicine } from "../../services/geminiService";

export default function ManufacturerDashboard() {
  const [medicines, setMedicines] = useState<any[]>([]);
  const [feedbacks, setFeedbacks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"medicines" | "feedback">("medicines");
  const [showAddModal, setShowAddModal] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    batchId: "",
    manufacturerName: "",
    composition: "",
    dosage: "",
    mfgDate: "",
    expDate: "",
    image: ""
  });
  const [submitting, setSubmitting] = useState(false);
  const [analyzingId, setAnalyzingId] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchMedicines();
    fetchFeedbacks();
  }, []);

  const fetchMedicines = async () => {
    try {
      const { data } = await api.get("/medicines");
      setMedicines(Array.isArray(data) ? data : []);
    } catch (error) {
      toast.error("Failed to fetch medicines");
      setMedicines([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchFeedbacks = async () => {
    try {
      const { data } = await api.get("/manufacturer/feedback");
      setFeedbacks(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to fetch feedback");
      setFeedbacks([]);
    }
  };

  const handleAnalyze = async (id: number) => {
    const medicine = medicines.find(m => m.id === id);
    if (!medicine) return;

    setAnalyzingId(id);
    try {
      const analysis = await analyzeMedicine({
        name: medicine.name,
        composition: medicine.composition,
        dosage: medicine.dosage
      });
      
      await api.post(`/medicines/${id}/ai-analysis`, { aiAnalysis: analysis });
      toast.success("AI Analysis completed!");
      fetchMedicines();
    } catch (error) {
      console.error("Analysis error:", error);
      toast.error("AI Analysis failed");
    } finally {
      setAnalyzingId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const today = new Date().toISOString().split('T')[0];
    
    if (formData.mfgDate > today) {
      toast.error("Manufacturing date cannot be in the future");
      return;
    }
    
    if (formData.expDate < today) {
      toast.error("Expiry date cannot be in the past");
      return;
    }
    
    if (formData.mfgDate === formData.expDate) {
      toast.error("Manufacturing and Expiry dates cannot be the same");
      return;
    }

    if (formData.mfgDate >= formData.expDate) {
      toast.error("Expiry date must be after manufacturing date");
      return;
    }

    setSubmitting(true);
    try {
      await api.post("/medicines", formData);
      toast.success("Medicine batch submitted for approval!");
      setShowAddModal(false);
      setFormData({
        name: "",
        batchId: "",
        manufacturerName: "",
        composition: "",
        dosage: "",
        mfgDate: "",
        expDate: "",
        image: ""
      });
      fetchMedicines();
    } catch (error: any) {
      const message = error.response?.data?.details || error.response?.data?.error || "Submission failed";
      toast.error(message);
      console.error("Submission error:", error);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center min-h-[400px]">
      <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
    </div>
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold gradient-text">Manufacturer Portal</h1>
          <p className="text-slate-400">Manage your medicine batches and track approval status.</p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-500 rounded-xl font-bold transition-all shadow-lg shadow-blue-600/20"
        >
          <Plus className="w-5 h-5" /> Submit New Batch
        </button>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          { label: "Total Batches", value: Array.isArray(medicines) ? medicines.length : 0, icon: <Package className="w-6 h-6 text-blue-400" />, bg: "bg-blue-400/10" },
          { label: "Approved", value: Array.isArray(medicines) ? medicines.filter(m => m.status === 'approved').length : 0, icon: <CheckCircle2 className="w-6 h-6 text-emerald-400" />, bg: "bg-emerald-400/10" },
          { label: "Pending", value: Array.isArray(medicines) ? medicines.filter(m => m.status === 'pending').length : 0, icon: <Clock className="w-6 h-6 text-amber-400" />, bg: "bg-amber-400/10" },
          { label: "User Feedback", value: Array.isArray(feedbacks) ? feedbacks.length : 0, icon: <Activity className="w-6 h-6 text-purple-400" />, bg: "bg-purple-400/10" },
        ].map((stat, i) => (
          <div key={i} className="glass p-6 rounded-2xl border border-white/10">
            <div className="flex items-center gap-4">
              <div className={`p-3 rounded-xl ${stat.bg}`}>{stat.icon}</div>
              <div>
                <p className="text-2xl font-bold">{stat.value}</p>
                <p className="text-sm text-slate-400">{stat.label}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-4 p-1 glass w-fit rounded-xl border border-white/10">
        <button
          onClick={() => setActiveTab("medicines")}
          className={`px-6 py-2 rounded-lg font-medium transition-all ${
            activeTab === "medicines" ? "bg-blue-600 text-white shadow-lg" : "text-slate-400 hover:text-white"
          }`}
        >
          My Medicines
        </button>
        <button
          onClick={() => setActiveTab("feedback")}
          className={`px-6 py-2 rounded-lg font-medium transition-all ${
            activeTab === "feedback" ? "bg-blue-600 text-white shadow-lg" : "text-slate-400 hover:text-white"
          }`}
        >
          Consumer Feedback
        </button>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === "medicines" ? (
          <motion.div
            key="medicines"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="grid grid-cols-1 lg:grid-cols-2 gap-6"
          >
            {Array.isArray(medicines) && medicines.map((med) => (
              <motion.div
                key={med.id}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="glass p-6 rounded-[2rem] border border-white/10 group hover:border-blue-500/30 transition-all"
              >
                <div className="flex items-start justify-between mb-6">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 bg-slate-900 rounded-2xl flex items-center justify-center border border-white/5">
                      <Package className="w-8 h-8 text-blue-500" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold">{med.name}</h3>
                      <p className="text-sm text-slate-500 font-mono">Batch ID: {med.batchId}</p>
                    </div>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                    med.status === 'approved' ? 'bg-emerald-500/10 text-emerald-400' :
                    med.status === 'rejected' ? 'bg-red-500/10 text-red-400' :
                    'bg-amber-500/10 text-amber-400'
                  }`}>
                    {med.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div className="p-3 bg-white/5 rounded-xl">
                    <p className="text-[10px] text-slate-500 uppercase font-bold mb-1">Composition</p>
                    <p className="text-sm line-clamp-1">{med.composition}</p>
                  </div>
                  <div className="p-3 bg-white/5 rounded-xl">
                    <p className="text-[10px] text-slate-500 uppercase font-bold mb-1">Dosage</p>
                    <p className="text-sm line-clamp-1">{med.dosage}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-white/5">
                  <div className="flex items-center gap-4 text-[10px] text-slate-500 font-medium">
                    <span>MFG: {med.mfgDate}</span>
                    <span>EXP: {med.expDate}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    {Array.isArray(feedbacks) && feedbacks.filter(f => f.medicineId === med.id).length > 0 && (
                      <button 
                        onClick={() => setActiveTab("feedback")}
                        className="flex items-center gap-1 text-[10px] font-bold text-purple-400 bg-purple-500/10 px-2 py-1 rounded-lg"
                      >
                        <Activity className="w-3 h-3" />
                        {feedbacks.filter(f => f.medicineId === med.id).length} Feedback
                      </button>
                    )}
                    <button className="text-blue-400 hover:text-blue-300 text-xs font-bold flex items-center gap-1">
                      View Details <Info className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </motion.div>
        ) : (
          <motion.div
            key="feedback"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-4"
          >
            {!Array.isArray(feedbacks) || feedbacks.length === 0 ? (
              <div className="glass p-12 rounded-[2.5rem] text-center border border-white/10">
                <Activity className="w-12 h-12 text-slate-600 mx-auto mb-4" />
                <p className="text-slate-400">No feedback received yet.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {feedbacks.map((f) => (
                  <div key={f.id} className="glass p-6 rounded-[2rem] border border-white/10 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-blue-600/10 rounded-full flex items-center justify-center">
                          <User className="w-5 h-5 text-blue-400" />
                        </div>
                        <div>
                          <h4 className="font-bold text-sm">{f.userName}</h4>
                          <p className="text-[10px] text-slate-500">{new Date(f.timestamp).toLocaleDateString()}</p>
                        </div>
                      </div>
                      <div className="flex gap-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <span key={star} className={`text-xs ${f.rating >= star ? 'text-amber-500' : 'text-slate-700'}`}>★</span>
                        ))}
                      </div>
                    </div>
                    <div className="p-3 bg-white/5 rounded-xl border border-white/5">
                      <p className="text-[10px] text-slate-500 uppercase font-bold mb-1">Medicine</p>
                      <p className="text-sm font-medium">{f.medicineName}</p>
                    </div>
                    <p className="text-sm text-slate-400 italic leading-relaxed">"{f.comment}"</p>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add Medicine Modal */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAddModal(false)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-2xl glass p-8 rounded-[2.5rem] border border-white/10 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-2xl font-bold gradient-text">Submit New Batch</h2>
                <button onClick={() => setShowAddModal(false)} className="p-2 hover:bg-white/10 rounded-full">
                  <XCircle className="w-6 h-6 text-slate-400" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase ml-1">Medicine Name</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl py-3 px-4 focus:ring-2 focus:ring-blue-500/50 outline-none"
                    placeholder="e.g. Paracetamol"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase ml-1">Batch ID</label>
                  <input
                    type="text"
                    required
                    value={formData.batchId}
                    onChange={(e) => setFormData({ ...formData, batchId: e.target.value })}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl py-3 px-4 focus:ring-2 focus:ring-blue-500/50 outline-none"
                    placeholder="e.g. BATCH-2024-001"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase ml-1">Manufacturer Name</label>
                  <input
                    type="text"
                    required
                    value={formData.manufacturerName}
                    onChange={(e) => setFormData({ ...formData, manufacturerName: e.target.value })}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl py-3 px-4 focus:ring-2 focus:ring-blue-500/50 outline-none"
                    placeholder="e.g. PharmaCorp Ltd."
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase ml-1">Composition</label>
                  <input
                    type="text"
                    required
                    value={formData.composition}
                    onChange={(e) => setFormData({ ...formData, composition: e.target.value })}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl py-3 px-4 focus:ring-2 focus:ring-blue-500/50 outline-none"
                    placeholder="e.g. Acetaminophen 500mg"
                  />
                </div>
                <div className="space-y-1 md:col-span-2">
                  <label className="text-xs font-bold text-slate-500 uppercase ml-1">Dosage Instructions</label>
                  <textarea
                    required
                    value={formData.dosage}
                    onChange={(e) => setFormData({ ...formData, dosage: e.target.value })}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl py-3 px-4 focus:ring-2 focus:ring-blue-500/50 outline-none h-24"
                    placeholder="e.g. 1 tablet every 4-6 hours..."
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase ml-1">MFG Date</label>
                  <input
                    type="date"
                    required
                    value={formData.mfgDate}
                    onChange={(e) => setFormData({ ...formData, mfgDate: e.target.value })}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl py-3 px-4 focus:ring-2 focus:ring-blue-500/50 outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase ml-1">EXP Date</label>
                  <input
                    type="date"
                    required
                    value={formData.expDate}
                    onChange={(e) => setFormData({ ...formData, expDate: e.target.value })}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl py-3 px-4 focus:ring-2 focus:ring-blue-500/50 outline-none"
                  />
                </div>
                
                <div className="space-y-1 md:col-span-2">
                  <label className="text-xs font-bold text-slate-500 uppercase ml-1">Medicine Image / Scan</label>
                  <div className="flex items-center gap-4">
                    <div className="flex-grow">
                      <div 
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full h-32 bg-slate-900 border-2 border-dashed border-white/10 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-blue-500/50 transition-all group relative overflow-hidden"
                      >
                        {formData.image ? (
                          <>
                            <img src={formData.image} alt="Preview" className="w-full h-full object-cover opacity-50" />
                            <div className="absolute inset-0 flex flex-col items-center justify-center">
                              <CheckCircle2 className="w-8 h-8 text-emerald-400 mb-2" />
                              <span className="text-xs font-bold text-white uppercase tracking-widest">Image Uploaded</span>
                            </div>
                          </>
                        ) : (
                          <>
                            <Camera className="w-8 h-8 text-slate-600 group-hover:text-blue-400 transition-colors mb-2" />
                            <span className="text-xs text-slate-500 group-hover:text-slate-300 transition-colors">Click to upload or scan medicine packaging</span>
                          </>
                        )}
                      </div>
                      <input
                        type="file"
                        hidden
                        ref={fileInputRef}
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.onloadend = () => {
                              setFormData({ ...formData, image: reader.result as string });
                              toast.success("Image uploaded successfully!");
                            };
                            reader.readAsDataURL(file);
                          }
                        }}
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="md:col-span-2 w-full bg-blue-600 hover:bg-blue-500 py-4 rounded-xl font-bold transition-all mt-4 disabled:opacity-50"
                >
                  {submitting ? "Submitting..." : "Submit for Approval"}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
