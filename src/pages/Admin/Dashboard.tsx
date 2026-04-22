import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, Legend 
} from "recharts";
import { 
  ShieldCheck, AlertTriangle, Clock, CheckCircle2, XCircle, 
  Search, ExternalLink, Cpu, Database, Activity, Image as ImageIcon
} from "lucide-react";
import toast from "react-hot-toast";
import api from "../../lib/api";
import { analyzeMedicine } from "../../services/geminiService";

export default function AdminDashboard() {
  const [stats, setStats] = useState<any>(null);
  const [medicines, setMedicines] = useState<any[]>([]);
  const [blockchain, setBlockchain] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"requests" | "blockchain">("requests");
  const [searchQuery, setSearchQuery] = useState("");
  const [analyzingId, setAnalyzingId] = useState<number | null>(null);
  const [selectedAnalysis, setSelectedAnalysis] = useState<any>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [statsRes, medsRes, chainRes] = await Promise.all([
        api.get("/stats"),
        api.get("/medicines"),
        api.get("/blockchain")
      ]);
      setStats(statsRes.data);
      setMedicines(medsRes.data);
      setBlockchain(chainRes.data);
    } catch (error) {
      toast.error("Failed to fetch dashboard data");
    } finally {
      setLoading(false);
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
      toast.success("AI Analysis complete!");
      fetchData();
    } catch (error) {
      console.error("Analysis error:", error);
      toast.error("AI Analysis failed");
    } finally {
      setAnalyzingId(null);
    }
  };

  const handleApprove = async (id: number, status: "approved" | "rejected") => {
    try {
      await api.post(`/medicines/${id}/approve`, { status });
      toast.success(`Medicine ${status} successfully!`);
      fetchData();
    } catch (error) {
      toast.error("Action failed");
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center min-h-[400px]">
      <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
    </div>
  );

  const chartData = [
    { name: "Approved", value: stats?.approved || 0, color: "#10b981" },
    { name: "Rejected", value: stats?.rejected || 0, color: "#ef4444" },
    { name: "Pending", value: stats?.pending || 0, color: "#f59e0b" },
  ];

  const filteredMedicines = medicines.filter(m => 
    m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    m.batchId.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold gradient-text">Health Authority Dashboard</h1>
          <p className="text-slate-400">Monitor and authenticate medicine batches globally.</p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 glass rounded-xl border border-white/10">
          <Activity className="w-4 h-4 text-blue-400" />
          <span className="text-sm font-medium">System Status: <span className="text-emerald-400">Operational</span></span>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Approved Batches", value: stats?.approved, icon: <CheckCircle2 className="w-6 h-6 text-emerald-400" />, bg: "bg-emerald-400/10" },
          { label: "Pending Requests", value: stats?.pending, icon: <Clock className="w-6 h-6 text-amber-400" />, bg: "bg-amber-400/10" },
          { label: "Rejected Batches", value: stats?.rejected, icon: <XCircle className="w-6 h-6 text-red-400" />, bg: "bg-red-400/10" },
          { label: "Blockchain Blocks", value: stats?.totalBlocks, icon: <Database className="w-6 h-6 text-blue-400" />, bg: "bg-blue-400/10" },
        ].map((stat, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="glass p-6 rounded-2xl border border-white/10"
          >
            <div className="flex items-center justify-between mb-4">
              <div className={`p-3 rounded-xl ${stat.bg}`}>{stat.icon}</div>
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Real-time</span>
            </div>
            <p className="text-3xl font-bold">{stat.value || 0}</p>
            <p className="text-sm text-slate-400 mt-1">{stat.label}</p>
          </motion.div>
        ))}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="glass p-8 rounded-[2rem] border border-white/10 h-[400px]">
          <h3 className="text-xl font-bold mb-6">Batch Status Distribution</h3>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                innerRadius={80}
                outerRadius={120}
                paddingAngle={5}
                dataKey="value"
              >
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip 
                contentStyle={{ backgroundColor: '#0f172a', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
                itemStyle={{ color: '#fff' }}
              />
              <Legend verticalAlign="bottom" height={36}/>
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="glass p-8 rounded-[2rem] border border-white/10 h-[400px]">
          <h3 className="text-xl font-bold mb-6">System Activity</h3>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="name" stroke="#64748b" />
              <YAxis stroke="#64748b" />
              <Tooltip 
                contentStyle={{ backgroundColor: '#0f172a', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
                itemStyle={{ color: '#fff' }}
              />
              <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Tabs Section */}
      <div className="space-y-6">
        <div className="flex items-center gap-4 p-1 glass w-fit rounded-xl border border-white/10">
          <button
            onClick={() => setActiveTab("requests")}
            className={`px-6 py-2 rounded-lg font-medium transition-all ${
              activeTab === "requests" ? "bg-blue-600 text-white shadow-lg" : "text-slate-400 hover:text-white"
            }`}
          >
            Medicine Requests
          </button>
          <button
            onClick={() => setActiveTab("blockchain")}
            className={`px-6 py-2 rounded-lg font-medium transition-all ${
              activeTab === "blockchain" ? "bg-blue-600 text-white shadow-lg" : "text-slate-400 hover:text-white"
            }`}
          >
            Blockchain Ledger
          </button>
        </div>

        <AnimatePresence mode="wait">
          {activeTab === "requests" ? (
            <motion.div
              key="requests"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-4"
            >
              <div className="relative max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  type="text"
                  placeholder="Search by name or batch ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-900 border border-white/10 rounded-xl py-2.5 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                />
              </div>

              <div className="glass rounded-2xl border border-white/10 overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-white/5 border-b border-white/10">
                    <tr>
                      <th className="px-6 py-4 text-sm font-semibold">Medicine</th>
                      <th className="px-6 py-4 text-sm font-semibold">Product Image</th>
                      <th className="px-6 py-4 text-sm font-semibold">Manufacturer</th>
                      <th className="px-6 py-4 text-sm font-semibold">Status</th>
                      <th className="px-6 py-4 text-sm font-semibold">AI Analysis</th>
                      <th className="px-6 py-4 text-sm font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filteredMedicines.map((med) => (
                      <tr key={med.id} className="hover:bg-white/5 transition-colors">
                        <td className="px-6 py-4">
                          <div className="font-medium">{med.name}</div>
                          <div className="text-xs text-slate-500">Batch: {med.batchId}</div>
                        </td>
                        <td className="px-6 py-4">
                          {med.image ? (
                            <div className="w-16 h-10 bg-slate-900 rounded-lg overflow-hidden border border-white/10 group relative">
                              <img src={med.image} alt={med.name} className="w-full h-full object-cover" />
                              <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                <ImageIcon className="w-4 h-4 text-white" />
                              </div>
                            </div>
                          ) : (
                            <div className="w-16 h-10 bg-slate-900 rounded-lg border border-dashed border-white/10 flex items-center justify-center">
                              <ImageIcon className="w-4 h-4 text-slate-700" />
                            </div>
                          )}
                        </td>
                        <td className="px-6 py-4 text-sm text-slate-300">{med.manufacturerName}</td>
                        <td className="px-6 py-4">
                          <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                            med.status === 'approved' ? 'bg-emerald-500/10 text-emerald-400' :
                            med.status === 'rejected' ? 'bg-red-500/10 text-red-400' :
                            'bg-amber-500/10 text-amber-400'
                          }`}>
                            {med.status}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          {med.aiAnalysis ? (
                            <button
                              onClick={() => setSelectedAnalysis(JSON.parse(med.aiAnalysis))}
                              className="flex items-center gap-2 group hover:text-blue-400 transition-colors"
                            >
                              <Cpu className="w-4 h-4 text-blue-400" />
                              <span className="text-xs text-blue-400 font-medium">View Analysis</span>
                            </button>
                          ) : (
                            <button
                              onClick={() => handleAnalyze(med.id)}
                              disabled={analyzingId === med.id}
                              className="flex items-center gap-2 text-xs text-slate-400 hover:text-white transition-colors"
                            >
                              <Cpu className={`w-4 h-4 ${analyzingId === med.id ? 'animate-spin' : ''}`} />
                              {analyzingId === med.id ? 'Analyzing...' : 'Run AI Analysis'}
                            </button>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          {med.status === 'pending' && (
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => handleApprove(med.id, 'approved')}
                                className="p-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 rounded-lg transition-colors"
                                title="Approve"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleApprove(med.id, 'rejected')}
                                className="p-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-lg transition-colors"
                                title="Reject"
                              >
                                <XCircle className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="blockchain"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 gap-4">
                {blockchain.map((block, i) => (
                  <div key={block.id} className="glass p-6 rounded-2xl border border-white/10 relative overflow-hidden group">
                    <div className="absolute top-0 left-0 w-1 h-full bg-blue-600" />
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-blue-600/10 rounded-xl flex items-center justify-center text-blue-400 font-bold">
                          #{block.blockIndex}
                        </div>
                        <div>
                          <h4 className="font-bold flex items-center gap-2">
                            Block Hash: <span className="text-xs font-mono text-slate-400 break-all">{block.hash}</span>
                          </h4>
                          <p className="text-xs text-slate-500 mt-1">
                            Timestamp: {new Date(block.timestamp).toLocaleString()} | Batch ID: {block.batchId}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <div className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Previous Hash</div>
                        <div className="text-[10px] font-mono text-slate-600 break-all">{block.previousHash}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* AI Analysis Modal */}
      <AnimatePresence>
        {selectedAnalysis && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedAnalysis(null)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-3xl glass p-8 rounded-[2.5rem] border border-white/10 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-blue-600/10 rounded-xl">
                    <Cpu className="w-6 h-6 text-blue-400" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold gradient-text">Detailed AI Health Report</h2>
                    <p className="text-xs text-slate-500 uppercase tracking-widest font-bold">Powered by Gemini AI</p>
                  </div>
                </div>
                <button onClick={() => setSelectedAnalysis(null)} className="p-2 hover:bg-white/10 rounded-full">
                  <XCircle className="w-6 h-6 text-slate-400" />
                </button>
              </div>

              <div className="space-y-8">
                <div className="bg-slate-900/50 p-6 rounded-2xl border border-white/5">
                  <h4 className="text-sm font-bold text-slate-300 mb-3 uppercase tracking-wider">Medicine Overview</h4>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    {selectedAnalysis.description}
                  </p>
                </div>

                <div className="overflow-hidden rounded-2xl border border-white/10 shadow-2xl">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-white/5">
                        <th className="p-4 font-bold text-slate-300 uppercase tracking-widest border-b border-white/10 w-1/3">Feature</th>
                        <th className="p-4 font-bold text-slate-300 uppercase tracking-widest border-b border-white/10">Detailed Analysis</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      <tr className="hover:bg-white/5 transition-colors">
                        <td className="p-4 font-bold text-blue-400 bg-blue-400/5">Safety Status</td>
                        <td className="p-4 text-slate-300 font-medium">{selectedAnalysis.harmfulStatus}</td>
                      </tr>
                      <tr className="hover:bg-white/5 transition-colors">
                        <td className="p-4 font-bold text-slate-400 bg-white/5">Target Audience</td>
                        <td className="p-4 text-slate-400">{selectedAnalysis.targetAudience}</td>
                      </tr>
                      <tr className="hover:bg-white/5 transition-colors">
                        <td className="p-4 font-bold text-slate-400 bg-white/5">Dosage Guidelines</td>
                        <td className="p-4 text-slate-400">{selectedAnalysis.dosageInfo}</td>
                      </tr>
                      <tr className="hover:bg-white/5 transition-colors">
                        <td className="p-4 font-bold text-slate-400 bg-white/5">Age Group</td>
                        <td className="p-4 text-slate-400">{selectedAnalysis.ageGroup}</td>
                      </tr>
                      <tr className="hover:bg-white/5 transition-colors">
                        <td className="p-4 font-bold text-amber-400 bg-amber-400/5">Precautions</td>
                        <td className="p-4 text-slate-400">
                          <ul className="list-disc list-inside space-y-1">
                            {selectedAnalysis.precautions?.map((p: string, idx: number) => (
                              <li key={idx}>{p}</li>
                            ))}
                          </ul>
                        </td>
                      </tr>
                      <tr className="hover:bg-white/5 transition-colors">
                        <td className="p-4 font-bold text-red-400 bg-red-400/5">Side Effects</td>
                        <td className="p-4 text-slate-400">
                          <ul className="list-disc list-inside space-y-1">
                            {selectedAnalysis.sideEffects?.map((s: string, idx: number) => (
                              <li key={idx}>{s}</li>
                            ))}
                          </ul>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
