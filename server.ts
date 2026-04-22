import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import db, { initDb } from "./db.js";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const JWT_SECRET = process.env.JWT_SECRET || "meddetect-secret-key";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  // Initialize DB
  initDb();

  // Gemini API Setup
  const genAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

  // --- AUTH MIDDLEWARE ---
  const authenticateToken = (req: any, res: any, next: any) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) return res.sendStatus(401);

    jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
      if (err) return res.sendStatus(403);
      req.user = user;
      next();
    });
  };

  // --- AUTH ROUTES ---
  app.post("/api/auth/register", async (req, res) => {
    const { name, email, password, role } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);
    
    try {
      const stmt = db.prepare("INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)");
      const result = stmt.run(name, email, hashedPassword, role);
      res.json({ success: true, userId: result.lastInsertRowid });
    } catch (error) {
      console.error("Registration error:", error);
      res.status(500).json({ error: "Registration failed" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    const { email, password, role } = req.body;
    
    // Strict Admin Restriction: Only allow madhu@gmail.com with password mmmmm
    if (role === 'admin') {
      if (email === 'madhu@gmail.com' && password === 'mmmmm') {
        // Ensure the admin user exists in the database for consistency
        let user = db.prepare("SELECT * FROM users WHERE email = ? AND role = ?").get(email, role) as any;
        if (!user) {
          const hashedPassword = await bcrypt.hash(password, 10);
          const result = db.prepare("INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)").run('Admin', email, hashedPassword, role);
          user = db.prepare("SELECT * FROM users WHERE id = ?").get(result.lastInsertRowid);
        }
        const token = jwt.sign({ id: user.id, email: user.email, role: user.role, name: user.name }, JWT_SECRET);
        return res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
      } else {
        return res.status(401).json({ error: "Access Denied: Only authorized admin can login." });
      }
    }
    
    // Standard login for other roles (Manufacturer, Consumer)
    const user = db.prepare("SELECT * FROM users WHERE email = ? AND role = ? ORDER BY id ASC LIMIT 1").get(email, role) as any;
    
    if (user) {
      const isMatch = await bcrypt.compare(password, user.password);
      if (isMatch) {
        const token = jwt.sign({ id: user.id, email: user.email, role: user.role, name: user.name }, JWT_SECRET);
        return res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
      }
    }
    res.status(401).json({ error: "Invalid credentials" });
  });

  // --- MEDICINE ROUTES ---
  app.post("/api/medicines", authenticateToken, (req: any, res) => {
    const { name, batchId, manufacturerName, composition, dosage, mfgDate, expDate, image } = req.body;
    const manufacturerId = req.user.id;

    try {
      const stmt = db.prepare("INSERT INTO medicines (name, batchId, manufacturerName, composition, dosage, mfgDate, expDate, image, manufacturerId) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
      const result = stmt.run(
        name || "", 
        batchId || "", 
        manufacturerName || "", 
        composition || "", 
        dosage || "", 
        mfgDate || "", 
        expDate || "", 
        image || "", 
        manufacturerId || null
      );
      res.json({ success: true, medicineId: result.lastInsertRowid });
    } catch (error: any) {
      console.error("Medicine submission error:", error);
      res.status(500).json({ 
        error: "Failed to submit medicine", 
        details: error.message,
        code: error.code 
      });
    }
  });

  app.get("/api/medicines", authenticateToken, (req: any, res) => {
    let medicines;
    if (req.user.role === 'admin') {
      medicines = db.prepare("SELECT m.*, u.name as accountName FROM medicines m JOIN users u ON m.manufacturerId = u.id").all();
    } else if (req.user.role === 'manufacturer') {
      medicines = db.prepare("SELECT * FROM medicines WHERE manufacturerId = ?").all(req.user.id);
    } else {
      return res.sendStatus(403);
    }
    res.json(medicines);
  });

  app.get("/api/medicines/:id", authenticateToken, (req: any, res) => {
    const medicine = db.prepare("SELECT * FROM medicines WHERE id = ?").get(req.params.id);
    res.json(medicine);
  });

  app.post("/api/medicines/:id/ai-analysis", authenticateToken, (req: any, res) => {
    const { aiAnalysis } = req.body;
    try {
      db.prepare("UPDATE medicines SET aiAnalysis = ? WHERE id = ?").run(aiAnalysis, req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Save AI analysis error:", error);
      res.status(500).json({ error: "Failed to save AI analysis" });
    }
  });

  app.post("/api/medicines/:id/approve", authenticateToken, (req: any, res) => {
    if (req.user.role !== 'admin') return res.sendStatus(403);
    const { status } = req.body; // 'approved' or 'rejected'
    
    db.prepare("UPDATE medicines SET status = ? WHERE id = ?").run(status, req.params.id);

    if (status === 'approved') {
      const medicine = db.prepare("SELECT * FROM medicines WHERE id = ?").get(req.params.id) as any;
      
      // Blockchain logic
      const lastBlock = db.prepare("SELECT * FROM blockchain ORDER BY blockIndex DESC LIMIT 1").get() as any;
      const previousHash = lastBlock ? lastBlock.hash : "0";
      const blockIndex = lastBlock ? lastBlock.blockIndex + 1 : 1;
      const timestamp = new Date().toISOString();
      
      const hashData = `${blockIndex}${timestamp}${medicine.id}${medicine.batchId}${previousHash}`;
      const currentHash = crypto.createHash('sha256').update(hashData).digest('hex');

      db.prepare("INSERT INTO blockchain (blockIndex, timestamp, hash, previousHash, medicineId, batchId) VALUES (?, ?, ?, ?, ?, ?)")
        .run(blockIndex, timestamp, currentHash, previousHash, medicine.id, medicine.batchId);
    }

    res.json({ success: true });
  });

  // --- BLOCKCHAIN ROUTES ---
  app.get("/api/blockchain", authenticateToken, (req: any, res) => {
    const chain = db.prepare("SELECT * FROM blockchain ORDER BY blockIndex ASC").all();
    res.json(chain);
  });

  // --- CONSUMER ROUTES ---
  app.post("/api/verify", async (req, res) => {
    const { batchId, name, image } = req.body;
    const userId = req.headers['user-id']; // Optional user ID for history

    // Fetch all blocks to perform flexible matching
    const blocks = db.prepare("SELECT * FROM blockchain").all() as any[];
    const normalizedInputBatch = (batchId as string).toLowerCase().replace(/[^a-z0-9]/g, '');
    
    const block = blocks.find(b => {
      const normalizedDbBatch = b.batchId.toLowerCase().replace(/[^a-z0-9]/g, '');
      return normalizedDbBatch === normalizedInputBatch || 
             normalizedDbBatch.includes(normalizedInputBatch) || 
             normalizedInputBatch.includes(normalizedDbBatch);
    });

    let isReal = 0;
    let medicineData = null;

    if (block) {
      const medicine = db.prepare("SELECT * FROM medicines WHERE id = ?").get(block.medicineId) as any;
      const normalizedInputName = (name as string).toLowerCase().replace(/[^a-z0-9]/g, '');
      const normalizedDbName = medicine.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      
      // Check if one contains the other or they are very similar
      const isNameMatch = normalizedDbName.includes(normalizedInputName) || normalizedInputName.includes(normalizedDbName);

      if (medicine && isNameMatch && medicine.status === 'approved') {
        isReal = 1;
        medicineData = {
          id: medicine.id,
          name: medicine.name,
          image: medicine.image,
          composition: medicine.composition,
          dosage: medicine.dosage,
          aiAnalysis: medicine.aiAnalysis ? JSON.parse(medicine.aiAnalysis) : null,
          batchId: medicine.batchId
        };
      }
    }

    // Save scan history
    if (userId && userId !== 'undefined') {
      db.prepare("INSERT INTO scan_history (userId, batchId, medicineName, isReal, image, timestamp) VALUES (?, ?, ?, ?, ?, ?)")
        .run(userId, batchId, medicineData?.name || (name as string), isReal, image || null, new Date().toISOString());
    }

    res.json({ isReal: !!isReal, medicine: medicineData });
  });

  app.get("/api/history", authenticateToken, (req: any, res) => {
    const history = db.prepare("SELECT * FROM scan_history WHERE userId = ? ORDER BY timestamp DESC").all(req.user.id);
    res.json(history);
  });

  // --- STATS ROUTE ---
  app.get("/api/stats", authenticateToken, (req: any, res) => {
    const stats = {
      approved: db.prepare("SELECT COUNT(*) as count FROM medicines WHERE status = 'approved'").get() as any,
      rejected: db.prepare("SELECT COUNT(*) as count FROM medicines WHERE status = 'rejected'").get() as any,
      pending: db.prepare("SELECT COUNT(*) as count FROM medicines WHERE status = 'pending'").get() as any,
      totalManufacturers: db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'manufacturer'").get() as any,
      totalBlocks: db.prepare("SELECT COUNT(*) as count FROM blockchain").get() as any,
    };
    res.json({
      approved: stats.approved.count,
      rejected: stats.rejected.count,
      pending: stats.pending.count,
      totalManufacturers: stats.totalManufacturers.count,
      totalBlocks: stats.totalBlocks.count
    });
  });

  // --- FEEDBACK ROUTES ---
  app.post("/api/feedback", authenticateToken, (req: any, res) => {
    const { medicineId, rating, comment } = req.body;
    const userId = req.user.id;
    console.log(`Feedback submission attempt: User ${userId}, Medicine ${medicineId}, Rating ${rating}`);

    try {
      // Find the manufacturer for this medicine
      const medicine = db.prepare("SELECT manufacturerId FROM medicines WHERE id = ?").get(Number(medicineId)) as any;
      if (!medicine) {
        console.warn(`Feedback failed: Medicine ${medicineId} not found`);
        return res.status(404).json({ error: "Medicine not found" });
      }

      const stmt = db.prepare("INSERT INTO feedback (userId, medicineId, manufacturerId, rating, comment, timestamp) VALUES (?, ?, ?, ?, ?, ?)");
      stmt.run(userId, medicineId, medicine.manufacturerId, rating, comment, new Date().toISOString());
      console.log(`Feedback submitted successfully for Medicine ${medicineId}`);
      res.json({ success: true });
    } catch (error) {
      console.error("Feedback submission error:", error);
      res.status(500).json({ error: "Failed to submit feedback" });
    }
  });

  app.get("/api/manufacturer/feedback", authenticateToken, (req: any, res) => {
    if (req.user.role !== 'manufacturer') {
      return res.sendStatus(403);
    }

    try {
      const feedback = db.prepare(`
        SELECT f.*, u.name as userName, m.name as medicineName 
        FROM feedback f 
        JOIN users u ON f.userId = u.id 
        JOIN medicines m ON f.medicineId = m.id 
        WHERE f.manufacturerId = ?
        ORDER BY f.timestamp DESC
      `).all(req.user.id);
      res.json(feedback);
    } catch (error) {
      console.error("Fetch feedback error:", error);
      res.status(500).json({ error: "Failed to fetch feedback" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
