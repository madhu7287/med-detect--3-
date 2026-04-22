import { motion } from "motion/react";
import { Link } from "react-router-dom";
import { ShieldCheck, Database, Cpu, Search, ArrowRight, CheckCircle2, AlertTriangle, Activity } from "lucide-react";

export default function LandingPage() {
  const features = [
    {
      icon: <ShieldCheck className="w-6 h-6 text-blue-400" />,
      title: "Blockchain Ledger",
      description: "Immutable record of every approved medicine batch ensuring full traceability."
    },
    {
      icon: <Cpu className="w-6 h-6 text-emerald-400" />,
      title: "AI Analysis",
      description: "Gemini AI detects suspicious patterns and anomalies in medicine compositions."
    },
    {
      icon: <Database className="w-6 h-6 text-indigo-400" />,
      title: "Real-time Verification",
      description: "Instant authentication for consumers to verify medicine authenticity."
    }
  ];

  return (
    <div className="space-y-24 pb-24">
      {/* Hero Section */}
      <section className="relative pt-12 lg:pt-24 flex flex-col items-center text-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-sm font-medium mb-8"
        >
          <Activity className="w-4 h-4 animate-pulse" />
          Next-Gen Medicine Authentication
        </motion.div>
        
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="text-5xl lg:text-7xl font-extrabold tracking-tight mb-6"
        >
          Secure Your Health with <br />
          <span className="gradient-text">Blockchain & AI</span>
        </motion.h1>
        
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="text-slate-600 text-lg lg:text-xl max-w-2xl mb-10 leading-relaxed"
        >
          Med-Detect is a decentralized ecosystem that empowers health authorities, 
          manufacturers, and consumers to eliminate counterfeit medicines globally.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="mb-16"
        >
          <button
            onClick={() => document.getElementById('portals')?.scrollIntoView({ behavior: 'smooth' })}
            className="px-10 py-4 bg-blue-600 hover:bg-blue-500 rounded-xl font-bold transition-all shadow-lg shadow-blue-600/20 flex items-center gap-2 mx-auto group"
          >
            Get Started 
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </button>
        </motion.div>

        {/* Features Grid (Moved here) */}
        <div className="grid md:grid-cols-3 gap-8 w-full max-w-6xl mx-auto">
          {features.map((feature, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="glass p-8 rounded-3xl border border-slate-200 group hover:border-blue-500/30 transition-all text-left"
            >
              <div className="p-4 bg-slate-100 rounded-2xl w-fit mb-6 group-hover:scale-110 transition-transform">
                {feature.icon}
              </div>
              <h3 className="text-xl font-bold mb-4 text-slate-900">{feature.title}</h3>
              <p className="text-slate-600 leading-relaxed">{feature.description}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Role Selection Section */}
      <section id="portals" className="space-y-12 scroll-mt-24">
        <div className="text-center">
          <h2 className="text-3xl lg:text-4xl font-bold mb-4 text-slate-900">Choose Your Portal</h2>
          <p className="text-slate-600">Select your role to access specialized tools and dashboards.</p>
        </div>
        
        <div className="grid md:grid-cols-3 gap-8">
          {[
            {
              role: "Consumer",
              icon: <Search className="w-8 h-8 text-blue-400" />,
              desc: "Verify medicine authenticity instantly using blockchain technology.",
              link: "/search",
              color: "blue"
            },
            {
              role: "Manufacturer",
              icon: <Activity className="w-8 h-8 text-emerald-400" />,
              desc: "Register batches and track approval status with AI-powered analysis.",
              link: "/register?role=manufacturer",
              color: "emerald"
            },
            {
              role: "Admin",
              icon: <ShieldCheck className="w-8 h-8 text-purple-400" />,
              desc: "Audit submissions, manage the ledger, and ensure global health safety.",
              link: "/login?role=admin",
              color: "purple"
            }
          ].map((item, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className={`glass p-8 rounded-[2.5rem] border border-slate-200 group hover:border-${item.color}-500/50 transition-all cursor-pointer relative overflow-hidden`}
            >
              <div className={`absolute -right-4 -top-4 w-24 h-24 bg-${item.color}-500/10 rounded-full blur-2xl group-hover:bg-${item.color}-500/20 transition-all`} />
              <div className="p-4 bg-slate-100 rounded-2xl w-fit mb-6 group-hover:scale-110 transition-transform relative z-10">
                {item.icon}
              </div>
              <h3 className="text-2xl font-bold mb-4 relative z-10 text-slate-900">{item.role}</h3>
              <p className="text-slate-600 mb-8 relative z-10">{item.desc}</p>
              <Link
                to={item.link}
                className={`inline-flex items-center gap-2 font-bold text-${item.color}-400 hover:text-${item.color}-300 transition-colors relative z-10`}
              >
                Access Portal <ArrowRight className="w-4 h-4" />
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* How it Works */}
      <section className="glass p-12 rounded-[3rem] border border-slate-200">
        <div className="text-center mb-16">
          <h2 className="text-3xl font-bold mb-4 text-slate-900">How Med-Detect Works</h2>
          <p className="text-slate-600">A seamless process from production to consumption.</p>
        </div>
        
        <div className="grid md:grid-cols-3 gap-12 relative">
          <div className="hidden md:block absolute top-1/2 left-0 w-full h-px bg-gradient-to-r from-transparent via-blue-500/20 to-transparent -translate-y-1/2" />
          
          {[
            {
              step: "01",
              title: "Submission",
              desc: "Manufacturer submits medicine batch details for verification.",
              icon: <Activity className="w-6 h-6 text-blue-400" />
            },
            {
              step: "02",
              title: "AI & Audit",
              desc: "Gemini AI analyzes composition while Admin audits the batch.",
              icon: <Cpu className="w-6 h-6 text-emerald-400" />
            },
            {
              step: "03",
              title: "Blockchain",
              desc: "On approval, a unique hash is generated and added to the ledger.",
              icon: <ShieldCheck className="w-6 h-6 text-indigo-400" />
            }
          ].map((item, i) => (
            <div key={i} className="relative flex flex-col items-center text-center z-10">
              <div className="w-16 h-16 rounded-full bg-white border-2 border-blue-500/30 flex items-center justify-center mb-6 shadow-[0_0_20px_rgba(59,130,246,0.1)]">
                {item.icon}
              </div>
              <span className="text-blue-600 font-mono text-sm mb-2">{item.step}</span>
              <h4 className="text-lg font-bold mb-2 text-slate-900">{item.title}</h4>
              <p className="text-slate-600 text-sm leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Floating Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 w-full max-w-4xl mx-auto">
        {[
          { label: "Trust Score", value: "99.9%" },
          { label: "Verification Time", value: "< 2s" },
          { label: "Counterfeits Detected", value: "12k+" },
          { label: "Active Nodes", value: "450+" }
        ].map((stat, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.1 }}
            className="glass p-6 rounded-2xl border border-slate-100 text-center"
          >
            <p className="text-2xl font-bold text-slate-900">{stat.value}</p>
            <p className="text-xs text-slate-500 uppercase tracking-wider mt-1">{stat.label}</p>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
