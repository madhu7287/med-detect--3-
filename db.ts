import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = path.join(process.cwd(), 'meddetect.db');
const db = new Database(dbPath);

// Initialize Database Schema
export function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS medicines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      batchId TEXT NOT NULL,
      licenseNumber TEXT,
      manufacturerName TEXT,
      composition TEXT,
      dosage TEXT,
      mfgDate TEXT,
      expDate TEXT,
      image TEXT,
      status TEXT DEFAULT 'pending',
      aiAnalysis TEXT,
      manufacturerId INTEGER,
      FOREIGN KEY (manufacturerId) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS blockchain (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      blockIndex INTEGER NOT NULL,
      timestamp TEXT NOT NULL,
      hash TEXT NOT NULL,
      previousHash TEXT NOT NULL,
      medicineId INTEGER,
      batchId TEXT NOT NULL,
      FOREIGN KEY (medicineId) REFERENCES medicines(id)
    );

    CREATE TABLE IF NOT EXISTS scan_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      userId INTEGER,
      batchId TEXT NOT NULL,
      medicineName TEXT,
      isReal INTEGER,
      image TEXT,
      timestamp TEXT NOT NULL,
      FOREIGN KEY (userId) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      userId INTEGER,
      medicineId INTEGER,
      manufacturerId INTEGER,
      rating INTEGER,
      comment TEXT,
      timestamp TEXT NOT NULL,
      FOREIGN KEY (userId) REFERENCES users(id),
      FOREIGN KEY (medicineId) REFERENCES medicines(id),
      FOREIGN KEY (manufacturerId) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS reference_library (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      standardComposition TEXT,
      standardDosage TEXT
    );
  `);

  // Migration: Add image column to scan_history if it doesn't exist
  const scanHistoryInfo = db.prepare("PRAGMA table_info(scan_history)").all() as any[];
  if (!scanHistoryInfo.some(col => col.name === 'image')) {
    db.exec("ALTER TABLE scan_history ADD COLUMN image TEXT");
  }

  // Migration: Add missing columns to medicines if they don't exist
  const medicinesInfo = db.prepare("PRAGMA table_info(medicines)").all() as any[];
  const requiredMedicineCols = [
    'licenseNumber', 
    'manufacturerName',
    'composition', 
    'dosage', 
    'mfgDate', 
    'expDate', 
    'image', 
    'aiAnalysis', 
    'manufacturerId'
  ];
  for (const colName of requiredMedicineCols) {
    if (!medicinesInfo.some(col => col.name === colName)) {
      try {
        db.exec(`ALTER TABLE medicines ADD COLUMN ${colName} ${colName === 'manufacturerId' ? 'INTEGER' : 'TEXT'}`);
      } catch (e) {
        console.error(`Failed to add column ${colName}:`, e);
      }
    }
  }

  // Seed reference library
  const insert = db.prepare('INSERT OR IGNORE INTO reference_library (name, standardComposition, standardDosage) VALUES (?, ?, ?)');
  const medicines = [
    ['Paracetamol', 'Acetaminophen 500mg', '1-2 tablets every 4-6 hours. Max 4g/day.'],
    ['Amoxicillin', 'Amoxicillin 250mg / 500mg', 'One capsule three times a day for 7-10 days.'],
    ['Ibuprofen', 'Ibuprofen 200mg / 400mg', '1 tablet every 4-6 hours as needed with food.'],
    ['Metformin', 'Metformin Hydrochloride 500mg / 850mg / 1000mg', 'One tablet twice a day with meals.'],
    ['Atorvastatin', 'Atorvastatin 10mg / 20mg / 40mg', 'One tablet once a day, usually in the evening.'],
    ['Aspirin', 'Acetylsalicylic Acid 75mg / 300mg', '75mg daily for heart protection; 300-600mg for pain.'],
    ['Omeprazole', 'Omeprazole 20mg', 'One capsule daily before breakfast.'],
    ['Azithromycin', 'Azithromycin 500mg', '500mg once daily for 3 days.'],
    ['Cetirizine', 'Cetirizine Hydrochloride 10mg', 'One tablet daily for allergy relief.'],
    ['Amlodipine', 'Amlodipine 5mg / 10mg', 'One tablet once daily for hypertension.'],
    ['Losartan', 'Losartan Potassium 500mg', 'One tablet daily for blood pressure.'],
    ['Albuterol', 'Salbutamol 100mcg/puff', '1-2 puffs every 4-6 hours as needed for asthma.'],
    ['Ciprofloxacin', 'Ciprofloxacin 500mg', 'One tablet twice daily for 7-14 days.'],
    ['Lisinopril', 'Lisinopril 10mg / 20mg', 'One tablet daily for heart health.'],
    ['Gabapentin', 'Gabapentin 300mg', 'One capsule three times daily for nerve pain.'],
    ['Levothyroxine', 'Levothyroxine Sodium 50mcg / 100mcg', 'One tablet daily on an empty stomach.'],
    ['Pantoprazole', 'Pantoprazole 40mg', 'One tablet daily 30-60 minutes before a meal.'],
    ['Sertraline', 'Sertraline 50mg / 100mg', 'One tablet daily, usually in the morning.'],
    ['Furosemide', 'Furosemide 40mg', 'One tablet daily in the morning.'],
    ['Prednisone', 'Prednisone 5mg / 10mg / 20mg', 'Dosage varies; usually taken with food in the morning.']
  ];
  for (const med of medicines) {
    insert.run(med[0], med[1], med[2]);
  }
}

export default db;
