import React, { useState, useEffect } from "react";
import { collection, query, where, onSnapshot, addDoc, serverTimestamp } from "firebase/firestore";
import { auth, db } from "../../lib/firebase";
import { Plus, Package, Clock, CheckCircle, XCircle, Loader2, Image as ImageIcon, FileText, Hash, ArrowRight, Trash2, RefreshCcw } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import CryptoJS from "crypto-js";
import toast from "react-hot-toast";
import { Link } from "react-router-dom";

const medicineSchema = z.object({
  name: z.string().min(2, "Medicine name is required"),
  batchId: z.string().min(4, "Batch ID is required"),
  manufacturerLicense: z.string().min(4, "License number is required"),
  composition: z.string().min(5, "Composition details are required"),
  dosage: z.string().min(2, "Dosage info is required"),
  mfgDate: z.string(),
  expDate: z.string(),
});

type MedicineForm = z.infer<typeof medicineSchema>;

export default function ManufacturerDashboard() {
  const [medicines, setMedicines] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"list" | "add">("list");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<MedicineForm>({
    resolver: zodResolver(medicineSchema),
  });

  useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(collection(db, "medicines"), where("manufacturerId", "==", auth.currentUser.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const meds = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      setMedicines(meds);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const onSubmit = async (data: MedicineForm) => {
    if (!auth.currentUser) return;
    setIsSubmitting(true);
    try {
      const rawData = `${data.name}-${data.batchId}-${data.manufacturerLicense}-${auth.currentUser.uid}`;
      const hash = CryptoJS.SHA256(rawData).toString();

      await addDoc(collection(db, "medicines"), {
        ...data,
        manufacturerId: auth.currentUser.uid,
        manufacturerName: auth.currentUser.displayName || auth.currentUser.email?.split("@")[0],
        status: "pending",
        imageUrl: imagePreview || `https://picsum.photos/seed/${data.name}/400/300`,
        blockchainHash: hash,
        createdAt: serverTimestamp(),
      });

      toast.success("Medicine registered successfully! Pending admin approval.");
      setActiveTab("list");
      reset();
      setImagePreview(null);
    } catch (error) {
      toast.error("Failed to register medicine.");
      console.error("Error adding medicine:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Manufacturer Dashboard</h1>
          <p className="text-slate-400 mt-1">Manage your production and registrations.</p>
        </div>
        <div className="flex bg-slate-900 p-1 rounded-xl border border-slate-800">
          <button
            onClick={() => setActiveTab("list")}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === "list" ? "bg-blue-600 text-white shadow-lg" : "text-slate-400 hover:text-white"}`}
          >
            My Medicines
          </button>
          <button
            onClick={() => setActiveTab("add")}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === "add" ? "bg-blue-600 text-white shadow-lg" : "text-slate-400 hover:text-white"}`}
          >
            Add Medicine
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === "list" && (
          <motion.div
            key="list"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {loading ? (
                <div className="col-span-full py-20 text-center">
                  <Loader2 className="w-10 h-10 animate-spin mx-auto text-blue-500" />
                </div>
              ) : medicines.length === 0 ? (
                <div className="col-span-full py-20 text-center glass rounded-3xl">
                  <Package className="w-12 h-12 text-slate-700 mx-auto mb-4" />
                  <p className="text-slate-500">No medicines registered yet.</p>
                  <button
                    onClick={() => setActiveTab("add")}
                    className="mt-4 text-blue-500 font-bold hover:underline"
                  >
                    Register your first medicine
                  </button>
                </div>
              ) : (
                medicines.map((med) => (
                  <motion.div
                    key={med.id}
                    layout
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="glass p-6 rounded-3xl hover:border-blue-500/30 transition-all group relative overflow-hidden"
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div className="w-16 h-16 rounded-2xl bg-slate-950 overflow-hidden border border-slate-800 shadow-inner">
                        <img src={med.imageUrl} alt={med.name} className="w-full h-full object-cover" />
                      </div>
                      <StatusBadge status={med.status} />
                    </div>
                    <h4 className="text-xl font-bold mb-1 group-hover:text-blue-400 transition-colors">{med.name}</h4>
                    <p className="text-xs text-slate-500 font-mono mb-6">Batch: {med.batchId}</p>
                    
                    <div className="space-y-3 mb-6">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-500">MFG Date:</span>
                        <span className="font-semibold">{med.mfgDate}</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-500">EXP Date:</span>
                        <span className="font-semibold text-red-400">{med.expDate}</span>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <Hash className="w-3 h-3 text-slate-600" />
                        <span className="text-[10px] font-mono text-slate-500 truncate max-w-[120px]">
                          {med.blockchainHash}
                        </span>
                      </div>
                      <Link
                        to={`/medicine/${med.id}`}
                        className="text-xs font-bold text-blue-500 hover:text-blue-400 transition-colors"
                      >
                        Details
                      </Link>
                    </div>
                  </motion.div>
                ))
              )}
            </div>
          </motion.div>
        )}

        {activeTab === "add" && (
          <motion.div
            key="add"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="max-w-3xl mx-auto"
          >
            <div className="glass p-8 rounded-[2.5rem] shadow-2xl">
              <div className="flex items-center gap-4 mb-8">
                <div className="p-3 bg-blue-600/10 rounded-2xl border border-blue-500/20">
                  <Plus className="w-6 h-6 text-blue-500" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold">Register New Medicine</h2>
                  <p className="text-slate-400 text-sm">Fill in the details to secure your product.</p>
                </div>
              </div>

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormInput label="Medicine Name" placeholder="E.g. Paracetamol 500mg" {...register("name")} error={errors.name?.message} />
                  <FormInput label="Batch ID" placeholder="E.g. BATCH-2024-001" {...register("batchId")} error={errors.batchId?.message} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormInput label="Manufacturer License" placeholder="E.g. LIC-998877" {...register("manufacturerLicense")} error={errors.manufacturerLicense?.message} />
                  <FormInput label="Dosage Form" placeholder="E.g. Tablet / Syrup" {...register("dosage")} error={errors.dosage?.message} />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-400 uppercase tracking-widest ml-1">Composition</label>
                  <textarea
                    {...register("composition")}
                    rows={3}
                    className="w-full bg-slate-950/50 border border-slate-800 rounded-2xl py-3 px-4 outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                    placeholder="List active ingredients and chemical composition..."
                  />
                  {errors.composition && <p className="text-red-400 text-xs mt-1">{errors.composition.message}</p>}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormInput label="Manufacturing Date" type="date" {...register("mfgDate")} />
                  <FormInput label="Expiry Date" type="date" {...register("expDate")} />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-400 uppercase tracking-widest ml-1">Medicine Packaging Image</label>
                  <div className="flex items-center space-x-4">
                    <label className="flex-1 flex flex-col items-center justify-center border-2 border-dashed border-slate-800 hover:border-blue-500/50 rounded-[2rem] p-8 cursor-pointer transition-all bg-slate-950/30 group">
                      {imagePreview ? (
                        <div className="relative">
                          <img src={imagePreview} alt="Preview" className="h-40 rounded-2xl object-cover shadow-2xl" />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-2xl">
                            <RefreshCcw className="w-8 h-8 text-white" />
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="p-4 bg-slate-900 rounded-2xl mb-4 group-hover:bg-blue-500/10 transition-colors">
                            <ImageIcon className="w-8 h-8 text-slate-500 group-hover:text-blue-500" />
                          </div>
                          <span className="text-sm font-bold text-slate-400">Click to upload packaging photo</span>
                          <span className="text-xs text-slate-600 mt-1">Supports JPG, PNG (Max 5MB)</span>
                        </>
                      )}
                      <input type="file" className="hidden" accept="image/*" onChange={handleImageChange} />
                    </label>
                  </div>
                </div>

                <div className="flex gap-4 pt-6">
                  <button
                    type="button"
                    onClick={() => { reset(); setImagePreview(null); }}
                    className="flex-1 py-4 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-2xl font-bold transition-all"
                  >
                    Reset Form
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 py-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-2xl font-bold transition-all shadow-xl shadow-blue-900/40 flex items-center justify-center group"
                  >
                    {isSubmitting ? (
                      <Loader2 className="w-6 h-6 animate-spin" />
                    ) : (
                      <>
                        Submit Registration
                        <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const FormInput = React.forwardRef(({ label, error, ...props }: any, ref) => (
  <div className="space-y-1">
    <label className="text-xs font-semibold text-slate-400 uppercase tracking-widest ml-1">{label}</label>
    <input
      ref={ref}
      {...props}
      className="w-full bg-slate-950/50 border border-slate-800 rounded-2xl py-3 px-4 outline-none focus:ring-2 focus:ring-blue-500 transition-all"
    />
    {error && <p className="text-red-400 text-xs mt-1">{error}</p>}
  </div>
));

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
