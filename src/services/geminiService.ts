import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function analyzeMedicine(medicine: { name: string; composition: string; dosage: string }) {
  const prompt = `Analyze this medicine and provide detailed health information:
  Name: ${medicine.name}
  Composition: ${medicine.composition}
  Dosage: ${medicine.dosage}
  
  Compare it against standard pharmaceutical data. Return a JSON report with:
  - description: A detailed paragraph about the medicine, its purpose, and how it works. This paragraph MUST be between 5 to 7 lines long.
  - usage: A comprehensive paragraph explaining what this medicine is used for.
  - advantages: An array of 3-5 key benefits/advantages of using this medicine.
  - harmfulStatus: A clear statement on whether it is harmful or safe when used correctly.
  - targetAudience: Who should take this medicine.
  - dosageInfo: Detailed dosage instructions.
  - precautions: An array of precautions to take.
  - sideEffects: An array of potential side effects.
  - ageGroup: Recommended age groups for this medicine (e.g., Adults, Children above 12, etc.).
  - riskLevel: 'low', 'medium', or 'high' based on composition anomalies.
  - tableData: An array of objects with { key: string, value: string } for a detailed specification table (e.g., Active Ingredient, Storage, Category, etc.).
  
  Return ONLY the JSON.`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: { responseMimeType: "application/json" }
    });

    return response.text;
  } catch (error) {
    console.error("Gemini analysis error:", error);
    throw error;
  }
}

export async function compareImages(userImageBase64: string, manufacturerImageBase64: string) {
  const prompt = `Compare these two images of medicine packaging. 
  Image 1 is the official manufacturer image.
  Image 2 is the image provided by a consumer for verification.
  
  Analyze if they represent the same product and batch. Look for:
  - Logo consistency
  - Text alignment and font
  - Color matching
  - Batch ID visibility
  
  Return a JSON object with:
  - matchScore: a number from 0 to 100
  - isMatch: boolean
  - observations: a short paragraph explaining the comparison results.
  
  Return ONLY the JSON.`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [
        { text: prompt },
        { inlineData: { mimeType: "image/jpeg", data: userImageBase64.split(',')[1] || userImageBase64 } },
        { inlineData: { mimeType: "image/jpeg", data: manufacturerImageBase64.split(',')[1] || manufacturerImageBase64 } }
      ],
      config: { responseMimeType: "application/json" }
    });

    return JSON.parse(response.text);
  } catch (error) {
    console.error("Gemini comparison error:", error);
    return { matchScore: 0, isMatch: false, observations: "Error during image comparison." };
  }
}

export async function scanMedicineImage(imageBase64: string) {
  const prompt = `Analyze this image of a medicine package. 
  Your task is to extract the medicine name and the batch ID (or lot number).
  
  Instructions:
  1. Look for the most prominent text which is usually the medicine name.
  2. Look for labels like "Batch No.", "Batch ID", "Lot No.", "B.No.", "BN", or similar patterns followed by alphanumeric codes.
  3. If the image is slightly blurry, try to infer the most likely characters.
  4. If multiple names are present, pick the primary brand name.
  
  Return a JSON object with:
  - medicineName: The extracted name (e.g., "Paracetamol").
  - batchId: The extracted batch ID (e.g., "BATCH-2024-001").
  
  Return ONLY the JSON.`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [
        { text: prompt },
        { inlineData: { mimeType: "image/jpeg", data: imageBase64.split(',')[1] || imageBase64 } }
      ],
      config: { responseMimeType: "application/json" }
    });

    const result = JSON.parse(response.text);
    console.log("Gemini Scan Result:", result);
    return result;
  } catch (error) {
    console.error("Gemini scan error:", error);
    return { medicineName: "", batchId: "" };
  }
}
