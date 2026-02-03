import express, { type Request, type Response } from "express";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import cors from "cors";
import { rateLimit } from 'express-rate-limit';

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  standardHeaders: 'draft-8', // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  ipv6Subnet: 64,
  message: 'Too many requests from this IP, please try again after 15 minutes'
});

dotenv.config();

const app = express();
const port = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());
app.use(limiter);

const genAI = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || "",
})

app.post("/api/chat", async (req: Request, res: Response): Promise<void> => {
  try {
    const { prompt } = req.body;

    if (!prompt || typeof prompt !== "string" || prompt.length > 2000) {
      res.status(400).json({ error: "Invalid prompt" });
      return;
    }
    
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const response = await genAI.models.generateContentStream({
      model: 'gemini-2.5-flash',
      contents: prompt
    });

    for await (const chunk of response) {
      const chunkText = chunk.text;
      res.write(`data: ${JSON.stringify({ text: chunkText })}\n\n`);
    }

    res.write('data: [DONE]\n\n');
    res.end();
      // res.json({ response: chunk.text });
    // res.json({ response: response });
  } catch (error: any) {
    console.error("Gemini API error:", error);
    res
      .status(500)
      .json({
        error: "Failed to fetch response from Gemini API",
        details: error.message,
      });
  }
});
app.listen(port, () => {
  console.log(`Example app listening at http://localhost:${port}`);
});
