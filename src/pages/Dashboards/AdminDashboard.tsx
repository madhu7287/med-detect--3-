import React, { useState, useEffect } from "react";
import { collection, query, onSnapshot } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { Shield, Clock, CheckCircle, XCircle, Search, Eye, Loader2, BarChart3, PieChart as PieChartIcon, Users, Package } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Link } from "react-router-dom";
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

export default function AdminDashboard() {
  const [medicines, setMedicines] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState<"overview" | "requests" | "search">("overview");

  useEffect(() => {
    const q = collection(db, "medicines");
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const meds = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      setMedicines(meds);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const stats = {
    total: medicines.length,
    pending: medicines.filter((m) => m.status === "pending").length,
    approved: medicines.filter((m) => m.status === "approved").length,
    rejected: medicines.filter((m) => m.status === "rejected").length,
  };

  const chartData = [
    { name: "Pending", value: stats.pending, color: "#f59e0b" },
    { name: "Approved", value: stats.approved, color: "#10b981" },
    { name: "Rejected", value: stats.rejected, color: "#ef4444" },
  ];

  // Group by manufacturer for bar chart
  const manufacturerDataMap = medicines.reduce((acc: any, med: any) => {
    const name = med.manufacturerName || "Unknown";
    acc[name] = (acc[name] || 0) + 1;
    return acc;
  }, {});

  const manufacturerData = Object.keys(manufacturerDataMap).map(name => ({
    name,
    count: manufacturerDataMap[name]
  })).slice(0, 5);

  const filteredMedicines = medicines.filter(
    (m) =>
      m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.batchId.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Admin Dashboard</h1>
          <p className="text-slate-400 mt-1">System overview and verification requests.</p>
        </div>
        <div className="flex bg-slate-900 p-1 rounded-xl border border-slate-800">
          <button
            onClick={() => setActiveTab("overview")}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === "overview" ? "bg-blue-600 text-white shadow-lg" : "text-slate-400 hover:text-white"}`}
          >
            Overview
          </button>
          <button
            onClick={() => setActiveTab("requests")}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === "requests" ? "bg-blue-600 text-white shadow-lg" : "text-slate-400 hover:text-white"}`}
          >
            Requests
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === "overview" && (
          <motion.div
            key="overview"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-8"
          >
            {/* Stats Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <StatCard icon={<Package className="text-blue-400" />} label="Total Medicines" value={stats.total} color="blue" />
              <StatCard icon={<Clock className="text-amber-400" />} label="Pending Approval" value={stats.pending} color="amber" />
              <StatCard icon={<CheckCircle className="text-emerald-400" />} label="Approved" value={stats.approved} color="emerald" />
              <StatCard icon={<XCircle className="text-red-400" />} label="Rejected" value={stats.rejected} color="red" />
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="glass p-8 rounded-[2rem]">
                <h3 className="text-lg font-bold flex items-center gap-2 mb-8">
                  <PieChartIcon className="w-5 h-5 text-blue-500" />
                  Status Distribution
                </h3>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={70}
                        outerRadius={90}
                        paddingAngle={8}
                        dataKey="value"
                      >
                        {chartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ backgroundColor: "#0f172a", border: "1px solid #1e293b", borderRadius: "16px", boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.1)" }}
                      />
                      <Legend verticalAlign="bottom" height={36} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="glass p-8 rounded-[2rem]">
                <h3 className="text-lg font-bold flex items-center gap-2 mb-8">
                  <BarChart3 className="w-5 h-5 text-blue-500" />
                  Top Manufacturers
                </h3>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={manufacturerData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                      <XAxis dataKey="name" stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                      <YAxis stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                      <Tooltip
                        cursor={{ fill: '#1e293b', radius: 8 }}
                        contentStyle={{ backgroundColor: "#0f172a", border: "1px solid #1e293b", borderRadius: "16px" }}
                      />
                      <Bar dataKey="count" fill="#3b82f6" radius={[8, 8, 0, 0]} barSize={40} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === "requests" && (
          <motion.div
            key="requests"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <h2 className="text-xl font-bold">Medicine Requests</h2>
              <div className="relative w-full md:w-80">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  type="text"
                  placeholder="Search by name or batch..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl py-2.5 pl-10 pr-4 outline-none focus:ring-2 focus:ring-blue-500 text-sm transition-all"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {loading ? (
                <div className="col-span-full py-20 text-center">
                  <Loader2 className="w-10 h-10 animate-spin mx-auto text-blue-500" />
                </div>
              ) : filteredMedicines.length === 0 ? (
                <div className="col-span-full py-20 text-center glass rounded-3xl">
                  <Package className="w-12 h-12 text-slate-700 mx-auto mb-4" />
                  <p className="text-slate-500">No medicine requests found.</p>
                </div>
              ) : (
                filteredMedicines.map((med) => (
                  <motion.div
                    key={med.id}
                    layout
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="glass p-6 rounded-3xl hover:border-blue-500/30 transition-all group"
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div className="w-14 h-14 rounded-2xl bg-slate-950 overflow-hidden border border-slate-800">
                        <img src={med.imageUrl} alt={med.name} className="w-full h-full object-cover" />
                      </div>
                      <StatusBadge status={med.status} />
                    </div>
                    <h4 className="text-lg font-bold mb-1 group-hover:text-blue-400 transition-colors">{med.name}</h4>
                    <p className="text-xs text-slate-500 font-mono mb-4">Batch: {med.batchId}</p>
                    <div className="flex items-center justify-between pt-4 border-t border-slate-800">
                      <div className="text-xs text-slate-400">
                        By <span className="text-slate-200 font-semibold">{med.manufacturerName}</span>
                      </div>
                      <Link
                        to={`/medicine/${med.id}`}
                        className="p-2 bg-blue-600/10 text-blue-400 rounded-lg hover:bg-blue-600 hover:text-white transition-all"
                      >
                        <Eye className="w-5 h-5" />
                      </Link>
                    </div>
                  </motion.div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StatCard({ icon, label, value, color }: { icon: any; label: string; value: number; color: string }) {
  const colors: any = {
    blue: "bg-blue-500/10 border-blue-500/20 text-blue-400",
    amber: "bg-amber-500/10 border-amber-500/20 text-amber-400",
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

function StatusBadge({ status }: { status: string }) {
  const styles: any = {
    pending: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    approved: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    rejected: "bg-red-500/10 text-red-400 border-red-500/20",
  };

  return (
    <span className={`px-3 py-1 rounded-full text-[10px] font-black tracking-tighter border ${styles[status] || styles.pending}`}>
      {status.toUpperCase()}
    </span>
  );
}
